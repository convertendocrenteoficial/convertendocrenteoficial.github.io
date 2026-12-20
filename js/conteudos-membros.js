// Página Conteúdos: vitrine pública + Área de Membros por turma (Análises, Guias de Leitura e Fricção, Aprovações).
// Toda renderização de dados vindos do Supabase usa textContent (evita XSS).
// Documentos HTML ficam isolados em <iframe sandbox="allow-scripts"> (sem allow-same-origin),
// e arquivos do Storage privado são abertos por Signed URL de curta duração.
// A proteção REAL é a RLS no Supabase (ver supabase/2026-12-19-area-membros-turmas.sql);
// este arquivo só organiza a experiência.

import { STORAGE_BUCKET } from "./supabase-config.js";
import {
  initAuth,
  onAuthChange,
  getClient,
  getState,
  getDisplayName,
  openAuthModal,
  signOut,
  traduzirErro,
  listarTurmas,
  preencherSelectTurmas,
  temSessaoLocal,
} from "./auth.js";
import { montarMidia } from "./molde-midia.js";

// Categorias das Análises (bloco de cada turma).
const CATEGORIAS = {
  debates_tematicos: "Debates Temáticos",
  clube_do_livro: "Clube do Livro",
  guias_leitura_friccao: "Guias de Leitura e Fricção",
};
const ROLE_LABEL = { membro: "Membro", debates: "Membro", admin: "Admin" };

const $ = (sel) => document.querySelector(sel);
const elBarra = $("[data-membros-barra]");
const elVitrine = $("[data-vitrine]");
const elEstado = $("[data-estado]");
const elHub = $("[data-hub]");
const elTabAdmin = $('[data-aba="admin"]');
const elFiltros = $("[data-filtros-analises]");
const elListaAnalises = $("[data-lista-analises]");
const elListaGuias = $("[data-lista-guias]");
const elListaAdmin = $("[data-lista-admin]");

let abaAtiva = "analises";
let acesso = null; // { turmas, minhas, liberadas:Set<id>, autorizado, semTabela }
let analisesCache = [];
let filtroTurma = "todas";
let filtroCategoria = "todas";
let filtroAdmin = "pendente";
let leitorEl = null;

/* ===================== UTILITÁRIOS ===================== */

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k === "hidden") node.hidden = Boolean(v);
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
    else node.setAttribute(k, String(v));
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    node.append(typeof c === "string" ? document.createTextNode(c) : c);
  }
  return node;
}

function iconeCadeado() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", width: "26", height: "26", "aria-hidden": "true", focusable: "false", class: "trava-icone" })) svg.setAttribute(k, v);
  const rect = document.createElementNS(ns, "rect");
  for (const [k, v] of Object.entries({ x: "5", y: "11", width: "14", height: "10", rx: "2" })) rect.setAttribute(k, v);
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", "M8 11V8a4 4 0 0 1 8 0v3M12 15v2.4");
  svg.append(rect, path);
  return svg;
}

function vazio(texto) {
  return el("p", { class: "vazio", text: texto });
}

function formatarData(valor) {
  if (!valor) return "";
  const str = String(valor).trim();
  const d = /^\d{4}-\d{2}-\d{2}$/.test(str) ? new Date(str + "T12:00:00") : new Date(str);
  if (Number.isNaN(d.getTime())) return str;
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
}

function ehTabelaAusente(err) {
  const m = String(err?.message || "").toLowerCase();
  return err?.code === "42P01" || err?.code === "PGRST205" || m.includes("does not exist") || m.includes("could not find the table");
}

function nomeTurma(id) {
  const t = acesso?.turmas?.find((x) => String(x.id) === String(id));
  return t ? t.nome : "";
}

function extrairHtml(item) {
  for (const c of [item.conteudo_html, item.html, item.documento_html, item.corpo_html]) {
    if (typeof c === "string" && c.trim()) return c;
  }
  if (typeof item.conteudo === "string" && /^\s*(<!doctype\s+html|<html[\s>])/i.test(item.conteudo)) return item.conteudo;
  return null;
}

function extrairTextoSimples(item) {
  for (const c of [item.conteudo, item.texto, item.corpo]) {
    if (typeof c === "string" && c.trim() && !/^\s*(<!doctype\s+html|<html[\s>])/i.test(c)) return c.trim();
  }
  return null;
}

function resolverStorage(raw, bucketExplicito) {
  raw = String(raw || "").trim();
  if (!raw) return null;
  if (bucketExplicito) return { bucket: String(bucketExplicito).trim(), path: raw.replace(/^\/+/, "") };
  const colon = raw.indexOf(":");
  if (colon > 0 && !raw.includes("://")) {
    return { bucket: raw.slice(0, colon).trim(), path: raw.slice(colon + 1).replace(/^\/+/, "") };
  }
  return { bucket: STORAGE_BUCKET, path: raw.replace(/^\/+/, "") };
}

