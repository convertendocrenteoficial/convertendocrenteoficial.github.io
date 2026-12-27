// Página Conteúdos: vitrine pública (deslogado) + Biblioteca do app (logado): Análises por turma, Guias & Áudio e Comunidade (só admin, js/comunidade-admin.js).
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
import { contarPedidos, montarComunidade } from "./comunidade-admin.js";
import { montarMidia } from "./molde-midia.js";
import { CCMET, ALCANCES, ESCALA_CCMET, LEITURAS_MICRO, microDe, semanaIso, comparaCriterio, direcaoCalibracao } from "./perfil-dados.js";
import { tocar } from "./sons.js";
import { somAba, somAcao } from "./ui-sons.js";
import { icone3d } from "./icones-3d.js";
import { montarMural } from "./mural.js";
import { abrirFabrica, montarDesafios } from "./desafios.js";
import { SCRIPT_CHECKPOINTS, CHAVES_CHECKPOINT, metaDoLeitor, montarSync, progressoDe } from "./leitor-percurso.js";
import { registrarEvento, marcoDeDebate, marcoMicro, sincronizarJornada, gamificacaoDisponivel, SEMENTES_DO_CHECKPOINT } from "./telemetria.js";
import { montarDestaquesMesa, montarPautas, montarPainelAdmin } from "./gamificacao.js";
import { abrirMapa, abrirTour, agendarTour, ligarComo, tourPedido, tourVisto } from "./tour-onboarding.js";
import { conferirGuia } from "./guia-esquema.js";
import { ehGuia, registroConta } from "./guia-regras.js";
import { lidasDe, montarGuia } from "./guia-leitor.js";
import { abrirGuiaAdmin, guiaModelo } from "./guia-admin.js";
import { modoSoTour, sairDoModo } from "./modo-membro-novo.js";
import { abrirCamada, camadasAbertas } from "./camadas.js";
import { conviteDe, esquecerOrigem, fecharConvite, guardarConvite, guardarPosicao, guardarSubAba, irParaOrigem, origemPara, posicaoDe, rotuloVoltar, subAbaUsada } from "./memoria-leitura.js";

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
const elConvite = $("[data-convite]");

let abaAtiva = "desafios";
let abaPadrao = true; // a pessoa ainda não escolheu a sub-aba (nem pelo endereço, nem nesta sessão)
let acesso = null; // { turmas, minhas, liberadas:Set<id>, autorizado, semTabela }
let analisesCache = [];
let guiasCache = [];
let filtroTurma = "todas";
let filtroCategoria = "todas";
let filtroGuia = "todas";
let buscaGuia = "";
const progressoGuias = new Map(); // slug -> protocolo_passos do guia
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
    el("button", { type: "button", class: "leitor-fechar leitor-voltar", "data-leitor-voltar": "", onClick: () => (somAba(), voltarDoLeitor()) }, setaTxt("←"), el("span", { text: rotuloVoltar(null) })),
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
    sairDaCamada();
    esquecerOrigem();
    limparLeitor();
    pintarConvite();
    pintarSelosDeSemente();
    if (guiasCache.some((g) => g.catalogo)) renderGuias(); // a barra de leitura do cartão
  });
  document.body.appendChild(dialog);
  leitorEl = dialog;
  aplicarTemaLeitor(temaLeitor(), { avisarFrame: false });
  return dialog;
}

