// Página Conteúdos: vitrine pública (deslogado) + Biblioteca do app (logado): Análises por turma, Guias & Áudio e Aprovações.
// O visual da Biblioteca está em css/biblioteca.css e só vale com html.bib-app (navegacao.js).
// Toda renderização de dados vindos do Supabase usa textContent (evita XSS).
// Documentos HTML ficam isolados em <iframe sandbox="allow-scripts"> (sem allow-same-origin);
// as reflexões do leitor chegam ao site só por postMessage validado (ponte do Caderno de Fricção),
// e arquivos do Storage privado são abertos por Signed URL de curta duração.
// A proteção REAL é a RLS no Supabase (ver supabase/2026-12-19-area-membros-turmas.sql);
// este arquivo só organiza a experiência.

import { STORAGE_BUCKET } from "./supabase-config.js";
import {
  initAuth,
  onAuthChange,
  getClient,
  getState,
  openAuthModal,
  traduzirErro,
  temSessaoLocal,
} from "./auth.js";
import { botaoSair, cardTrava, carregarAcesso, ehTabelaAusente, nomeDaTurma, renderEstadoNaoAutorizado } from "./acesso-turma.js";
import { montarMidia } from "./molde-midia.js";
import { CCMET, ALCANCES, ESCALA_CCMET, LEITURAS_MICRO, microDe, semanaIso, comparaCriterio, direcaoCalibracao } from "./perfil-dados.js";
import { tocar } from "./sons.js";
import { somAba, somAcao, somConquista } from "./ui-sons.js";
import { icone3d } from "./icones-3d.js";
import { montarMural } from "./mural.js";
import { SCRIPT_CHECKPOINTS, CHAVES_CHECKPOINT, metaDoLeitor, montarSync, progressoDe } from "./leitor-percurso.js";
import { registrarEvento, marcoDeDebate, marcoMicro, sincronizarJornada, gamificacaoDisponivel, SEMENTES_DO_CHECKPOINT } from "./telemetria.js";
import { montarDestaquesMesa, montarPautas, montarPainelAdmin } from "./gamificacao.js";
import { abrirMapa, abrirTour, agendarTour, ligarComo, tourPedido, tourVisto } from "./tour-onboarding.js";
import { modoSoTour, sairDoModo } from "./modo-membro-novo.js";

// As duas dinâmicas de debate das Análises, cada uma com a sua cor (css/biblioteca.css).
const DINAMICAS = {
  debates_tematicos: { t: "Debate Temático", tom: "tom-tematico" },
  clube_do_livro: { t: "Clube do Livro", tom: "tom-clube" },
};
// Categoria que marca um guia, esteja ele em qual tabela estiver: vai sempre para a aba Guias & Áudio.
const CATEGORIA_GUIA = "guias_leitura_friccao";
const dinamicaDe = (a) => DINAMICAS[a.categoria] || DINAMICAS.debates_tematicos;

const $ = (sel) => document.querySelector(sel);
const elBarra = $("[data-membros-barra]");
const elVitrine = $("[data-vitrine]");
const elEstado = $("[data-estado]");
const elHub = $("[data-hub]");
const elTabAdmin = $('[data-aba="admin"]');
const elFiltros = $("[data-filtros-analises]");
const elListaAnalises = $("[data-lista-analises]");
const elListaGuias = $("[data-lista-guias]");
const elTurmas = $("[data-turmas]");
const elFiltrosGuias = $("[data-filtros-guias]");
const elSementes = $("[data-bib-sementes-txt]");
const elListaAdmin = $("[data-lista-admin]");
const elDestaques = $("[data-destaques-mesa]");
const elPautas = $("[data-pautas]");
const elAdminGamificacao = $("[data-admin-gamificacao]");

let abaAtiva = "analises";
let acesso = null; // { turmas, minhas, liberadas:Set<id>, autorizado, semTabela }
let analisesCache = [];
let guiasCache = [];
let filtroTurma = "todas";
let filtroCategoria = "todas";
let filtroGuia = "todas";
let buscaGuia = "";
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

const setaTxt = (t) => el("span", { class: "bib-seta", "aria-hidden": "true", text: t });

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

function nomeTurma(id) {
  return nomeDaTurma(acesso?.turmas, id);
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
    el("button", { type: "button", class: "leitor-fechar leitor-voltar", onClick: () => (somAba(), fecharLeitor()) }, setaTxt("←"), "Voltar para Biblioteca"),
    el("h2", { id: "leitor-titulo", class: "leitor-titulo", text: "" }),
    el(
      "div",
      { class: "leitor-botoes" },
      el("button", {
        type: "button",
        class: "leitor-fechar leitor-tema",
        "data-leitor-tema": "",
        "aria-pressed": "false",
        text: "Modo Papel",
        onClick: () => {
          const novo = temaLeitor() === "papel" ? "escuro" : "papel";
          guardarTema(novo);
          aplicarTemaLeitor(novo);
        },
      })
    )
  );
  dialog.append(topo, el("div", { class: "leitor-sync", "data-sync": "", hidden: true }), el("div", { class: "leitor-corpo", "data-leitor-corpo": "" }), el("div", { class: "micro", "data-micro": "", hidden: true }), el("div", { class: "micro mural", "data-mural": "", hidden: true }));
  dialog.addEventListener("close", () => {
    limparLeitor();
    pintarSelosDeSemente();
  });
  document.body.appendChild(dialog);
  leitorEl = dialog;
  aplicarTemaLeitor(temaLeitor(), { avisarFrame: false });
  return dialog;
}

function limparLeitor() {
  ponte = null;
  clearTimeout(timerLeitura);
  syncCtl?.destruir();
  syncCtl = null;
  pendentesSync.length = 0;
  for (const m of leitorEl?.querySelectorAll("[data-micro], [data-mural]") || []) {
    m.hidden = true;
    m.classList.remove("aberta");
    m.replaceChildren();
  }
  microCtl = null;
  muralCtl = null;
  leitorEl?.querySelector("[data-leitor-corpo]")?.replaceChildren();
}

function fecharLeitor() {
  if (leitorEl?.open) leitorEl.close();
  limparLeitor();
}

/* ---------- Tema do leitor: Escuro (padrão) ou Modo Papel (claro) ---------- */
// O aparelho guarda a escolha. O documento isolado não consegue guardar nada sozinho
// (sandbox sem allow-same-origin), então quem guarda é o site.
const CHAVE_TEMA = "cc-leitor-tema";
function temaLeitor() {
  try {
    return localStorage.getItem(CHAVE_TEMA) === "papel" ? "papel" : "escuro";
  } catch {
    return "escuro";
  }
}
function guardarTema(tema) {
  try {
    localStorage.setItem(CHAVE_TEMA, tema);
  } catch {}
}
let trocaTema = 0;
function aplicarTemaLeitor(tema, { avisarFrame = true } = {}) {
  const papel = tema === "papel";
  const bt = leitorEl?.querySelector("[data-leitor-tema]");
  if (bt) {
    bt.setAttribute("aria-pressed", String(papel));
    bt.textContent = papel ? "Modo Escuro" : "Modo Papel";
  }
  const frame = avisarFrame ? ponte?.frame : null;
  const trocar = () => {
    leitorEl?.classList.toggle("leitor-papel", papel);
    if (frame?.contentWindow) frame.contentWindow.postMessage({ cc: "site", tipo: "tema", tema }, "*");
  };
  clearTimeout(trocaTema);
  // Com o documento aberto, ele some por um instante, troca de tema escondido e volta: sem clarão.
  if (!frame || !leitorEl || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    leitorEl?.classList.remove("leitor-trocando");
    trocar();
    return;
  }
  leitorEl.classList.add("leitor-trocando");
  trocaTema = setTimeout(() => {
    trocar();
    trocaTema = setTimeout(() => leitorEl?.classList.remove("leitor-trocando"), 90);
  }, 180);
}