async function urlAssinada(storage, segundos = 600) {
  const client = getClient();
  if (!client) throw new Error("Serviço indisponível no momento.");
  const { data, error } = await client.storage.from(storage.bucket).createSignedUrl(storage.path, segundos);
  if (error || !data?.signedUrl) throw error || new Error("Arquivo indisponível.");
  return data.signedUrl;
}

function linkSeguro(url) {
  return /^https:\/\//i.test(String(url || "").trim()) ? String(url).trim() : null;
}

/* ===================== LEITOR SEGURO ===================== */

function ensureLeitor() {
  if (leitorEl) return leitorEl;
  const dialog = el("dialog", { class: "leitor-dialog", "aria-labelledby": "leitor-titulo" });
  const topo = el(
    "div",
    { class: "leitor-topo" },
    el("h2", { id: "leitor-titulo", class: "leitor-titulo", text: "" }),
    el("button", { type: "button", class: "leitor-fechar", "aria-label": "Fechar leitura", text: "Fechar", onClick: fecharLeitor })
  );
  dialog.append(topo, el("div", { class: "leitor-corpo", "data-leitor-corpo": "" }));
  dialog.addEventListener("close", limparLeitor);
  document.body.appendChild(dialog);
  leitorEl = dialog;
  return dialog;
}

function limparLeitor() {
  leitorEl?.querySelector("[data-leitor-corpo]")?.replaceChildren();
}

function fecharLeitor() {
  if (leitorEl?.open) leitorEl.close();
  limparLeitor();
}

// Abre a análise sempre no modo noturno (escuro), mesmo com o celular no modo claro.
function forcarEscuro(html) {
  const extra =
    '<meta name="color-scheme" content="dark">' +
    "<style>:root{color-scheme:dark!important}html,body{background:#111113}</style>" +
    '<script>addEventListener("DOMContentLoaded",function(){var d=document.getElementById("th-d");if(d){d.checked=true;}document.documentElement.setAttribute("data-theme","dark");});<\/script>';
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + extra) : extra + html;
}

function iframeIsolado(titulo, { src, srcdoc }) {
  const f = document.createElement("iframe");
  f.className = "leitor-frame";
  f.setAttribute("sandbox", "allow-scripts allow-popups");
  f.setAttribute("referrerpolicy", "no-referrer");
  f.setAttribute("title", titulo);
  if (srcdoc) f.srcdoc = forcarEscuro(srcdoc);
  else f.src = src;
  return f;
}

// tipo: "principal" (HTML/texto/arquivo do item), "pdf" ou "audio"
async function abrirItem(item, tipo = "principal") {
  const dialog = ensureLeitor();
  const corpo = dialog.querySelector("[data-leitor-corpo]");
  const titulo = String(item.titulo || item.livro || "Conteúdo").trim();
  dialog.querySelector("#leitor-titulo").textContent = titulo;
  corpo.replaceChildren(el("p", { class: "leitor-msg", text: "Carregando conteúdo…" }));
  if (!dialog.open) dialog.showModal();

  try {
    if (tipo === "pdf" || tipo === "audio") {
      const url = await urlAssinada(resolverStorage(tipo === "pdf" ? item.pdf_path : item.audio_path, item.storage_bucket));
      if (tipo === "audio") {
        corpo.replaceChildren(
          el("div", { class: "leitor-arquivo" }, el("audio", { controls: "", preload: "metadata", src: url, class: "leitor-audio" }))
        );
      } else {
        corpo.replaceChildren(
          el(
            "div",
            { class: "leitor-arquivo" },
            el("p", { text: "O PDF está pronto. O link é pessoal e vale por 10 minutos." }),
            el("a", { class: "botao", href: url, target: "_blank", rel: "noopener noreferrer", text: "Abrir o PDF" })
          )
        );
      }
      return;
    }

    const html = extrairHtml(item);
    if (html) {
      corpo.replaceChildren(iframeIsolado(titulo, { srcdoc: html }));
      return;
    }

    const storage = resolverStorage(item.storage_path, item.storage_bucket);
    if (storage) {
      const url = await urlAssinada(storage);
      if (/\.html?$/i.test(storage.path)) {
        // Busca o HTML e injeta via srcdoc: o Storage serve HTML como texto puro por segurança.
        const resp = await fetch(url, { cache: "no-store" });
        if (!resp.ok) throw new Error("Arquivo indisponível.");
        corpo.replaceChildren(iframeIsolado(titulo, { srcdoc: await resp.text() }));
      } else {
        corpo.replaceChildren(
          el(
            "div",
            { class: "leitor-arquivo" },
            el("p", { text: "O arquivo está pronto. O link é pessoal e vale por 10 minutos." }),
            el("a", { class: "botao", href: url, target: "_blank", rel: "noopener noreferrer", text: "Abrir o arquivo" })
          )
        );
      }
      return;
    }

    const texto = extrairTextoSimples(item) || String(item.resumo || "").trim();
    if (texto) {
      const wrap = el("article", { class: "leitor-texto" });
      for (const bloco of texto.split(/\n{2,}/)) if (bloco.trim()) wrap.append(el("p", { text: bloco.trim() }));
      corpo.replaceChildren(wrap);
    } else {
      corpo.replaceChildren(el("p", { class: "leitor-msg", text: "Este item ainda não tem conteúdo completo." }));
    }
  } catch (err) {
    corpo.replaceChildren(el("p", { class: "leitor-msg", text: traduzirErro(err) }));
  }
}