/* ---------- abrir e voltar: o leitor é um passo no histórico e sabe de que sala a pessoa veio ---------- */
let origem = null;
let sairDaCamada = () => {};
function mostrarLeitor(dialog, slug) {
  if (dialog.open) return;
  origem = lerDoEndereco === slug ? origemPara(slug) : esquecerOrigem();
  lerDoEndereco = null;
  dialog.querySelector("[data-leitor-voltar] span:last-child").textContent = rotuloVoltar(origem);
  dialog.showModal();
  sairDaCamada = abrirCamada(fecharLeitor); // o gesto de voltar do iPhone fecha o leitor, sem sair da página
}
function voltarDoLeitor() {
  if (!origem) return fecharLeitor();
  guiaCtl?.guardarPonto();
  // Vindo direto da sala, volta pelo histórico: ela reaparece como estava. Senão, abre o endereço dela no mesmo ponto.
  const direto = origem.nova && guiaCtl && document.referrer.startsWith(location.origin + origem.url.split(/[?#]/)[0]);
  irParaOrigem(origem, direto ? camadasAbertas() + 1 : 0);
}

function limparLeitor() {
  const guia = guiaCtl;
  guiaCtl = null;
  guiaSlug = null;
  guia?.destruir();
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
  guiaCtl?.guardarPonto();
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
    guiaCtl?.modo(papel);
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
const RX_SECAO = /^[A-Za-z][A-Za-z0-9_-]{0,60}$/;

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
// Links do índice ("#secao"): num documento srcdoc eles apontam para o endereço da página do site,
// e o clique carregaria a Biblioteca (deslogada) dentro do leitor. Aqui só rola até a seção.
addEventListener("click",function(e){
 if(e.defaultPrevented||e.button)return;var a=e.target&&e.target.closest?e.target.closest("a[href]"):null;if(!a)return;
 var h=a.getAttribute("href")||"";if(h.charAt(0)!=="#")return;e.preventDefault();
 var id=h.slice(1);try{id=decodeURIComponent(id)}catch(x){}
 if(!id){scrollTo(0,0);return}
 // Troca de seção sem criar um passo no histórico: voltar fecha o leitor, não percorre as seções.
 try{location.replace(location.href.split("#")[0]+"#"+id)}catch(x){}if(location.hash.slice(1)!==id)try{location.hash=id}catch(x){}
 var s=document.getElementById(id);if(s)s.scrollIntoView({block:"start"});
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
  else if (ehGuia(slug) ? registroConta(texto) : texto.trim()) registrarEvento("caderno_salvo", slug);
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
    const { y, secao } = posicaoDe(p.slug);
    if (ponte === p) responder({ tipo: "carregar", caixas, ponto: y > 0 ? { y, secao } : null });
  } else if (d.tipo === "salvar") {
    const { caixa, lente, texto } = d;
    if (!p.slug || typeof caixa !== "string" || !RX_CAIXA.test(caixa) || typeof texto !== "string" || texto.length > 20000) return;
    if (lente != null && (typeof lente !== "string" || lente.length > 160)) return;
    const ok = await salvarCaderno(p.slug, caixa, lente, texto);
    if (ponte === p) responder({ tipo: "salvo", caixa, ok });
  } else if (d.tipo === "rolagem") {
    if (!p.slug || !Number.isFinite(d.y) || d.y < 0) return;
    guardarPosicao(p.slug, { y: Math.round(d.y), secao: typeof d.secao === "string" && RX_SECAO.test(d.secao) ? d.secao : "" });
  } else if (d.tipo === "checkpoint") {
    // Ponte padrão de checkpoints: só chaves conhecidas; o debate é sempre o do leitor aberto (p.slug).
    if (!p.slug || !CHAVES_CHECKPOINT.includes(d.chave)) return;
    noSync((c) => c.checkpoint(d.chave));
    if (d.chave === "exercicio_transferencia_ok") fecharConvite(p.slug); // debate concluído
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
    if (!leitorEl?.open || (ponte?.slug || guiaSlug) !== slug) return;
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
  syncCtl = montarSync(caixa, { slug, meta, enviarAoDoc: (o) => p.frame.contentWindow?.postMessage({ cc: "site", ...o }, "*"), segundo: posicaoDe(slug).video, aoAndar: (video) => guardarPosicao(slug, { video }) });
  for (const m of pendentesSync.splice(0)) if (syncCtl) m(syncCtl);
}
// Mensagens do documento que chegam antes da faixa existir (o mapa sai no DOMContentLoaded).
const pendentesSync = [];
function noSync(fn) {
  if (syncCtl) fn(syncCtl);
  else if (pendentesSync.length < 20) pendentesSync.push(fn);
}

/* ---------- Guia do motor (js/guia-leitor.js): o JSON só é baixado ao abrir ---------- */
let guiaCtl = null;
let guiaSlug = null; // slug do guia aberto agora
async function abrirDoMotor(item, { guia = null, ensaio = false, alvo = null, ouvir = false } = {}) {
  const dialog = ensureLeitor();
  limparLeitor();
  const parte = (nome) => dialog.querySelector(`[data-${nome}]`);
  const corpo = parte("leitor-corpo");
  const slug = item.slug;
  guiaSlug = slug;
  const pedido = {}; // abrir de novo o mesmo guia descarta o pedido anterior
  abrirDoMotor.pedido = pedido;
  const vale = () => dialog.open && guiaSlug === slug && abrirDoMotor.pedido === pedido;
  dialog.querySelector("#leitor-titulo").textContent = item.titulo;
  corpo.replaceChildren(el("p", { class: "leitor-msg", text: "Carregando o guia…" }));
  mostrarLeitor(dialog, slug);
  try {
    if (!guia) {
      const { data, error } = await getClient().from("conteudos").select("guia:conteudo_json->guia").eq("slug", slug).maybeSingle();
      if (error) throw error;
      if (!vale()) return;
      if (!data) return corpo.replaceChildren(indisponivel(slug));
      guia = data.guia;
      if (!guia || conferirGuia(guia).length) throw new Error("Este guia ainda não tem conteúdo completo.");
    }
    if (!vale()) return;
    const ctl = await montarGuia({
      corpo,
      sync: parte("sync"),
      micro: parte("micro"),
      guia,
      ensaio,
      alvo,
      ouvir,
      papel: temaLeitor() === "papel",
      lerCaixas: () => lerCaderno(slug),
      salvarCaixa: (caixa, lente, texto) => salvarCaderno(slug, caixa, lente, texto),
      enderecoDe: async (f) => linkSeguro(f.audioUrl) || urlAssinada(resolverStorage(f.audioPath), 6 * 3600),
      aoProgresso: (passos) => !ensaio && progressoGuias.set(slug, passos),
      aoAbrirMicro: () => muralCtl?.fechar(),
      vale,
    });
    if (!ctl) return;
    guiaCtl = ctl;
    guiaCtl.modo(temaLeitor() === "papel"); // se o tema mudou enquanto carregava
    if (ensaio) return;
    microCtl = ctl.micro;
    vigiarLeitura(slug);
    montarMuralDo(item, { livro: true, aoPublicar: ctl.aoPraticar });
    if (guia.mural.perguntas.length) muralCtl?.questoes(guia.mural.perguntas, "Perguntas para o debate");
  } catch (err) {
    if (vale()) corpo.replaceChildren(el("p", { class: "leitor-msg", text: err?.message?.startsWith("Este guia") ? err.message : traduzirErro(err) }));
  }
}
const previaDoGuia = (guia) => abrirDoMotor({ slug: guia.slug, titulo: guia.titulo }, { guia, ensaio: true });

// tipo: "principal" (HTML/texto/arquivo do item), "pdf" ou "audio"
async function abrirItem(item, tipo = "principal", opcoes = {}) {
  if (item.catalogo) return abrirDoMotor(item, opcoes);
  const dialog = ensureLeitor();
  const corpo = dialog.querySelector("[data-leitor-corpo]");
  const titulo = String(item.titulo || item.livro || "Conteúdo").trim();
  dialog.querySelector("#leitor-titulo").textContent = titulo;
  corpo.replaceChildren(el("p", { class: "leitor-msg", text: "Carregando conteúdo…" }));
  mostrarLeitor(dialog, slugDoItem(item));
  const slug = slugDoItem(item);
  if (tipo === "principal" && slug && !progressoDe(slug).exercicio_transferencia_ok) guardarConvite({ slug, titulo, modo: "ler", onde: guiasCache.includes(item) ? "Guia" : "Análise" });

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

function montarMuralDo(item, extra = {}) {
  const caixa = leitorEl?.querySelector("[data-mural]");
  const slug = slugDoItem(item);
  // Conteúdo de uma turma só fica nela. Conteúdo de todas as turmas: quem participa de mais de uma escolhe no Mural.
  const turmas = (item.turma_id != null ? [item.turma_id] : [...(acesso?.liberadas || [])]).map((id) => ({ id: String(id), nome: nomeTurma(id) }));
  if (!caixa || !slug || !turmas.length) return;
  const pedida = muralPendente?.slug === slug ? turmas.find((t) => t.id === muralPendente.turma) : null;
  muralCtl = montarMural(caixa, { slug, turmaId: pedida?.id, turmas, aoAbrir: () => microCtl?.fechar(), ...extra });
  if (pedida) {
    muralPendente = null;
    muralCtl?.abrir();
  }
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
    const { data, error } = await getClient().from("conteudos").select("*").eq("publicado", true).neq("tipo", "guia_leitura_ficcao").order("ordem", { ascending: true });
    if (error) {
      if (!ehTabelaAusente(error)) console.warn("[membros] conteudos:", error.message);
      return [];
    }
    return (data || []).map(normalizarConteudo);
  })();
  return conteudosPromise;
}

// Guias: a lista baixa só os dados do cartão (conteudo_json.catalogo); o guia inteiro vem ao abrir.
// Guia antigo, sem catálogo, continua vindo completo. Rascunho só chega para a administração (RLS).
async function buscarGuias() {
  const client = getClient();
  const colunas = "id,slug,titulo,tipo,turma,youtube_id,audio_url,pdf_url,publicado,ordem,created_at,catalogo:conteudo_json->catalogo";
  const { data, error } = await client.from("conteudos").select(colunas).eq("tipo", "guia_leitura_ficcao").order("ordem", { ascending: true }).order("created_at", { ascending: false });
  if (error) {
    if (!ehTabelaAusente(error)) console.warn("[membros] guias:", error.message);
    return [];
  }
  const semCatalogo = data.filter((c) => !c.catalogo && c.publicado).map((c) => c.id);
  const antigos = semCatalogo.length ? await client.from("conteudos").select("*").in("id", semCatalogo) : { data: [] };
  const completo = new Map((antigos.data || []).map((c) => [c.id, c]));
  return data
    .map((c) => (c.catalogo ? { ...normalizarConteudo(c), catalogo: c.catalogo } : completo.has(c.id) ? normalizarConteudo(completo.get(c.id)) : null))
    .filter(Boolean);
}
async function lerProgressoGuias() {
  const uid = getState().user?.id;
  const { data } = await getClient().from("progresso_conteudos").select("conteudo_slug,protocolo_passos").eq("user_id", uid);
  for (const l of data || []) if (ehGuia(l.conteudo_slug)) progressoGuias.set(l.conteudo_slug, l.protocolo_passos);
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
  if (abaPadrao && !analisesCache.length && abaAtiva !== "guias") selecionarAba("guias", { atualizarHash: false }); // turma ainda sem Análises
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
const tituloGuia = (g) => String((!g.catalogo && g.livro) || g.titulo || "Guia");
const obraTxt = (o) => [o.titulo, o.autor].filter(Boolean).join(", ");
const autorGuia = (g) => g.catalogo ? [g.catalogo.obraPrincipal, ...g.catalogo.obrasComparadas].map(obraTxt).join(" · ") : [g.autor, g.livro && g.titulo && g.titulo !== g.livro ? g.titulo : ""].filter(Boolean).join(" · ");

async function carregarGuias() {
  if (!elListaGuias) return;
  elListaGuias.replaceChildren(vazio("Carregando guias…"));
  const client = getClient();
  let res = await client.from("conteudos_guias").select("*").order("ordem", { ascending: true });
  if (res.error) res = await client.from("conteudos_guias").select("*");
  const [doSite, doMotor] = await Promise.all([buscarConteudos(), buscarGuias(), lerProgressoGuias()]);
  const novos = [...doMotor, ...doSite.filter((c) => c.categoria === CATEGORIA_GUIA)];
  if (res.error && !novos.length) {
    elListaGuias.replaceChildren(vazio(traduzirErro(res.error)));
    return;
  }
  guiasCache = [...novos, ...(res.error ? [] : (res.data || []).filter((g) => g.publicado !== false))];
  filtroGuia = "todas";
  buscaGuia = "";
  pintarConta("guias", guiasCache.filter((g) => g.publicado !== false).length);
  pintarAdminGuias();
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

// Só admin: cadastrar um guia pelo JSON e ver o exemplo como o membro vê.
const abrirAdminGuias = () => abrirGuiaAdmin({ guias: guiasCache.filter((g) => g.catalogo), previa: previaDoGuia, aoMudar: carregarGuias });
async function abrirExemploDeGuia() {
  try {
    previaDoGuia(await guiaModelo());
  } catch (err) {
    console.warn("[guia]", err);
  }
}
function pintarAdminGuias() {
  const caixa = $("[data-admin-guias]");
  if (!caixa) return;
  const admin = getState().role === "admin";
  caixa.hidden = !admin;
  caixa.replaceChildren(
    ...(admin
      ? [
          el("button", { type: "button", class: "bib-bt bib-indigo", onClick: abrirAdminGuias }, "Adicionar ou editar guia"),
          el("button", { type: "button", class: "bib-bt", onClick: abrirExemploDeGuia }, "Ver exemplo"),
        ]
      : [])
  );
}

const minutosTxt = ([a, b]) => `${a}–${b} min`;
function cardGuiaDoMotor(g, i) {
  const c = g.catalogo;
  const { faixasProntas: prontas, faixasTotal: faixas, duracaoSeg } = c.audio;
  const passos = progressoGuias.get(g.slug);
  const lidas = lidasDe(passos);
  const pct = Math.round((lidas / 8) * 100);
  const bt = botaoAbrir(lidas === 8 ? "Reler o guia" : lidas ? "Continuar o guia" : "Abrir Guia", g, "principal", "bib-indigo");
  bt.append(setaTxt("→"));
  const audio = prontas ? ["Audiobook", duracaoSeg ? `${Math.max(1, Math.round(duracaoSeg / 60))} min` : "", prontas < faixas ? `${prontas} de ${faixas} faixas` : ""].filter(Boolean).join(" · ") : "Áudio em produção";
  const card = el(
    "article",
    { class: "bib-card bib-guia tom-guia bib-entra", style: `--i:${i}` },
    el(
      "div",
      { class: "bib-card-topo" },
      el("p", { class: "bib-tag", text: g.publicado ? "Leitura e Fricção" : "Rascunho" }),
      passos?.concluido_em ? el("p", { class: "bib-concluido", text: "✓ Guia concluído" }) : null,
      faixas ? el("p", { class: `bib-fone${prontas ? "" : " bib-fone-breve"}` }, el("span", { "aria-hidden": "true", text: "🎧 " }), audio) : null
    ),
    el(
      "div",
      { class: "bib-card-txt" },
      el("h3", { text: g.titulo }),
      el("p", { class: "bib-autor", text: obraTxt(c.obraPrincipal) }),
      c.obrasComparadas.length ? el("p", { class: "bib-meta", text: `Em comparação com ${c.obrasComparadas.map(obraTxt).join(" · ")}` }) : null,
      el("p", { class: "bib-resumo", text: c.resumoCartao }),
      el("p", { class: "bib-meta", text: [`Essencial ${minutosTxt(c.tempo.essencial)}`, `Completo ${minutosTxt(c.tempo.completo)}`, c.ciclo].filter(Boolean).join(" · ") })
    ),
    el(
      "div",
      { class: "bib-lido", role: "progressbar", "aria-label": "Progresso da leitura", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(pct) },
      el("span", { class: "bib-lido-barra" }, el("i", { style: `width:${pct}%` })),
      el("small", { text: `${lidas} de 8` })
    ),
    el("div", { class: "bib-card-pe" }, bt)
  );
  tornarClicavel(card, bt);
  return card;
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
  if (g.catalogo) return cardGuiaDoMotor(g, i);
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

/* ===================== COMUNIDADE (ADMIN) ===================== */

function pintarPendencias(n) {
  pintarConta("admin", n);
  elTabAdmin?.setAttribute("aria-label", n ? `Comunidade, ${n} ${n === 1 ? "pedido pendente" : "pedidos pendentes"}` : "Comunidade");
}

let comunidade = null;
let painelAdminMontado = false;
function carregarAdmin() {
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
  comunidade ||= montarComunidade(elListaAdmin, { aoContar: pintarPendencias });
  comunidade.carregar();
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

/* ===================== CONTINUAR DE ONDE PAREI =====================
   Um convite discreto, neste aparelho e desta conta (js/memoria-leitura.js). Não vence, não conta nada e nunca abre
   o leitor sozinho: some quando a obra é concluída ou no ×. */
let listasProntas = false;
const acharItem = (slug) => [...analisesCache, ...guiasCache].find((i) => slugDoItem(i) === slug) || null;

// Sem o item na lista: só o banco confirma que ele saiu do ar. Sem conexão, o convite fica guardado para depois.
async function saiuDoAr(slug) {
  const { data, error } = await getClient().from("conteudos").select("slug").eq("slug", slug).maybeSingle();
  return !error && !data && !slug.startsWith("a-");
}
async function pintarConvite() {
  if (!elConvite || !listasProntas) return;
  const c = conviteDe();
  const item = c && acharItem(c.slug);
  if (c && !item && (await saiuDoAr(c.slug))) return elConvite.replaceChildren(indisponivel(c.slug));
  if (!item) return elConvite.replaceChildren();
  const ouvir = c.modo === "ouvir";
  elConvite.replaceChildren(
    el(
      "div",
      { class: "bib-convite" },
      el("button", { type: "button", class: "bib-convite-bt", onClick: () => (somAcao(), abrirItem(item, "principal", { ouvir })) }, el("span", { text: ouvir ? "Continuar ouvindo" : "Continuar de onde parei" }), el("strong", { text: ` · ${c.titulo} (${c.onde})` })),
      el("button", { type: "button", class: "bib-convite-x", "aria-label": "Dispensar este convite", text: "×", onClick: () => (somAba(), fecharConvite(), elConvite.replaceChildren()) })
    )
  );
}
function indisponivel(slug) {
  fecharConvite(slug);
  const caixa = el(
    "div",
    { class: "bib-indisponivel", role: "status" },
    el("p", { text: "Este conteúdo não está mais disponível no momento." }),
    el("button", { type: "button", class: "bib-bt bib-neutro", text: "Ir para a Biblioteca", onClick: () => (caixa.closest("dialog") ? fecharLeitor() : caixa.remove()) })
  );
  return caixa;
}
async function avisarIndisponivel(slug) {
  if (!(await saiuDoAr(slug)) || lerPendente !== slug) return pintarConvite();
  lerPendente = lerDoEndereco = null;
  esquecerOrigem();
  selecionarAba("guias");
  elConvite?.replaceChildren(indisponivel(slug));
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
  const alvo = nome === "admin" && ehAdmin ? "admin" : nome === "guias" ? "guias" : nome === "desafios" ? "desafios" : "analises";
  abaAtiva = alvo;
  document.querySelectorAll("[data-aba]").forEach((tab) => {
    const ativa = tab.dataset.aba === alvo;
    tab.setAttribute("aria-selected", String(ativa));
    tab.tabIndex = ativa ? 0 : -1;
  });
  document.querySelectorAll("[data-painel]").forEach((sec) => (sec.hidden = sec.dataset.painel !== alvo));
  if (atualizarHash) {
    abaPadrao = false;
    if (alvo !== "admin") guardarSubAba(alvo); // a barra do app volta para cá (navegacao.js)
    if (location.hash !== `#${alvo}`) history.replaceState(history.state, "", `#${alvo}`);
  }
  if (alvo === "admin") carregarAdmin();
  if (alvo === "desafios" && elHub && !elHub.hidden) montarDesafios($("[data-desafios]"));
}

// Atalho de outra sala: conteudos.html#ler=<slug> abre o conteúdo direto; &em=<caixa do Caderno> mostra aquele campo.
let lerPendente = null;
let lerDoEndereco = null; // o conteúdo veio do endereço: só aí a sala de origem vale
let alvoPendente = null;
let muralPendente = null; // {slug, turma}: a Ágora pede para abrir o Mural do guia naquela turma
let irParaPautas = false; // conteudos.html#pautas (atalho do Meu Perfil): rola até a votação
function abrirPendente(lista, aba) {
  if (!lerPendente) return;
  const item = lista.find((i) => slugDoItem(i) === lerPendente);
  if (!item) return;
  lerPendente = null;
  selecionarAba(aba);
  abrirItem(item, "principal", { alvo: alvoPendente });
}

function lerHash() {
  const h = (location.hash || "").toLowerCase();
  if (h.startsWith("#ler=")) {
    const [ler, ...resto] = h.slice(5).split("&");
    const { mural: turma, em } = Object.fromEntries(new URLSearchParams(resto.join("&")));
    const s = decodeURIComponent(ler);
    if (!RX_SLUG.test(s)) return;
    lerPendente = lerDoEndereco = s;
    alvoPendente = RX_CAIXA.test(em || "") ? em : null;
    muralPendente = /^\d+$/.test(turma || "") ? { slug: s, turma } : null;
    return;
  }
  irParaPautas = h === "#pautas";
  const ultima = !h || h === "#biblioteca" ? subAbaUsada() : null;
  abaPadrao = !ultima && (!h || h === "#biblioteca");
  if (ultima) abaAtiva = ultima;
  else if (h === "#biblioteca") abaAtiva = "analises";
  else if (h === "#guias" || h === "#leitura") abaAtiva = "guias";
  else if (h === "#pautas") abaAtiva = "analises";
  else if (h === "#admin") abaAtiva = "admin";
  else if (h === "#analises" || h === "#debates") abaAtiva = "analises";
  else if (h === "#desafios") abaAtiva = "desafios";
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
  if (!abaPadrao && abaAtiva !== "admin") guardarSubAba(abaAtiva);
  const carregouGuias = carregarGuias();
  Promise.all([carregarAnalises(), carregouGuias]).then(() => {
    listasProntas = true;
    if (lerPendente) avisarIndisponivel(lerPendente);
    else pintarConvite();
  });
  carregarGamificacao();
  // Só admin: conteudos.html?fabrica=1 (atalho do menu) abre a Fábrica de Conteúdo.
  // O endereço volta ao normal em seguida, para o atalho funcionar de novo e recarregar não reabrir.
  if (st.role === "admin" && new URLSearchParams(location.search).get("fabrica") === "1") {
    history.replaceState(null, "", `${location.pathname}#desafios`);
    abrirFabrica();
  }
  // Só admin: conteudos.html?guia=exemplo ou ?guia=novo (botões do Meu Perfil).
  const pedeGuia = st.role === "admin" && new URLSearchParams(location.search).get("guia");
  if (pedeGuia) {
    history.replaceState(null, "", `${location.pathname}#guias`);
    selecionarAba("guias");
    if (pedeGuia === "novo") carregouGuias.then(abrirAdminGuias);
    else abrirExemploDeGuia();
  }
  if (st.role === "admin") contarPedidos().then((n) => n !== null && pintarPendencias(n));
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
  const cs = (await Promise.all([buscarConteudos(), buscarGuias()])).flat();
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
  if (lerPendente && listasProntas) {
    abrirPendente(analisesCache, "analises");
    abrirPendente(guiasCache, "guias");
    return;
  }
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