/* ---------- Ponte segura leitor ⇄ site (Caderno de Fricção) ----------
   O documento roda isolado (origem opaca). Ele fala com o site só por postMessage:
   - leitor → site: {cc:"leitor", tipo:"pronto"|"salvar"|"tema", ...}
   - site → leitor: {cc:"site",   tipo:"carregar"|"salvo"|"tema", ...}
   O site confere a ORIGEM da mensagem (precisa ser o iframe aberto agora), o tipo e cada campo,
   e só então grava no Supabase com a sessão do próprio membro (RLS: auth.uid() = user_id). */
let ponte = null; // { frame, slug }
const RX_SLUG = /^[a-z0-9][a-z0-9_-]{0,119}$/;
const RX_CAIXA = /^[A-Za-z0-9_-]{1,40}$/;

function slugDoItem(item) {
  const s = String(item?.slug || "").trim().toLowerCase();
  if (RX_SLUG.test(s)) return s;
  const id = String(item?.id || "").trim().toLowerCase();
  return id && RX_SLUG.test(`a-${id}`) ? `a-${id}` : null;
}

// Script que entra no documento isolado. Não lê nada do site: só conversa por mensagens.
const SCRIPT_PONTE = String.raw`(function(){
var P=window.parent;if(!P||P===window)return;
var RX=/^[A-Za-z0-9_-]{1,40}$/,cx={},tm={};
function msg(o){o.cc="leitor";try{P.postMessage(o,"*")}catch(e){}}
function tema(t){var p=t==="papel";document.documentElement.setAttribute("data-theme",p?"light":"dark");var r=document.getElementById(p?"th-l":"th-d");if(r)r.checked=true}
function st(t,txt,erro){var s=t.__ccSt;if(!s){s=t.nextElementSibling;if(!s||!s.classList.contains("saved")){s=document.createElement("div");s.className="saved";t.insertAdjacentElement("afterend",s)}t.__ccSt=s}s.textContent=txt;s.style.color=erro?"#F4515C":""}
function rot(t){var l=t.closest(".lens"),h=l&&l.querySelector("h3");var r=(h&&h.textContent)||t.getAttribute("aria-label")||"";return r.replace(/\s+/g," ").trim().slice(0,160)}
function enviar(id){var t=cx[id];clearTimeout(tm[id]);tm[id]=0;msg({tipo:"salvar",caixa:id,lente:rot(t),texto:String(t.value||"").slice(0,20000)});st(t,"Salvando no seu Caderno de Fricção…")}
addEventListener("DOMContentLoaded",function(){
 tema(document.documentElement.getAttribute("data-cc-tema")||"escuro");
 document.querySelectorAll("input[name=th]").forEach(function(r){r.addEventListener("change",function(){if(r.checked)msg({tipo:"tema",tema:r.id==="th-l"?"papel":"escuro"})})});
 document.querySelectorAll("textarea[data-save]").forEach(function(t){var id=t.getAttribute("data-save");if(!RX.test(id)||cx[id])return;cx[id]=t;
  t.addEventListener("input",function(){clearTimeout(tm[id]);st(t,"Digitando…");tm[id]=setTimeout(function(){enviar(id)},900)});
  t.addEventListener("blur",function(){if(tm[id])enviar(id)})});
 msg({tipo:"pronto",caixas:Object.keys(cx)});
});
addEventListener("message",function(e){if(e.source!==P)return;var d=e.data;if(!d||typeof d!=="object"||d.cc!=="site")return;
 if(d.tipo==="tema"&&(d.tema==="papel"||d.tema==="escuro"))tema(d.tema);
 else if(d.tipo==="carregar"&&d.caixas&&typeof d.caixas==="object"){for(var k in cx){var v=d.caixas[k];if(typeof v==="string"&&v){cx[k].value=v;var n=cx[k].closest("details.note");if(n)n.open=true;st(cx[k],"Salvo no seu Caderno de Fricção")}}}
 else if(d.tipo==="salvo"&&typeof d.caixa==="string"&&cx[d.caixa]){st(cx[d.caixa],d.ok?"Salvo no seu Caderno de Fricção ✓":"Não deu para salvar agora. Seu texto continua aqui; tente de novo em instantes.",!d.ok)}
});
})();`;

// Prepara o HTML do documento: tema escolhido, texto de corpo mais suave no escuro (#E6E1DA,
// títulos continuam mais claros) e a ponte do Caderno.
function prepararDocumento(html, slug = null) {
  const tema = temaLeitor();
  const marcado = tema === "papel" ? "th-l" : "th-d";
  // A escolha já vem marcada no próprio botão do documento (evita piscar no tema errado).
  html = html.replace(new RegExp(`(<input[^>]*id="${marcado}"[^>]*?)(\\s*/?>)`, "i"), "$1 checked$2");
  html = html.replace(/<html([^>]*)>/i, (m, a) => `<html${a.replace(/\sdata-(cc-tema|theme)="[^"]*"/gi, "")} data-cc-tema="${tema}" data-theme="${tema === "papel" ? "light" : "dark"}"${slug ? ` data-cc-debate="${slug}"` : ""}>`);
  // Ponte do Caderno + ponte padrão de checkpoints (só observa o documento; ver js/leitor-percurso.js).
  const cabeca = "<script>" + SCRIPT_PONTE + "<\/script><script>" + SCRIPT_CHECKPOINTS + "<\/script>";
  const estilo = "<style>body{color:light-dark(#141416,#E6E1DA)}h1,h2,h3{color:light-dark(#141416,#F5F3EF)}</style>";
  html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + cabeca) : cabeca + html;
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, estilo + "</head>") : html + estilo;
}

function iframeIsolado(titulo, { src, srcdoc }, item = null) {
  const f = document.createElement("iframe");
  f.className = "leitor-frame";
  // Nunca allow-same-origin junto com allow-scripts: o documento fica sem acesso ao site e à sessão.
  f.setAttribute("sandbox", "allow-scripts allow-popups");
  f.setAttribute("referrerpolicy", "no-referrer");
  f.setAttribute("title", titulo);
  if (srcdoc) {
    const slug = slugDoItem(item);
    f.srcdoc = prepararDocumento(srcdoc, slug);
    ponte = slug ? { frame: f, slug } : { frame: f, slug: null };
  } else f.src = src;
  return f;
}

async function lerCaderno(slug) {
  const client = getClient();
  const uid = getState().user?.id;
  if (!client || !uid) return {};
  const { data, error } = await client.from("caderno_friccao").select("caixa_id,texto").eq("user_id", uid).eq("conteudo_slug", slug);
  if (error) {
    if (!ehTabelaAusente(error)) console.warn("[caderno]", error.message);
    return {};
  }
  return Object.fromEntries((data || []).map((r) => [r.caixa_id, r.texto]));
}

async function salvarCaderno(slug, caixa, lente, texto) {
  const client = getClient();
  const uid = getState().user?.id;
  if (!client || !uid) return false;
  const q = client.from("caderno_friccao");
  const { error } = texto.trim()
    ? await q.upsert({ user_id: uid, conteudo_slug: slug, caixa_id: caixa, lente: lente || null, texto }, { onConflict: "user_id,conteudo_slug,caixa_id" })
    : await q.delete().eq("user_id", uid).eq("conteudo_slug", slug).eq("caixa_id", caixa);
  if (error) console.warn("[caderno]", error.message);
  // Telemetria: só o fato de ter salvo (nunca o texto).
  else if (texto.trim()) registrarEvento("caderno_salvo", slug);
  return !error;
}