/* ===================== ACESSO (turmas do usuário) ===================== */

async function carregarAcesso(st) {
  const client = getClient();
  const turmas = await listarTurmas({ recarregar: true });
  const res = { turmas, minhas: [], liberadas: new Set(), autorizado: false, semTabela: false };

  const buscar = () =>
    client.from("turma_membros").select("id, turma_id, status, nome, whatsapp, created_at").eq("user_id", st.user.id).order("created_at", { ascending: false });

  let { data, error } = await buscar();
  if (error) {
    if (ehTabelaAusente(error)) res.semTabela = true;
    else console.warn("[membros] turma_membros:", error.message);
    data = [];
  }

  // Primeiro login depois do cadastro: conclui o pedido da turma escolhida no formulário.
  const meta = st.user.user_metadata || {};
  const chaveAuto = `cc-membros-autopedido-${st.user.id}`;
  if (!res.semTabela && !data.length && meta.turma_id && !localStorage.getItem(chaveAuto)) {
    localStorage.setItem(chaveAuto, "1");
    const { error: e2 } = await client.rpc("cc_solicitar_turma", {
      p_turma_id: Number(meta.turma_id),
      p_nome: meta.nome || meta.full_name || null,
      p_whatsapp: meta.whatsapp || null,
    });
    if (!e2) ({ data } = await buscar());
  }

  res.minhas = data || [];
  for (const m of res.minhas) if (m.status === "aprovada") res.liberadas.add(String(m.turma_id));
  if (st.role === "admin") turmas.forEach((t) => t.id != null && res.liberadas.add(String(t.id)));
  if (st.role === "debates") {
    const t1 = turmas.find((t) => t.slug === "turma-1");
    if (t1?.id != null) res.liberadas.add(String(t1.id));
  }
  res.autorizado = st.role === "admin" || st.role === "debates" || res.liberadas.size > 0;
  return res;
}

/* ===================== CARTÕES DE ESTADO ===================== */

function cardTrava(titulo, ...filhos) {
  return el("div", { class: "trava-card" }, el("div", { class: "trava-marca" }, iconeCadeado()), el("h3", { text: titulo }), ...filhos);
}

function botaoSair() {
  const b = el("button", { type: "button", class: "btn-secundario", text: "Sair" });
  b.addEventListener("click", async () => {
    b.disabled = true;
    await signOut();
  });
  return b;
}

function linksAbertos() {
  return el(
    "p",
    { class: "trava-meta" },
    "Enquanto isso, o resto do site continua aberto: ",
    el("a", { href: "o-fruto.html", text: "conhecer o Fruto" }),
    " · ",
    el("a", { href: "entrar.html", text: "como entrar" }),
    "."
  );
}

// Formulário curto de turma (+ WhatsApp). Usado no 1º acesso pelo Google, em "trocar turma" e após recusa.
function formTurma({ st, atual = null, rotulo = "Pedir acesso" }) {
  const meta = st.user?.user_metadata || {};
  const select = el("select", { name: "turma", required: "" });
  const inNome = el("input", { type: "text", name: "nome", maxlength: "80", autocomplete: "nickname", value: atual?.nome || getDisplayName(st.user, st.profile) });
  const inWpp = el("input", { type: "tel", name: "whatsapp", maxlength: "20", inputmode: "tel", autocomplete: "tel", placeholder: "(61) 99999-9999", value: atual?.whatsapp || st.profile?.whatsapp || meta.whatsapp || "" });
  const msg = el("p", { class: "auth-status", role: "status", "aria-live": "polite" });
  const btn = el("button", { type: "submit", class: "botao", text: rotulo });
  const form = el(
    "form",
    { class: "trava-form" },
    el("label", { class: "trava-campo" }, "Turma", select),
    el("label", { class: "trava-campo" }, "Nome ou apelido (como aparece no grupo)", inNome),
    el("label", { class: "trava-campo" }, "WhatsApp com DDD (opcional)", inWpp),
    msg,
    btn,
    el("p", { class: "auth-lgpd", text: "Seus dados servem só para liberar e organizar seu acesso por turma (LGPD)." })
  );
  preencherSelectTurmas(select, { selecionado: atual ? String(atual.turma_id) : "" });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    msg.textContent = "";
    msg.dataset.tipo = "";
    const valor = select.value;
    if (!valor) {
      msg.textContent = "Escolha sua turma.";
      msg.dataset.tipo = "erro";
      return;
    }
    if (valor === "nenhuma") {
      msg.replaceChildren("Sem problema! Para participar de uma turma, veja ", el("a", { href: "entrar.html", text: "como entrar na comunidade" }), ". Depois é só voltar aqui e escolher a turma.");
      msg.dataset.tipo = "ok";
      return;
    }
    const wpp = inWpp.value.replace(/\D/g, "");
    if (wpp && (wpp.length < 10 || wpp.length > 13)) {
      msg.textContent = "Informe o WhatsApp com DDD (só números).";
      msg.dataset.tipo = "erro";
      return;
    }
    if (!/^\d+$/.test(valor)) {
      msg.textContent = "A Área de Membros está sendo preparada. Tente de novo em breve.";
      msg.dataset.tipo = "erro";
      return;
    }
    btn.disabled = true;
    try {
      const client = getClient();
      if (atual && atual.status === "pendente" && String(atual.turma_id) !== valor) {
        await client.rpc("cc_cancelar_solicitacao", { p_turma_id: Number(atual.turma_id) });
      }
      const nome = inNome.value.trim();
      if (nome.length < 2) throw new Error("Informe seu nome ou apelido.");
      const { error } = await client.rpc("cc_solicitar_turma", { p_turma_id: Number(valor), p_nome: nome, p_whatsapp: wpp || null });
      if (error) throw error;
      // Guarda o nome também na conta, para o cabeçalho mostrar as iniciais certas.
      await client.auth.updateUser({ data: { nome } }).catch(() => {});
      await atualizarTudo(getState(), { forcar: true });
    } catch (err) {
      msg.textContent = err?.message === "Informe seu nome ou apelido." ? err.message : traduzirErro(err);
      msg.dataset.tipo = "erro";
      btn.disabled = false;
    }
  });
  return form;
}

function renderEstadoNaoAutorizado(st) {
  if (acesso.semTabela) {
    return cardTrava(
      "A Área de Membros está sendo preparada",
      el("p", { text: "Sua conta já está criada. Assim que a área for liberada, os conteúdos aparecem aqui." }),
      linksAbertos()
    );
  }

  const pendente = acesso.minhas.find((m) => m.status === "pendente");
  const recusada = acesso.minhas.find((m) => m.status === "recusada");

  if (pendente) {
    const turma = nomeTurma(pendente.turma_id) || "sua turma";
    const areaForm = el("div", { class: "trava-editar", hidden: true });
    const btnEditar = el("button", {
      type: "button",
      class: "btn-secundario",
      text: "Trocar turma ou editar dados",
      onClick: () => {
        areaForm.hidden = !areaForm.hidden;
        if (!areaForm.childElementCount) areaForm.append(formTurma({ st, atual: pendente, rotulo: "Salvar" }));
      },
    });
    return cardTrava(
      "Conta criada!",
      el("p", { class: "status-pill status-pendente", text: "Aguardando liberação" }),
      el("p", { text: `Seu acesso à ${turma} está aguardando liberação. Assim que a administração confirmar, as Análises e os Guias aparecem aqui.` }),
      el(
        "div",
        { class: "trava-acoes" },
        el("button", { type: "button", class: "btn-secundario", text: "Atualizar", onClick: () => atualizarTudo(getState(), { forcar: true }) }),
        btnEditar
      ),
      areaForm,
      linksAbertos()
    );
  }

  if (recusada) {
    return cardTrava(
      "Acesso não liberado",
      el("p", { class: "status-pill status-recusada", text: "Pedido recusado" }),
      el("p", { text: `Seu pedido para a ${nomeTurma(recusada.turma_id) || "turma"} não foi aprovado. Se achar que houve engano, fale com a administração ou peça de novo.` }),
      formTurma({ st, atual: recusada, rotulo: "Pedir de novo" }),
      linksAbertos()
    );
  }

  // Sem pedido (1º acesso pelo Google, link mágico ou "ainda não estou em turma").
  return cardTrava(
    "Falta só um passo",
    el("p", { text: "Escolha sua turma para pedir acesso às Análises e aos Guias de Leitura e Fricção." }),
    formTurma({ st }),
    linksAbertos()
  );
}

/* ===================== ANÁLISES ===================== */

function chip(texto, ativo, onClick) {
  return el("button", { type: "button", class: "filtro-chip", "aria-pressed": String(ativo), text: texto, onClick });
}