addEventListener("message", async (ev) => {
  const p = ponte;
  if (!p || !p.frame.contentWindow || ev.source !== p.frame.contentWindow) return;
  const d = ev.data;
  if (!d || typeof d !== "object" || d.cc !== "leitor" || typeof d.tipo !== "string") return;
  const responder = (o) => p.frame.contentWindow?.postMessage({ cc: "site", ...o }, "*");

  if (d.tipo === "tema") {
    if (d.tema !== "papel" && d.tema !== "escuro") return;
    guardarTema(d.tema);
    aplicarTemaLeitor(d.tema, { avisarFrame: false });
  } else if (d.tipo === "pronto") {
    if (!p.slug) return;
    const caixas = await lerCaderno(p.slug);
    if (ponte === p) responder({ tipo: "carregar", caixas });
  } else if (d.tipo === "salvar") {
    const { caixa, lente, texto } = d;
    if (!p.slug || typeof caixa !== "string" || !RX_CAIXA.test(caixa) || typeof texto !== "string" || texto.length > 20000) return;
    if (lente != null && (typeof lente !== "string" || lente.length > 160)) return;
    const ok = await salvarCaderno(p.slug, caixa, lente, texto);
    if (ponte === p) responder({ tipo: "salvo", caixa, ok });
  } else if (d.tipo === "checkpoint") {
    // Ponte padrão de checkpoints: só chaves conhecidas; o debate é sempre o do leitor aberto (p.slug).
    if (!p.slug || !CHAVES_CHECKPOINT.includes(d.chave)) return;
    noSync((c) => c.checkpoint(d.chave));
    // Banco (PR C): evento da jornada + Sementes do marco. Falha em silêncio sem a migration.
    marcoDeDebate(p.slug, d.chave);
  } else if (d.tipo === "checkpoint_mapa") {
    if (!Array.isArray(d.chaves)) return;
    const chaves = d.chaves.filter((k) => typeof k === "string" && CHAVES_CHECKPOINT.includes(k));
    noSync((c) => c.mapa(chaves));
  } else if (d.tipo === "questoes_abertas") {
    if (!Array.isArray(d.itens)) return;
    const itens = d.itens.filter((t) => typeof t === "string" && t.trim() && t.length <= 300).slice(0, 6);
    if (itens.length) muralCtl?.questoes?.(itens);
  } else if (d.tipo === "tese_pronta") {
    const { texto, classe, evidencia } = d;
    if (typeof texto !== "string" || texto.trim().length < 10 || texto.length > 1200) return;
    if (typeof classe !== "string" || classe.length > 40 || typeof evidencia !== "string" || evidencia.length > 1200) return;
    muralCtl?.tese?.({ texto: texto.trim(), classe: classe.trim(), evidencia: evidencia.trim() });
  }
});

/* ---------- Leitura engajada: 3 minutos com o documento aberto e a aba visível ---------- */
let timerLeitura = 0;
function vigiarLeitura(slug) {
  clearTimeout(timerLeitura);
  if (!slug) return;
  let restante = 180000;
  let desde = Date.now();
  const passo = () => {
    if (!leitorEl?.open || ponte?.slug !== slug) return;
    if (document.hidden) {
      desde = Date.now();
      timerLeitura = setTimeout(passo, 5000);
      return;
    }
    restante -= Date.now() - desde;
    desde = Date.now();
    if (restante <= 0) registrarEvento("leitura_engajada", slug);
    else timerLeitura = setTimeout(passo, Math.min(restante, 15000));
  };
  timerLeitura = setTimeout(passo, 15000);
}