function renderFiltros() {
  if (!elFiltros) return;
  // As turmas aparecem como blocos separados; aqui o filtro é só por categoria.
  const linhaCat = el(
    "div",
    { class: "filtro-linha", role: "group", "aria-label": "Filtrar por categoria" },
    chip("Tudo", filtroCategoria === "todas", () => setFiltro("cat", "todas")),
    ...Object.entries(CATEGORIAS).map(([k, rotulo]) => chip(rotulo, filtroCategoria === k, () => setFiltro("cat", k)))
  );
  elFiltros.replaceChildren(linhaCat);
}

function setFiltro(tipo, valor) {
  if (tipo === "turma") filtroTurma = valor;
  else filtroCategoria = valor;
  renderFiltros();
  renderAnalises();
}

function cardConteudo({ rotulo, titulo, subtitulo, resumo, meta, status, acoes, midia = null }) {
  const card = el("article", { class: "item-conteudo" });
  if (rotulo) card.append(el("p", { class: "tipo", text: rotulo }));
  card.append(el("h3", { text: titulo }));
  if (midia) card.append(el("div", { class: "item-midia" }, midia));
  if (subtitulo) card.append(el("p", { class: "item-autor", text: subtitulo }));
  if (status) card.append(el("p", { class: "status-pill status-guia", text: status }));
  if (resumo) card.append(el("p", { text: resumo }));
  if (meta) card.append(el("p", { class: "meta", text: meta }));
  if (acoes.length) card.append(el("div", { class: "item-acoes" }, ...acoes));
  tornarClicavel(card, acoes[0]);
  return card;
}

// O card inteiro vira um botão: tocar em qualquer parte dele faz o mesmo que a ação principal
// ("Ler a análise", "Abrir o guia"…). Vídeo, áudio, links e outros botões continuam com o próprio clique.
function tornarClicavel(card, acao) {
  if (!acao) return;
  card.classList.add("card-clicavel");
  card.addEventListener("click", (ev) => {
    if (ev.target.closest("a, button, audio, video, iframe, input, select, textarea, .item-midia, [data-sem-clique]")) return;
    if (window.getSelection && String(window.getSelection()).length) return;
    acao.click();
  });
}

function botaoAbrir(texto, item, tipo) {
  return el("button", { type: "button", class: "link-seta btn-link-seta", text: texto, onClick: () => abrirItem(item, tipo) });
}

function cardAnalise(a) {
  return cardConteudo({
    rotulo: CATEGORIAS[a.categoria] || CATEGORIAS.debates_tematicos,
    titulo: String(a.titulo || "Sem título"),
    subtitulo: a.origem || "",
    resumo: a.resumo || a.descricao || "",
    meta: [a.data_texto || formatarData(a.data || a.created_at), a.leitura].filter(Boolean).join(" · "),
    midia: midiaDe(a),
    acoes: acoesLeitura(a, "Ler a análise"),
  });
}

// Um bloco por turma, com todas as análises dela (Debates Temáticos, Clube do Livro e Guias).
function renderAnalises() {
  if (!elListaAnalises) return;
  const lista = analisesCache.filter((a) => filtroCategoria === "todas" || (a.categoria || "debates_tematicos") === filtroCategoria);
  if (!lista.length) {
    elListaAnalises.replaceChildren(vazio("Nenhuma análise por aqui ainda. Assim que sair a próxima, ela aparece nesta lista."));
    return;
  }
  const ordem = new Map((acesso?.turmas || []).map((t, i) => [String(t.id), i]));
  const grupos = new Map();
  for (const a of lista) {
    const k = a.turma_id == null ? "geral" : String(a.turma_id);
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(a);
  }
  const chaves = [...grupos.keys()].sort((x, y) => (ordem.get(x) ?? 999) - (ordem.get(y) ?? 999));
  elListaAnalises.replaceChildren(
    ...chaves.map((k) =>
      el(
        "section",
        { class: "bloco-turma", "aria-label": nomeTurma(k) || "Todas as turmas" },
        el("h3", { class: "bloco-turma-titulo", text: k === "geral" ? "Todas as turmas" : nomeTurma(k) || "Turma" }),
        el("div", { class: "bloco-turma-itens" }, ...grupos.get(k).map(cardAnalise))
      )
    )
  );
}

/* ===================== TABELA ÚNICA "conteudos" (molde reutilizável) ===================== */

let conteudosPromise = null;
function buscarConteudos() {
  if (conteudosPromise) return conteudosPromise;
  conteudosPromise = (async () => {
    const { data, error } = await getClient().from("conteudos").select("*").eq("publicado", true).order("ordem", { ascending: true });
    if (error) {
      if (!ehTabelaAusente(error)) console.warn("[membros] conteudos:", error.message);
      return [];
    }
    return (data || []).map(normalizarConteudo);
  })();
  return conteudosPromise;
}

// Converte uma linha de public.conteudos para o mesmo formato das tabelas antigas.
function normalizarConteudo(c) {
  const j = c.conteudo_json && typeof c.conteudo_json === "object" ? c.conteudo_json : {};
  const turma = acesso?.turmas?.find((t) => t.slug === c.turma);
  return {
    ...j,
    id: `c-${c.id}`,
    slug: c.slug,
    tipo: c.tipo,
    titulo: c.titulo,
    turma_id: turma?.id ?? null,
    categoria: j.categoria || "debates_tematicos",
    youtube_id: c.youtube_id,
    audio_url: c.audio_url,
    pdf_url: c.pdf_url,
    conteudo_html: j.html || null,
    conteudo: j.texto || null,
    publicado: c.publicado,
  };
}

function midiaDe(item) {
  if (!item.youtube_id && !item.audio_url && !item.pdf_url) return null;
  return montarMidia({ youtube_id: item.youtube_id, audio_url: item.audio_url, pdf_url: item.pdf_url, titulo: item.titulo });
}

function paginaSegura(p) {
  const s = String(p || "").trim();
  return /^[a-z0-9][a-z0-9-]*\.html$/i.test(s) ? s : null;
}

function acoesLeitura(item, rotulo) {
  const pagina = paginaSegura(item.pagina);
  if (pagina) return [el("a", { class: "link-seta", href: pagina, text: rotulo })];
  if (extrairHtml(item) || item.storage_path || extrairTextoSimples(item)) return [botaoAbrir(rotulo, item, "principal")];
  return [];
}

async function carregarAnalises() {
  if (!elListaAnalises) return;
  elListaAnalises.replaceChildren(vazio("Carregando análises…"));
  const client = getClient();
  let res = await client.from("analises_debates").select("*").order("ordem", { ascending: true });
  if (res.error) res = await client.from("analises_debates").select("*");
  const novos = (await buscarConteudos()).filter((c) => c.tipo === "analise_debate");
  if (res.error && !novos.length) {
    elListaAnalises.replaceChildren(vazio(traduzirErro(res.error)));
    return;
  }
  const antigos = res.error ? [] : (res.data || []).filter((a) => a.publicado !== false);
  // Se o mesmo título existir nas duas tabelas, fica a versão nova (com mídia).
  const titulosNovos = new Set(novos.map((n) => n.titulo));
  analisesCache = [...novos, ...antigos.filter((a) => !titulosNovos.has(a.titulo))];
  const libs = [...acesso.liberadas];
  if (libs.length === 1) filtroTurma = libs[0];
  renderFiltros();
  renderAnalises();
}

/* ===================== GUIAS DE LEITURA E FRICÇÃO ===================== */

async function carregarGuias() {
  if (!elListaGuias) return;
  elListaGuias.replaceChildren(vazio("Carregando guias…"));
  const client = getClient();
  let res = await client.from("conteudos_guias").select("*").order("ordem", { ascending: true });
  if (res.error) res = await client.from("conteudos_guias").select("*");
  const novos = (await buscarConteudos()).filter((c) => c.tipo === "guia_leitura_ficcao");
  if (res.error && !novos.length) {
    elListaGuias.replaceChildren(vazio(traduzirErro(res.error)));
    return;
  }
  const guias = [...novos, ...(res.error ? [] : (res.data || []).filter((g) => g.publicado !== false))];
  if (!guias.length) {
    elListaGuias.replaceChildren(vazio("Os guias do Clube do Livro aparecem aqui assim que cada ciclo começar."));
    return;
  }
  elListaGuias.replaceChildren(
    ...guias.map((g) => {
      const acoes = acoesLeitura(g, "Ler o guia");
      if (g.pdf_path) acoes.push(botaoAbrir("PDF", g, "pdf"));
      if (g.audio_path) acoes.push(botaoAbrir("Ouvir áudio", g, "audio"));
      const link = linkSeguro(g.link_url);
      if (link) acoes.push(el("a", { class: "link-seta", href: link, target: "_blank", rel: "noopener noreferrer", text: "Abrir link" }));
      const titulo = g.livro ? String(g.livro) : String(g.titulo || "Guia");
      return cardConteudo({
        rotulo: [g.ciclo, nomeTurma(g.turma_id)].filter(Boolean).join(" · ") || "Clube do Livro",
        titulo,
        subtitulo: [g.autor, g.livro && g.titulo && g.titulo !== g.livro ? g.titulo : ""].filter(Boolean).join(" · "),
        status: g.status || "",
        resumo: g.resumo || g.descricao || "",
        meta: [g.duracao || g.leitura, g.audio_url || g.audio_path ? "com audiobook" : ""].filter(Boolean).join(" · "),
        midia: midiaDe(g),
        acoes,
      });
    })
  );
}

/* ===================== APROVAÇÕES (ADMIN) ===================== */