/* ---------- Leitor sincronizado (vídeo + Percurso do Debate) ---------- */
let syncCtl = null;
async function montarSyncDo(item) {
  const caixa = leitorEl?.querySelector("[data-sync]");
  const slug = slugDoItem(item);
  const p = ponte;
  if (!caixa || !slug || !p) return;
  const meta = await metaDoLeitor(item);
  if (ponte !== p) return; // o leitor fechou ou mudou de conteúdo
  syncCtl?.destruir();
  syncCtl = montarSync(caixa, { slug, meta, enviarAoDoc: (o) => p.frame.contentWindow?.postMessage({ cc: "site", ...o }, "*") });
  for (const m of pendentesSync.splice(0)) if (syncCtl) m(syncCtl);
}
// Mensagens do documento que chegam antes da faixa existir (o mapa sai no DOMContentLoaded).
const pendentesSync = [];
function noSync(fn) {
  if (syncCtl) fn(syncCtl);
  else if (pendentesSync.length < 20) pendentesSync.push(fn);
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
      corpo.replaceChildren(iframeIsolado(titulo, { srcdoc: html }, item));
      vigiarLeitura(slugDoItem(item));
      montarSyncDo(item);
      montarMicro(item);
      montarMuralDo(item);
      return;
    }

    const storage = resolverStorage(item.storage_path, item.storage_bucket);
    if (storage) {
      const url = await urlAssinada(storage);
      if (/\.html?$/i.test(storage.path)) {
        // Busca o HTML e injeta via srcdoc: o Storage serve HTML como texto puro por segurança.
        const resp = await fetch(url, { cache: "no-store" });
        if (!resp.ok) throw new Error("Arquivo indisponível.");
        corpo.replaceChildren(iframeIsolado(titulo, { srcdoc: await resp.text() }, item));
        vigiarLeitura(slugDoItem(item));
        montarSyncDo(item);
        montarMicro(item);
        montarMuralDo(item);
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

/* ===================== MICROCALIBRAÇÃO DO DEBATE (fora do leitor isolado) =====================
   Fica numa faixa embaixo do documento, no próprio site (nunca dentro do iframe).
   Exercícios por conteúdo: MICROCALIBRACOES em js/perfil-dados.js. Salva em public.calibracoes
   (RLS: auth.uid() = user_id). Nada de soma, nota total ou ranking: 5 critérios separados. */
// Só uma faixa aberta por vez (Microcalibração ou Mural), para o documento continuar visível.
let microCtl = null;
let muralCtl = null;

function montarMuralDo(item) {
  const caixa = leitorEl?.querySelector("[data-mural]");
  const slug = slugDoItem(item);
  const turmaId = item.turma_id ?? [...(acesso?.liberadas || [])][0] ?? null;
  if (!caixa || !slug || turmaId == null) return;
  muralCtl = montarMural(caixa, { slug, turmaId, aoAbrir: () => microCtl?.fechar() });
}

async function montarMicro(item) {
  const caixa = leitorEl?.querySelector("[data-micro]");
  const slug = slugDoItem(item);
  const ex = microDe(slug);
  if (!caixa || !ex) return;
  const uid = getState().user?.id;
  if (!uid) return;
  const client = getClient();
  let salva = null;
  const r = await client.from("calibracoes").select("*").eq("user_id", uid).eq("conteudo_slug", slug).maybeSingle();
  if (r.error && !ehTabelaAusente(r.error)) console.warn("[micro]", r.error.message);
  else salva = r.data || null;
  if (!leitorEl?.open || ponte?.slug !== slug) return; // o leitor fechou ou mudou de conteúdo

  const estado = el("small", { class: "micro-estado" });
  const barra = el("button", { type: "button", class: "micro-barra", "aria-expanded": "false", "aria-controls": "micro-painel" }, el("span", { class: "micro-titulo", text: "Microcalibração · ~60s" }), estado);
  const painel = el("section", { class: "micro-painel", id: "micro-painel", hidden: true, "aria-label": "Microcalibração do debate" });
  const pintarEstado = () => (estado.textContent = salva ? "Feita · ver resumo" : "3 passos rápidos");
  pintarEstado();
  const abrirFechar = (abrir) => {
    painel.hidden = !abrir;
    barra.setAttribute("aria-expanded", String(abrir));
    caixa.classList.toggle("aberta", abrir);
  };
  microCtl = { fechar: () => abrirFechar(false) };
  barra.addEventListener("click", () => {
    const abrir = painel.hidden;
    abrirFechar(abrir);
    tocar(abrir ? "abrir" : "fechar");
    if (abrir) {
      muralCtl?.fechar();
      salva ? resumo() : passo(1);
    }
  });
  caixa.replaceChildren(barra, painel);
  caixa.hidden = false;

  // Respostas em andamento (começa do que já foi salvo, se for revisão).
  let resp = { alcance: null, crit: {}, conf: 75 };
  const deSalva = () => ({
    alcance: salva?.respostas_json?.alcance || null,
    crit: Object.fromEntries(CCMET.map((c) => [c.k, Number(salva?.[c.k]) || null])),
    conf: Math.max(50, Number(salva?.confianca_pct) || 50),
  });

  const kicker = (n, t) => el("p", { class: "micro-kicker", text: `Passo ${n} de 3 · ${t}` });
  const pilulas = (nome, opcoes, atual, onEscolha, rotuloGrupo) => {
    const grupo = el("div", { class: "micro-pilulas", role: "radiogroup", "aria-label": rotuloGrupo });
    for (const o of opcoes) {
      const input = el("input", { type: "radio", name: nome, value: String(o.v), class: "vh" });
      input.checked = String(atual) === String(o.v);
      input.addEventListener("change", () => (tocar("toque"), onEscolha(o.v)));
      grupo.append(el("label", { class: "micro-pilula" }, input, el("span", { text: o.t })));
    }
    return grupo;
  };
  const acoes = (...b) => el("div", { class: "micro-acoes" }, ...b);
  const bt = (texto, onClick, classe = "micro-bt") => el("button", { type: "button", class: classe, text: texto, onClick });
  const focar = () => painel.querySelector(".micro-kicker, h3")?.focus?.();

  function passo(n) {
    painel.scrollTop = 0;
    if (n === 1) {
      const seguir = bt("Continuar", () => (tocar("avancar"), passo(2)));
      seguir.disabled = !resp.alcance;
      painel.replaceChildren(
        kicker(1, "Alcance"),
        el("p", { text: "Até onde esta afirmação vai? Classifique o alcance dela:" }),
        el("blockquote", { class: "micro-frase", text: ex.alcance.frase }),
        pilulas("micro-alc", ALCANCES, resp.alcance, (v) => ((resp.alcance = v), (seguir.disabled = false)), "Alcance da afirmação"),
        acoes(seguir)
      );
    } else if (n === 2) {
      const seguir = bt("Continuar", () => (tocar("avancar"), passo(3)));
      const conferir = () => (seguir.disabled = !CCMET.every((c) => resp.crit[c.k]));
      conferir();
      painel.replaceChildren(
        kicker(2, "Régua CC-MET"),
        el("p", { text: "Avalie este argumento em cada critério, de 1 a 5. Cada critério é separado: um argumento pode ir bem num e mal no outro." }),
        el("blockquote", { class: "micro-frase", text: ex.argumento }),
        ...CCMET.map((c) =>
          el(
            "div",
            { class: "micro-crit" },
            el("p", { class: "micro-crit-t" }, el("strong", { text: c.t }), el("span", { text: c.avalia })),
            pilulas(`micro-${c.k}`, ESCALA_CCMET.map((v) => ({ v, t: String(v) })), resp.crit[c.k], (v) => ((resp.crit[c.k] = v), conferir()), `${c.t}, de 1 a 5`)
          )
        ),
        acoes(bt("Voltar", () => (tocar("voltar"), passo(1)), "micro-bt-2"), seguir)
      );
    } else {
      const saida = el("output", { class: "micro-conf", text: `${resp.conf}%` });
      const range = el("input", { type: "range", min: "50", max: "100", step: "5", value: String(resp.conf), "aria-label": "Confiança de 50% a 100%" });
      range.addEventListener("input", () => ((resp.conf = Number(range.value)), (saida.textContent = `${resp.conf}%`)));
      const erro = el("p", { class: "micro-erro", role: "alert" });
      const enviar = bt("Ver a devolutiva", async () => {
        enviar.disabled = true;
        erro.textContent = "";
        const linha = {
          user_id: uid,
          conteudo_slug: slug,
          semana: semanaIso(),
          confianca_pct: resp.conf,
          acerto_alcance: resp.alcance === ex.alcance.gabarito,
          respostas_json: { alcance: resp.alcance, versao: 1 },
          ...Object.fromEntries(CCMET.map((c) => [c.k, resp.crit[c.k]])),
        };
        const { error } = await client.from("calibracoes").upsert(linha, { onConflict: "user_id,conteudo_slug" });
        enviar.disabled = false;
        if (error) {
          erro.textContent = `Não deu para salvar agora. ${traduzirErro(error)}`;
          tocar("erro");
          return;
        }
        salva = { ...linha, updated_at: new Date().toISOString() };
        marcoMicro(slug);
        pintarEstado();
        tocar("completo");
        resumo();
      });
      painel.replaceChildren(
        kicker(3, "Calibração"),
        el("p", { text: "De 50% (chute) a 100% (certeza absoluta), qual sua confiança de que a sua análise está bem calibrada?" }),
        el("div", { class: "micro-range" }, range, saida),
        el("div", { class: "micro-range-legenda", "aria-hidden": "true" }, el("span", { text: "50% · chute" }), el("span", { text: "100% · certeza" })),
        erro,
        acoes(bt("Voltar", () => (tocar("voltar"), passo(2)), "micro-bt-2"), enviar)
      );
    }
    focar();
  }

  function resumo() {
    painel.scrollTop = 0;
    const r2 = deSalva();
    const alcT = (v) => ALCANCES.find((a) => a.v === v)?.t || "—";
    const acertou = r2.alcance === ex.alcance.gabarito;
    const dir = direcaoCalibracao(salva);
    const leitura = LEITURAS_MICRO[dir?.tipo || "alinhada"];
    painel.replaceChildren(
      el("h3", { class: "micro-h", tabindex: "-1", text: "Sua devolutiva" }),
      el("p", { class: "micro-sub", text: "Cada parte tem o porquê. Não é nota: é para você comparar o seu jeito de ler com uma leitura de referência." }),
      el(
        "section",
        { class: "micro-bloco" },
        el("p", { class: "micro-kicker", text: "Alcance" }),
        el("p", {}, "Você marcou ", el("strong", { text: alcT(r2.alcance) }), ". A leitura de referência é ", el("strong", { text: alcT(ex.alcance.gabarito) }), "."),
        !acertou && r2.alcance ? el("p", { class: "micro-porque", text: ex.alcance.porque[r2.alcance] }) : null,
        el("p", { class: "micro-porque", text: ex.alcance.porque[ex.alcance.gabarito] })
      ),
      el(
        "section",
        { class: "micro-bloco" },
        el("p", { class: "micro-kicker", text: "Régua CC-MET · critério por critério" }),
        el("p", { class: "micro-porque", text: "Repare na diferença entre o que conforta ou funciona na prática e o que sustenta a conclusão." }),
        ...CCMET.map((c) => {
          const v = r2.crit[c.k];
          const ref = ex.ref[c.k];
          return el(
            "div",
            { class: "micro-crit-fb" },
            el("p", { class: "micro-crit-t" }, el("strong", { text: c.t }), el("span", { text: `Você: ${v || "—"} · Referência: ${ref}` })),
            el("span", { class: "micro-mini", "aria-hidden": "true" }, el("i", { style: `width:${((v || 0) / 5) * 100}%` }), el("b", { style: `left:${(ref / 5) * 100}%` })),
            el("p", { text: ex.leituras[c.k] }),
            el("p", { class: "micro-compara", text: comparaCriterio(v, ref) })
          );
        })
      ),
      el(
        "section",
        { class: "micro-bloco" },
        el("p", { class: "micro-kicker", text: `Calibração · confiança marcada: ${r2.conf}%` }),
        el("h4", { text: leitura.t }),
        el("p", { text: leitura.d })
      ),
      el(
        "div",
        { class: "micro-rodape" },
        el("small", { text: `Registrada na semana ${salva?.semana || semanaIso()} · aparece no seu Meu Perfil` }),
        el("button", {
          type: "button",
          class: "micro-link",
          text: "Revisar minhas respostas",
          onClick: () => {
            tocar("voltar");
            resp = deSalva();
            passo(1);
          },
        })
      )
    );
    focar();
  }
}

/* ===================== ANÁLISES ===================== */

function chip(texto, ativo, onClick, { classe = "", selo = "" } = {}) {
  return el("button", { type: "button", class: `bib-pilula ${classe}`.trim(), "aria-pressed": String(ativo), onClick }, el("span", { text: texto }), selo ? el("small", { text: selo }) : null);
}

function pintarConta(aba, n) {
  const b = $(`[data-conta="${aba}"]`);
  if (!b) return;
  b.textContent = String(n);
  b.hidden = !n;
}

// Turmas do seletor: as que a pessoa pode ver e as que já têm análise na lista. Turma nova entra sozinha.
function turmasDoSeletor() {
  const comItens = new Set(analisesCache.map((a) => String(a.turma_id)));
  return (acesso?.turmas || []).filter((t) => t.id != null && (acesso.liberadas.has(String(t.id)) || comItens.has(String(t.id))));
}
function ehMinhaTurma(id, total) {
  const minhas = acesso.minhas.filter((m) => m.status === "aprovada").map((m) => String(m.turma_id));
  return minhas.length ? minhas.includes(String(id)) : total === 1;
}

function renderTurmas() {
  if (!elTurmas) return;
  const turmas = turmasDoSeletor();
  const pilulas = turmas.map((t) =>
    chip(nomeTurma(t.id), filtroTurma === String(t.id), () => setFiltro("turma", String(t.id)), { classe: "bib-turma", selo: ehMinhaTurma(t.id, turmas.length) ? "Sua turma" : "" })
  );
  if (turmas.length > 1) pilulas.push(chip("Todas as turmas", filtroTurma === "todas", () => setFiltro("turma", "todas"), { classe: "bib-turma" }));
  elTurmas.replaceChildren(...pilulas);
  elTurmas.hidden = !pilulas.length;
}

function renderFiltros() {
  if (!elFiltros) return;
  elFiltros.replaceChildren(
    el(
      "div",
      { class: "bib-linha", role: "group", "aria-label": "Filtrar por dinâmica" },
      chip("Todos", filtroCategoria === "todas", () => setFiltro("cat", "todas")),
      ...Object.entries(DINAMICAS).map(([k, d]) => chip(d.t, filtroCategoria === k, () => setFiltro("cat", k), { classe: `bib-ponto ${d.tom}` }))
    )
  );
}

function setFiltro(tipo, valor) {
  if (tipo === "turma") filtroTurma = valor;
  else filtroCategoria = valor;
  // Só troca o estado das pílulas (sem redesenhar): o foco do teclado e a rolagem lateral ficam onde estavam.
  const grupo = tipo === "turma" ? elTurmas : elFiltros;
  const chaves = tipo === "turma" ? [...turmasDoSeletor().map((t) => String(t.id)), "todas"] : ["todas", ...Object.keys(DINAMICAS)];
  grupo?.querySelectorAll(".bib-pilula").forEach((b, i) => {
    b.setAttribute("aria-pressed", String(chaves[i] === valor));
    // Pílula cortada na borda: desliza para aparecer inteira (só a faixa, sem mexer na página).
    if (chaves[i] !== valor) return;
    const faixa = b.parentElement;
    faixa.scrollTo({ left: b.offsetLeft - (faixa.clientWidth - b.offsetWidth) / 2, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
  renderAnalises();
}

// O card inteiro vira um botão: tocar em qualquer parte dele faz o mesmo que a ação principal
// ("Ler análise", "Abrir Guia"…). Vídeo, áudio, links e outros botões continuam com o próprio clique.
function tornarClicavel(card, acao) {
  if (!acao) return;
  card.classList.add("bib-clicavel");
  card.addEventListener("click", (ev) => {
    if (ev.target.closest("a, button, audio, video, iframe, input, select, textarea, .bib-midia, [data-sem-clique]")) return;
    if (window.getSelection && String(window.getSelection()).length) return;
    acao.click();
  });
}

function botaoAbrir(texto, item, tipo, classe) {
  return el("button", { type: "button", class: `bib-bt ${classe}`, onClick: () => abrirItem(item, tipo) }, texto);
}

const dataDe = (a) => {
  const t = new Date(/^\d{4}-\d{2}-\d{2}$/.test(String(a.data || "")) ? `${a.data}T12:00:00` : a.data || a.created_at || 0).getTime();
  return Number.isNaN(t) ? 0 : t;
};

// Recompensa do próximo marco do debate (+1 Semente em cada bloco, +2 no exercício) ou "Concluído".
function textoSemente(slug) {
  const feitos = progressoDe(slug);
  const falta = Object.keys(SEMENTES_DO_CHECKPOINT).find((k) => !feitos[k]);
  if (feitos.exercicio_transferencia_ok || !falta) return { t: "Concluído", feito: true };
  const n = SEMENTES_DO_CHECKPOINT[falta][1];
  return { t: `+${n} ${n === 1 ? "Semente" : "Sementes"}`, feito: false };
}
function pintarSelosDeSemente() {
  document.querySelectorAll("[data-semente-de]").forEach((n) => {
    const { t, feito } = textoSemente(n.dataset.sementeDe);
    n.textContent = t;
    n.classList.toggle("feito", feito);
  });
}

function cardDebate(a, { focal = false, i = 0 } = {}) {
  const d = dinamicaDe(a);
  const comVideo = Boolean(a.youtube_id);
  const classe = focal ? "bib-ouro" : "bib-esmeralda";
  const acao = acoesLeitura(a, focal ? (comVideo ? "Ler análise & vídeo" : "Ler análise") : "Ler análise", classe)[0];
  const midia = midiaDoAcervo(a, acao);
  const slug = extrairHtml(a) || a.storage_path ? slugDoItem(a) : null;
  const card = el(
    "article",
    { class: `bib-card ${d.tom} ${focal ? "bib-focal" : "bib-item"} bib-entra`, style: `--i:${i}` },
    el(
      "div",
      { class: "bib-card-topo" },
      el("p", { class: "bib-tag", text: d.t }),
      el("p", { class: "bib-meta", text: [nomeTurma(a.turma_id), a.data_texto || formatarData(a.data || a.created_at), a.leitura].filter(Boolean).join(" · ") })
    ),
    midia ? el("div", { class: "bib-midia" }, midia) : null,
    el(
      "div",
      { class: "bib-card-txt" },
      a.origem ? el("p", { class: "bib-origem", text: a.origem }) : null,
      el("h3", { text: String(a.titulo || "Sem título") }),
      a.resumo || a.descricao ? el("p", { class: "bib-resumo", text: a.resumo || a.descricao }) : null
    ),
    el("div", { class: "bib-card-pe" }, slug ? el("span", { class: "bib-semente", "data-semente-de": slug }) : null, acao)
  );
  tornarClicavel(card, acao);
  return card;
}

// Debate com pausa antes do exercício (leitor sincronizado): na Biblioteca, em vez do player solto,
// uma capa limpa que abre direto o leitor. Assim o vídeo não entrega o exercício antes da leitura.
function midiaDoAcervo(item, acao) {
  if (!item.youtube_id || !acao) return midiaDe(item);
  const slot = el("div", { class: "acervo-midia-slot" });
  metaDoLeitor(item)
    .then((meta) => {
      if (meta.pausa && meta.youtubeId) slot.replaceChildren(capaLeitor(item, meta, acao));
      else slot.replaceChildren(midiaDe(item) || "");
    })
    .catch(() => slot.replaceChildren(midiaDe(item) || ""));
  return slot;
}

function capaLeitor(item, meta, acao) {
  const n = meta.capitulos?.length || 0;
  const selo = n ? `Vídeo em ${n} ${n === 1 ? "capítulo" : "capítulos"} + análise` : "Vídeo + análise";
  const img = el("img", { src: `https://i.ytimg.com/vi/${meta.youtubeId}/hqdefault.jpg`, alt: "", loading: "lazy", decoding: "async", width: "480", height: "360" });
  img.addEventListener("error", () => img.remove());
  return el(
    "button",
    { type: "button", class: "acervo-capa", "aria-label": `${selo}: abrir ${String(item.titulo || "a análise")} no leitor`, onClick: () => acao.click() },
    img,
    el("span", { class: "acervo-capa-veu", "aria-hidden": "true" }),
    el("span", { class: "acervo-capa-play", "aria-hidden": "true" }),
    el("span", { class: "acervo-capa-selo", text: selo })
  );
}

function cardVazio(texto, tom, ...acoes) {
  return el("div", { class: `bib-card bib-vazio ${tom} bib-entra` }, el("p", { text: texto }), ...acoes);
}

// O debate mais recente da turma (e do filtro) vira o Card Focal; os outros vêm embaixo, do mais novo ao mais antigo.
function renderAnalises() {
  if (!elListaAnalises) return;
  const lista = analisesCache
    .filter((a) => filtroTurma === "todas" || a.turma_id == null || String(a.turma_id) === filtroTurma)
    .filter((a) => filtroCategoria === "todas" || dinamicaDe(a) === DINAMICAS[filtroCategoria])
    .sort((a, b) => dataDe(b) - dataDe(a));
  if (!lista.length) {
    const clube = filtroCategoria === "clube_do_livro";
    const qual = clube ? "do Clube do Livro " : filtroCategoria === "debates_tematicos" ? "do Debate Temático " : "";
    elListaAnalises.replaceChildren(
      cardVazio(
        `A primeira análise ${qual}desta turma aparece aqui assim que o debate encerrar.`,
        clube ? "tom-clube" : "tom-tematico",
        el("button", { type: "button", class: "bib-bt bib-ciano bib-troca", onClick: () => selecionarAba("guias") }, "Abrir Guias & Áudio")
      )
    );
    return;
  }
  elListaAnalises.replaceChildren(...lista.map((a, i) => cardDebate(a, { focal: i === 0, i: Math.min(i, 10) })));
  pintarSelosDeSemente();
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
    categoria: j.categoria || (c.tipo === "guia_leitura_ficcao" ? null : "debates_tematicos"),
    created_at: c.created_at,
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

function acoesLeitura(item, rotulo, classe) {
  const pagina = paginaSegura(item.pagina);
  if (pagina) return [el("a", { class: `bib-bt ${classe}`, href: pagina }, rotulo, setaTxt("→"))];
  if (extrairHtml(item) || item.storage_path || extrairTextoSimples(item)) {
    const b = botaoAbrir(rotulo, item, "principal", classe);
    b.append(setaTxt("→"));
    return [b];
  }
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
  // Guia cadastrado entre as análises não aparece aqui: carregarGuias o leva para a aba dele.
  analisesCache = [...novos, ...antigos.filter((a) => !titulosNovos.has(a.titulo))].filter((a) => a.categoria !== CATEGORIA_GUIA);
  pintarConta("analises", analisesCache.length);
  // Abre na turma da pessoa; quem vê várias turmas sem ser de nenhuma começa em "Todas".
  const turmas = turmasDoSeletor();
  const minha = turmas.find((t) => ehMinhaTurma(t.id, turmas.length));
  filtroTurma = minha ? String(minha.id) : "todas";
  renderTurmas();
  renderFiltros();
  renderAnalises();
  abrirPendente(analisesCache, "analises");
}

/* ===================== GUIAS DE LEITURA E FRICÇÃO ===================== */

const ROTULOS_GUIA = { clube_do_livro: "Clube do Livro", debates_tematicos: "Debate Temático", [CATEGORIA_GUIA]: "Leitura e Fricção" };
// Categoria do jeito que foi cadastrada ("logica", "filosofia"…); sem categoria, o guia é do Clube do Livro.
function categoriaGuia(g) {
  const c = String(g.categoria || "").trim();
  if (!c) return ROTULOS_GUIA.clube_do_livro;
  const t = ROTULOS_GUIA[c] || c.replace(/_/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}
const semAcento = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const tituloGuia = (g) => String(g.livro || g.titulo || "Guia");
const autorGuia = (g) => [g.autor, g.livro && g.titulo && g.titulo !== g.livro ? g.titulo : ""].filter(Boolean).join(" · ");

async function carregarGuias() {
  if (!elListaGuias) return;
  elListaGuias.replaceChildren(vazio("Carregando guias…"));
  const client = getClient();
  let res = await client.from("conteudos_guias").select("*").order("ordem", { ascending: true });
  if (res.error) res = await client.from("conteudos_guias").select("*");
  const doSite = await buscarConteudos();
  const novos = doSite.filter((c) => c.tipo === "guia_leitura_ficcao" || c.categoria === CATEGORIA_GUIA);
  if (res.error && !novos.length) {
    elListaGuias.replaceChildren(vazio(traduzirErro(res.error)));
    return;
  }
  guiasCache = [...novos, ...(res.error ? [] : (res.data || []).filter((g) => g.publicado !== false))];
  filtroGuia = "todas";
  buscaGuia = "";
  pintarConta("guias", guiasCache.length);
  renderFiltrosGuias();
  renderGuias();
  abrirPendente(guiasCache, "guias");
}

function renderFiltrosGuias() {
  if (!elFiltrosGuias) return;
  const cats = [...new Set(guiasCache.map(categoriaGuia))];
  const linha = el("div", { class: "bib-linha", role: "group", "aria-label": "Filtrar guias por categoria" });
  for (const c of ["todas", ...cats])
    linha.append(
      chip(c === "todas" ? "Todos" : c, filtroGuia === c, (ev) => {
        filtroGuia = c;
        for (const b of linha.children) b.setAttribute("aria-pressed", String(b === ev.currentTarget));
        renderGuias();
      })
    );
  const busca = el("input", { type: "search", class: "bib-busca", placeholder: "Buscar guia ou autor", "aria-label": "Buscar guia ou autor", autocomplete: "off" });
  busca.addEventListener("input", () => {
    buscaGuia = busca.value;
    renderGuias();
  });
  elFiltrosGuias.replaceChildren(...(cats.length > 1 ? [linha] : []), ...(guiasCache.length > 3 ? [busca] : []));
}

function renderGuias() {
  if (!guiasCache.length) {
    elListaGuias.replaceChildren(cardVazio("Os guias do Clube do Livro aparecem aqui assim que cada ciclo começar.", "tom-guia"));
    return;
  }
  const alvo = semAcento(buscaGuia.trim());
  const lista = guiasCache
    .filter((g) => filtroGuia === "todas" || categoriaGuia(g) === filtroGuia)
    .filter((g) => !alvo || semAcento(`${tituloGuia(g)} ${autorGuia(g)}`).includes(alvo));
  elListaGuias.replaceChildren(...(lista.length ? lista.map((g, i) => cardGuia(g, Math.min(i, 10))) : [cardVazio("Nenhum guia encontrado.", "tom-guia")]));
}

// Player do audiobook dentro do card: nada é baixado até a pessoa tocar em "Ouvir Audiobook".
function audiobook(g) {
  const url = linkSeguro(g.audio_url);
  if (!url) return g.audio_path ? { bt: botaoAbrir("Ouvir Audiobook", g, "audio", "bib-ciano"), player: null } : null;
  const player = el("audio", { class: "bib-audio", controls: "", preload: "none", src: url, hidden: true, "aria-label": `Audiobook: ${tituloGuia(g)}` });
  const bt = el("button", { type: "button", class: "bib-bt bib-ciano", "aria-expanded": "false" }, "Ouvir Audiobook");
  bt.addEventListener("click", () => {
    player.hidden = false;
    bt.setAttribute("aria-expanded", "true");
    if (player.paused) player.play().catch(() => {});
    else player.pause();
  });
  const pintar = () => (bt.textContent = player.paused ? (player.currentTime ? "Continuar Audiobook" : "Ouvir Audiobook") : "Pausar Audiobook");
  player.addEventListener("play", () => {
    document.querySelectorAll(".bib-audio").forEach((x) => x !== player && x.pause()); // um áudio por vez
    pintar();
  });
  player.addEventListener("pause", pintar);
  return { bt, player };
}

function cardGuia(g, i) {
  const audio = audiobook(g);
  const pdfUrl = linkSeguro(g.pdf_url);
  const link = linkSeguro(g.link_url);
  const externo = (texto, href, classe) => el("a", { class: `bib-bt ${classe}`, href, target: "_blank", rel: "noopener noreferrer" }, texto, setaTxt("→"));
  // "Abrir Guia" abre a leitura no app; sem ela, o PDF; sem PDF, o link cadastrado.
  const acoes = acoesLeitura(g, "Abrir Guia", "bib-indigo");
  if (pdfUrl) acoes.push(externo(acoes.length ? "PDF" : "Abrir Guia", pdfUrl, acoes.length ? "bib-neutro" : "bib-indigo"));
  if (g.pdf_path) acoes.push(botaoAbrir(acoes.length ? "PDF" : "Abrir Guia", g, "pdf", acoes.length ? "bib-neutro" : "bib-indigo"));
  if (link) acoes.push(externo(acoes.length ? "Abrir link" : "Abrir Guia", link, acoes.length ? "bib-neutro" : "bib-indigo"));
  if (audio) acoes.splice(1, 0, audio.bt);
  const video = g.youtube_id ? montarMidia({ youtube_id: g.youtube_id, titulo: g.titulo }) : null;
  const card = el(
    "article",
    { class: "bib-card bib-guia tom-guia bib-entra", style: `--i:${i}` },
    el(
      "div",
      { class: "bib-card-topo" },
      el("p", { class: "bib-tag", text: categoriaGuia(g) }),
      audio ? el("p", { class: "bib-fone" }, el("span", { "aria-hidden": "true", text: "🎧 " }), `Audiobook · ${g.duracao || "~40 min"}`) : null
    ),
    video ? el("div", { class: "bib-midia" }, video) : null,
    el(
      "div",
      { class: "bib-card-txt" },
      el("h3", { text: tituloGuia(g) }),
      autorGuia(g) ? el("p", { class: "bib-autor", text: autorGuia(g) }) : null,
      g.resumo || g.descricao ? el("p", { class: "bib-resumo", text: g.resumo || g.descricao }) : null,
      el("p", { class: "bib-meta", text: [g.leitura || g.duracao || "~40 min de leitura", g.ciclo, g.status].filter(Boolean).join(" · ") })
    ),
    acoes.length ? el("div", { class: "bib-card-pe" }, ...acoes) : null,
    audio?.player
  );
  tornarClicavel(card, acoes[0]);
  return card;
}

/* ===================== APROVAÇÕES (ADMIN) ===================== */

function pintarPendencias(n) {
  pintarConta("admin", n);
  elTabAdmin?.setAttribute("aria-label", n ? `Aprovações, ${n} ${n === 1 ? "pendente" : "pendentes"}` : "Aprovações");
}
// Número do selo da aba antes de o admin abrir o painel.
async function contarPendencias() {
  const { data, error } = await getClient().from("turma_membros").select("id").eq("status", "pendente");
  if (!error) pintarPendencias((data || []).length);
}

let painelAdminMontado = false;
async function carregarAdmin() {
  if (!painelAdminMontado && elAdminGamificacao) {
    painelAdminMontado = true;
    buscarConteudos().then((cs) =>
      montarPainelAdmin(elAdminGamificacao, {
        debates: cs.filter((c) => c.tipo === "analise_debate").map((c) => ({ slug: c.slug, titulo: c.titulo })),
        turmas: acesso?.turmas || [],
        tituloDe: (s) => cs.find((c) => c.slug === s)?.titulo || s,
      })
    );
  }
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
  pintarPendencias(nPend);

  const topo = el(
    "div",
    { class: "admin-topo" },
    el(
      "div",
      { class: "bib-linha", role: "group", "aria-label": "Filtrar solicitações" },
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
      } else {
        somConquista();
        carregarAdmin();
      }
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
      { class: "bib-card admin-card" },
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
// Erro de rede/tabela: não bloqueia nada.
async function faltaAnamnese(st) {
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

// "Fazer depois" na anamnese (ou "Explorar primeiro", no fim do tour) adia só nesta sessão do navegador.
const CHAVE_ADIADA = "cc-membros-anamnese-adiada";
function anamneseAdiada() {
  try {
    return Boolean(sessionStorage.getItem(CHAVE_ADIADA));
  } catch (_) {
    return false;
  }
}

// Mapa geral do tour, por cima da Biblioteca. Quem escolhe "Explorar primeiro" fica aqui e vê o guia da sala.
function tourIntro(falta) {
  if (modoSoTour()) {
    // Admin em "Ver só o tour": fechar volta ao Meu Perfil.
    abrirTour("intro", { aoConcluir: () => setTimeout(() => (location.href = "anamnese.html"), 180), aoSair: sairDoModo });
    return;
  }
  const abriu = abrirMapa({ anamnese: !falta, aoFicar: () => agendarGuia(falta) });
  if (!abriu && falta && !anamneseAdiada()) location.replace("anamnese.html");
}

/* Guia da Biblioteca: uma vez, sozinho; depois, pelo botão "? Como funciona". */
let faltaAgora = false;
function abrirGuia() {
  const antes = abaAtiva;
  const y = scrollY;
  selecionarAba("analises", { atualizarHash: false }); // os alvos ficam na aba Análises
  const voltar = () => {
    if (antes === "analises") return;
    selecionarAba(antes, { atualizarHash: false });
    scrollTo({ top: y });
  };
  abrirTour("biblioteca", { aoSair: voltar, aoRever: () => tourIntro(faltaAgora) });
}
function agendarGuia(falta) {
  faltaAgora = falta;
  const pedido = tourPedido() === "biblioteca";
  if (modoSoTour() || (!pedido && tourVisto("biblioteca"))) return;
  agendarTour(abrirGuia, { atraso: 700, vale: () => Boolean(elHub && !elHub.hidden) && (pedido || (abaAtiva !== "admin" && !tourVisto("biblioteca"))) });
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
  elBarra.replaceChildren(); // logado: a conta e o "Sair" ficam na barra do app (navegacao.js)
}

function selecionarAba(nome, { atualizarHash = true } = {}) {
  const ehAdmin = getState().role === "admin";
  const alvo = nome === "admin" && ehAdmin ? "admin" : nome === "guias" ? "guias" : "analises";
  abaAtiva = alvo;
  document.querySelectorAll("[data-aba]").forEach((tab) => {
    const ativa = tab.dataset.aba === alvo;
    tab.setAttribute("aria-selected", String(ativa));
    tab.tabIndex = ativa ? 0 : -1;
  });
  document.querySelectorAll("[data-painel]").forEach((sec) => (sec.hidden = sec.dataset.painel !== alvo));
  if (atualizarHash && location.hash !== `#${alvo}`) history.replaceState(null, "", `#${alvo}`);
  if (alvo === "admin") carregarAdmin();
}

// Atalho vindo do Meu Perfil (Caderno de Fricção): conteudos.html#ler=<slug> abre o conteúdo direto.
let lerPendente = null;
let irParaPautas = false; // conteudos.html#pautas (atalho do Meu Perfil): rola até a votação
function abrirPendente(lista, aba) {
  if (!lerPendente) return;
  const item = lista.find((i) => slugDoItem(i) === lerPendente);
  if (!item) return;
  lerPendente = null;
  selecionarAba(aba);
  abrirItem(item);
}

function lerHash() {
  const h = (location.hash || "").toLowerCase();
  if (h.startsWith("#ler=")) {
    const s = decodeURIComponent(h.slice(5));
    if (RX_SLUG.test(s)) lerPendente = s;
    return;
  }
  irParaPautas = h === "#pautas";
  if (h === "#guias" || h === "#leitura") abaAtiva = "guias";
  else if (h === "#pautas") abaAtiva = "analises";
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
  const seloAdmin = $("[data-selo-admin]");
  if (seloAdmin) seloAdmin.hidden = st.role !== "admin";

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
    mostrar({ estado: renderEstadoNaoAutorizado(acesso, st, () => atualizarTudo(getState(), { forcar: true })) });
    return;
  }

  const pedido = tourPedido();
  const emOutraSala = { agora: "agora.html?tour=agora", perfil: "meu-perfil.html?tour=perfil#lente", regua: "meu-perfil.html?tour=regua#regua", cofre: "meu-perfil.html?tour=cofre#cofre" }[pedido];
  if (emOutraSala) {
    location.replace(emOutraSala);
    return;
  }
  // Primeiro acesso de um membro liberado: o tour apresenta o app e termina na Anamnese (Ciclo 1).
  // Com o tour já visto, vai direto para a Anamnese antes da Área de Membros.
  const pedeIntro = pedido === "intro";
  const falta = await faltaAnamnese(st);
  const mostrarTour = pedeIntro || (falta && !tourVisto("intro"));
  if (falta && !mostrarTour && !anamneseAdiada()) {
    location.replace("anamnese.html");
    return;
  }

  mostrar({ hub: true });
  selecionarAba(abaAtiva, { atualizarHash: false });
  carregarAnalises();
  carregarGuias();
  carregarGamificacao();
  if (st.role === "admin") contarPendencias();
  if (mostrarTour) agendarTour(() => tourIntro(falta));
  else agendarGuia(falta);
}

/* ===================== PR C: Destaques da Mesa, votação e sincronia da jornada ===================== */
function pintarSementes(n) {
  if (elSementes) elSementes.textContent = `${n} ${n === 1 ? "Semente" : "Sementes"}`;
}
// Saldo real do membro. Sem a camada de Sementes no banco, a pílula fica só com o atalho para o Perfil.
async function carregarSementes() {
  const uid = getState().user?.id;
  if (!uid || !(await gamificacaoDisponivel())) return;
  const { data, error } = await getClient().from("sementes_ledger").select("delta").eq("user_id", uid);
  if (!error) pintarSementes((data || []).reduce((s, x) => s + (Number(x.delta) || 0), 0));
}

async function carregarGamificacao() {
  carregarSementes();
  // Leva para o banco o progresso local da PR A (uma vez por aba). Falha em silêncio sem a migration.
  sincronizarJornada().then(pintarSelosDeSemente); // os marcos de outro aparelho chegam aqui
  const cs = await buscarConteudos();
  const tituloDe = (s) => cs.find((c) => c.slug === s)?.titulo || s;
  await Promise.all([montarDestaquesMesa(elDestaques, { tituloDe }), montarPautas(elPautas, { turmaDe: (id) => (acesso?.liberadas?.size > 1 ? nomeTurma(id) : "") })]);
  if (irParaPautas && elPautas && !elPautas.hidden) {
    irParaPautas = false;
    elPautas.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

/* ===================== INICIALIZAÇÃO ===================== */

document.querySelectorAll("[data-aba]").forEach((tab) => tab.addEventListener("click", () => selecionarAba(tab.dataset.aba)));
$(".bib-abas")?.addEventListener("keydown", (e) => {
  const abas = [...document.querySelectorAll("[data-aba]")].filter((t) => !t.hidden);
  const i = abas.indexOf(e.target);
  const n = { ArrowRight: (i + 1) % abas.length, ArrowLeft: (i - 1 + abas.length) % abas.length, Home: 0, End: abas.length - 1 }[e.key];
  if (i < 0 || n === undefined) return;
  e.preventDefault();
  selecionarAba(abas[n].dataset.aba);
  abas[n].focus();
});
// Micro-sons (js/ui-sons.js, sempre com o botão Som): troca de sala, aba, turma e filtro = tick; ler, abrir, ouvir e play = ação.
document.addEventListener("click", (e) => {
  if (!document.documentElement.classList.contains("bib-app")) return;
  if (e.target.closest(".app-tabs a,.bib-aba,.bib-pilula,.bib-troca,.conta-mais,.conta-avatar,.bib-sementes")) somAba();
  else if (e.target.closest(".bib-bt,.bib-midia .mm-capa")) somAcao();
});
addEventListener("cc-jornada-mudou", carregarSementes);
addEventListener("cc-sementes-saldo", (e) => pintarSementes(Number(e.detail) || 0));
const elIcoSemente = $("[data-bib-semente-ico]");
if (elIcoSemente) elIcoSemente.innerHTML = icone3d("semente");
document.querySelectorAll("[data-abrir-auth]").forEach((b) => b.addEventListener("click", () => openAuthModal(b.dataset.abrirAuth || "entrar")));
addEventListener("hashchange", () => {
  lerHash();
  if (elHub && !elHub.hidden) selecionarAba(abaAtiva, { atualizarHash: false });
  if (irParaPautas && elPautas && !elPautas.hidden) {
    irParaPautas = false;
    elPautas.scrollIntoView({ behavior: "smooth", block: "start" });
  }
});

ligarComo($('[data-como="biblioteca"]'), abrirGuia);
lerHash();
onAuthChange((st) => {
  atualizarTudo(st);
});
initAuth().then(() => {
  // Erro no retorno do Google (cancelado, provedor desligado etc.): reabre a caixa com a explicação.
  const { authError, user } = getState();
  if (authError && !user) openAuthModal("entrar", { erro: authError });
});