async function carregarAdmin() {
  if (!elListaAdmin) return;
  elListaAdmin.replaceChildren(vazio("Carregando solicitações…"));
  const client = getClient();
  const { data, error } = await client.from("turma_membros").select("*").order("created_at", { ascending: false });
  if (error) {
    elListaAdmin.replaceChildren(vazio(ehTabelaAusente(error) ? "Rode o SQL da Área de Membros no Supabase para ativar as aprovações por turma." : traduzirErro(error)));
    return;
  }
  const todas = data || [];
  const linhas = filtroAdmin === "todas" ? todas : todas.filter((r) => r.status === filtroAdmin);
  const nPend = todas.filter((r) => r.status === "pendente").length;

  const topo = el(
    "div",
    { class: "admin-topo" },
    el(
      "div",
      { class: "filtro-linha", role: "group", "aria-label": "Filtrar solicitações" },
      chip(`Pendentes (${nPend})`, filtroAdmin === "pendente", () => ((filtroAdmin = "pendente"), carregarAdmin())),
      chip("Aprovadas", filtroAdmin === "aprovada", () => ((filtroAdmin = "aprovada"), carregarAdmin())),
      chip("Todas", filtroAdmin === "todas", () => ((filtroAdmin = "todas"), carregarAdmin()))
    ),
    el("button", { type: "button", class: "btn-secundario", text: "Atualizar", onClick: carregarAdmin })
  );

  if (!linhas.length) {
    elListaAdmin.replaceChildren(topo, vazio("Nada por aqui."));
    return;
  }

  const cards = linhas.map((row) => {
    const msg = el("p", { class: "auth-status", role: "status", "aria-live": "polite" });
    const decidir = async (decisao, botoes) => {
      msg.textContent = "";
      botoes.forEach((b) => (b.disabled = true));
      const { error: e } = await client.rpc("cc_decidir_turma", { p_membro_id: row.id, p_decisao: decisao });
      if (e) {
        msg.textContent = traduzirErro(e);
        msg.dataset.tipo = "erro";
        botoes.forEach((b) => (b.disabled = false));
      } else carregarAdmin();
    };
    const acoes = el("div", { class: "admin-acoes" });
    if (row.status !== "aprovada") {
      const ap = el("button", { type: "button", class: "btn-admin btn-aprovar", text: "Aprovar" });
      const re = el("button", { type: "button", class: "btn-admin btn-recusar", text: "Recusar", hidden: row.status === "recusada" });
      ap.addEventListener("click", () => decidir("aprovada", [ap, re]));
      re.addEventListener("click", () => decidir("recusada", [ap, re]));
      acoes.append(ap, re);
    } else {
      const rv = el("button", { type: "button", class: "btn-admin btn-recusar", text: "Revogar acesso" });
      rv.addEventListener("click", () => decidir("recusada", [rv]));
      acoes.append(rv);
    }
    const rotuloStatus = { pendente: "Pendente", aprovada: "Aprovada", recusada: "Recusada" }[row.status] || row.status;
    const dados = [
      ["Turma", nomeTurma(row.turma_id) || `#${row.turma_id}`],
      ["E-mail", row.email || "—"],
      ["WhatsApp", row.whatsapp || "Não informado"],
      ["Pedido em", formatarData(row.created_at)],
    ];
    return el(
      "article",
      { class: "item-conteudo admin-card" },
      el("div", { class: "admin-card-head" }, el("h3", { text: row.nome || "Sem nome informado" }), el("span", { class: `status-pill status-${row.status}`, text: rotuloStatus })),
      el("dl", { class: "admin-dados" }, ...dados.map(([k, v]) => el("div", {}, el("dt", { text: k }), el("dd", { text: v })))),
      acoes,
      msg
    );
  });
  elListaAdmin.replaceChildren(topo, ...cards);
}

/* ===================== ANAMNESE (PRIMEIRO ACESSO) ===================== */

// true quando perfis_membros.anamnese_ciclo_atual é 0 ou não existe linha.
// "Fazer depois" na anamnese adia só nesta sessão do navegador. Erro de rede/tabela: não bloqueia nada.
async function precisaAnamnese(st) {
  try {
    if (sessionStorage.getItem("cc-membros-anamnese-adiada")) return false;
  } catch (_) {}
  try {
    const { data, error } = await getClient().from("perfis_membros").select("anamnese_ciclo_atual").eq("user_id", st.user.id).maybeSingle();
    if (error) return false;
    const ciclo = Number(data?.anamnese_ciclo_atual || 0);
    try {
      const atual = JSON.parse(localStorage.getItem("cc-membros-perfil") || "{}");
      localStorage.setItem("cc-membros-perfil", JSON.stringify({ ...atual, ciclo }));
    } catch (_) {}
    return ciclo < 1;
  } catch (_) {
    return false;
  }
}

/* ===================== BARRA DE CONTA, ABAS E ESTADOS ===================== */

function renderBarra(st) {
  if (!elBarra) return;
  if (st.loading) {
    elBarra.replaceChildren(el("p", { class: "membros-info", text: "Verificando sua sessão…" }));
    return;
  }
  if (!st.user) {
    elBarra.replaceChildren(
      el("button", { type: "button", class: "btn-membros", text: "Entrar ou criar conta", onClick: () => openAuthModal("entrar") })
    );
    return;
  }
  elBarra.replaceChildren(
    el(
      "div",
      { class: "membros-logado" },
      el("div", { class: "membros-id" }, el("span", { class: "membros-nome", text: getDisplayName(st.user, st.profile) }), el("span", { class: "role-pill", text: ROLE_LABEL[st.role] || "Membro" })),
      el("a", { class: "btn-membros btn-meu-perfil", href: "meu-perfil.html", text: "Meu Perfil" }),
      botaoSair()
    )
  );
}

function selecionarAba(nome, { atualizarHash = true } = {}) {
  const ehAdmin = getState().role === "admin";
  const alvo = nome === "admin" && ehAdmin ? "admin" : nome === "guias" ? "guias" : "analises";
  abaAtiva = alvo;
  document.querySelectorAll("[data-aba]").forEach((tab) => tab.setAttribute("aria-selected", String(tab.dataset.aba === alvo)));
  document.querySelectorAll("[data-painel]").forEach((sec) => (sec.hidden = sec.dataset.painel !== alvo));
  if (atualizarHash && location.hash !== `#${alvo}`) history.replaceState(null, "", `#${alvo}`);
  if (alvo === "admin") carregarAdmin();
}

function lerHash() {
  const h = (location.hash || "").toLowerCase();
  if (h === "#guias" || h === "#leitura") abaAtiva = "guias";
  else if (h === "#admin") abaAtiva = "admin";
  else if (h === "#analises" || h === "#debates") abaAtiva = "analises";
  if (h === "#entrar") openAuthModal("entrar");
  else if (h === "#cadastro") openAuthModal("cadastro");
}

function mostrar({ vitrine = false, estado = null, hub = false }) {
  if (elVitrine) elVitrine.hidden = !vitrine;
  if (elEstado) {
    elEstado.hidden = !estado;
    elEstado.replaceChildren(...(estado ? [estado] : []));
  }
  if (elHub) elHub.hidden = !hub;
}

let ultimaChave = null;
async function atualizarTudo(st, { forcar = false } = {}) {
  renderBarra(st);
  if (elTabAdmin) elTabAdmin.hidden = st.role !== "admin";

  const chave = `${st.loading}|${st.configured}|${st.user?.id || ""}|${st.role || ""}`;
  if (!forcar && chave === ultimaChave) return;
  ultimaChave = chave;

  if (st.loading) {
    // Com sessão guardada no aparelho, não mostra a vitrine de "Entrar" só para escondê-la logo depois.
    if (temSessaoLocal()) mostrar({ estado: vazio("Verificando seu acesso…") });
    else mostrar({ vitrine: true });
    return;
  }
  if (!st.configured) {
    mostrar({ vitrine: true, estado: cardTrava("Área de Membros indisponível", el("p", { text: st.configError || "Tente de novo em instantes." })) });
    return;
  }
  if (!st.user) {
    acesso = null;
    analisesCache = [];
    mostrar({ vitrine: true });
    return;
  }

  mostrar({ estado: vazio("Verificando seu acesso…") });
  try {
    acesso = await carregarAcesso(st);
    conteudosPromise = null;
  } catch (err) {
    mostrar({ estado: cardTrava("Não deu para verificar seu acesso", el("p", { text: traduzirErro(err) }), el("div", { class: "trava-acoes" }, botaoSair())) });
    return;
  }

  if (!acesso.autorizado) {
    mostrar({ estado: renderEstadoNaoAutorizado(st) });
    return;
  }

  // Primeiro acesso de um membro liberado: leva para a Anamnese (Ciclo 1) antes da Área de Membros.
  if (await precisaAnamnese(st)) {
    location.replace("anamnese.html");
    return;
  }

  mostrar({ hub: true });
  selecionarAba(abaAtiva, { atualizarHash: false });
  carregarAnalises();
  carregarGuias();
}

/* ===================== INICIALIZAÇÃO ===================== */

document.querySelectorAll("[data-aba]").forEach((tab) => tab.addEventListener("click", () => selecionarAba(tab.dataset.aba)));
document.querySelectorAll("[data-abrir-auth]").forEach((b) => b.addEventListener("click", () => openAuthModal(b.dataset.abrirAuth || "entrar")));
addEventListener("hashchange", () => {
  lerHash();
  if (elHub && !elHub.hidden) selecionarAba(abaAtiva, { atualizarHash: false });
});

lerHash();
onAuthChange((st) => {
  atualizarTudo(st);
});
initAuth().then(() => {
  // Erro no retorno do Google (cancelado, provedor desligado etc.): reabre a caixa com a explicação.
  const { authError, user } = getState();
  if (authError && !user) openAuthModal("entrar", { erro: authError });
});

