// Leitor sincronizado dos Debates Temáticos (vídeo do YouTube + HTML da análise) e Percurso do Debate.
// Molde reutilizável: vale para qualquer debate cujo HTML siga o template do Debate 03
// (contrato completo em docs/ponte-checkpoints.md).
//
// Como funciona:
// 1. O HTML da análise vem do banco e roda isolado num iframe sandbox (sem allow-same-origin).
//    O site injeta no srcdoc o SCRIPT_CHECKPOINTS abaixo, que só OBSERVA o documento e avisa o site
//    por postMessage {cc:"leitor", tipo:"checkpoint"|"checkpoint_mapa"|"questoes_abertas"|"tese_pronta"}.
//    O texto da análise nunca entra no GitHub e o banco não é alterado.
// 2. O site confere a origem e cada campo (em js/conteudos-membros.js) e guarda o progresso em
//    localStorage["cc-progresso-debates"] (por conta e por debate; pronto para ir ao Supabase depois).
// 3. Acima do documento fica a faixa "Vídeo do debate" (YouTube IFrame Player API, capítulos, pausa
//    antes do encerramento e errata) e a barra "Percurso do Debate" com 3 blocos.

import { getState } from "./auth.js";
import { tocar } from "./sons.js";
import { extrairYoutubeId } from "./molde-midia.js";

function el(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else if (k === "hidden") n.hidden = Boolean(v);
    else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) n.setAttribute(k, "");
    else n.setAttribute(k, String(v));
  }
  for (const f of filhos) if (f !== null && f !== undefined && f !== false) n.append(typeof f === "string" ? document.createTextNode(f) : f);
  return n;
}

/* ===================== CHECKPOINTS ===================== */

// Marcos que o documento pode emitir. "exercicio_destravado" = a Devolutiva (#fbd) foi aberta.
export const CHAVES_CHECKPOINT = ["bloco_1_concluido", "bloco_2_concluido", "espelho_protocolo_ok", "exercicio_destravado", "exercicio_transferencia_ok"];
const LIBERA_VIDEO = ["exercicio_destravado", "exercicio_transferencia_ok"];
// 3 blocos do Percurso. "alvo" = id da seção do template onde o bloco começa (toque leva até ela).
const BLOCOS = [
  { chaves: ["bloco_1_concluido"], alvo: "contexto" },
  { chaves: ["bloco_2_concluido"], alvo: "checagens" },
  { chaves: ["espelho_protocolo_ok", "exercicio_transferencia_ok"], alvo: "espelho" },
];

// Script injetado no documento isolado. Não lê nada do site e não muda o documento:
// só observa os campos do template e avisa o site. Seletores do template oficial:
// Régua #ruler (rádios name="cr", ids cr0..cr4), pausas name="p1".."p4" (div[data-pause]),
// seções #checagens e #produtos (percorrida = o fim da seção passou pela tela), reflexões textarea[data-save="l1|l2|l3"], protocolo [data-step="1..5"],
// Exercício 7: name="opt" + #just + details#fbd (Etapa A) e #claim + name="cls" + #evid (Etapa B),
// questões em aberto .open > div (o <small> de rótulo é descartado).
export const SCRIPT_CHECKPOINTS = String.raw`(function(){
var P=window.parent;if(!P||P===window)return;
var D=document.documentElement.getAttribute("data-cc-debate")||"";
var RXID=/^[A-Za-z][A-Za-z0-9_-]{0,60}$/;
function msg(o){o.cc="leitor";o.debate=D;try{P.postMessage(o,"*")}catch(e){}}
function q(s){return document.querySelector(s)}
function qa(s){return Array.prototype.slice.call(document.querySelectorAll(s))}
function tem(n){return !!q('input[name="'+n+'"]')}
function marcado(n){return !!q('input[name="'+n+'"]:checked')}
function valor(n){var i=q('input[name="'+n+'"]:checked');return i?String(i.value||i.id||""):""}
function txt(s){var e=q(s);return e?String(e.value||"").trim():""}
var feitos={},crs={},vistas={},tmT=0,ultT="";
function cp(k){if(feitos[k])return;feitos[k]=1;msg({tipo:"checkpoint",chave:k,meta:{}})}
function mapa(){var m=[];
 if(q("#ruler")&&tem("p1")&&tem("p2")&&tem("p3"))m.push("bloco_1_concluido");
 if(tem("p4")&&q("#checagens")&&q("#produtos"))m.push("bloco_2_concluido");
 if(q('textarea[data-save="l1"],textarea[data-save="l2"],textarea[data-save="l3"]')&&q("[data-step]"))m.push("espelho_protocolo_ok");
 if(q("#fbd")){m.push("exercicio_destravado");if(q("#claim")&&q("#evid")&&tem("cls"))m.push("exercicio_transferencia_ok")}
 return m}
function destravado(){var f=q("#fbd");return !!(f&&f.open&&marcado("opt")&&txt("#just").length>=10)}
function etapaB(){return txt("#claim").length>=10&&marcado("cls")&&txt("#evid").length>=5}
function checar(){
 qa('#ruler input[name="cr"]:checked').forEach(function(i){crs[i.id]=1});
 var todosCr=qa('#ruler input[name="cr"]');
 if(q("#ruler")&&todosCr.length&&todosCr.every(function(i){return crs[i.id]})&&marcado("p1")&&marcado("p2")&&marcado("p3"))cp("bloco_1_concluido");
 if(marcado("p4")&&vistas.checagens&&vistas.produtos)cp("bloco_2_concluido");
 var refl=["l1","l2","l3"].some(function(k){var t=q('textarea[data-save="'+k+'"]');return t&&String(t.value||"").trim().length>=10});
 var passos=qa("[data-step]");
 if(refl&&passos.length&&passos.every(function(c){return c.checked}))cp("espelho_protocolo_ok");
 if(destravado()){cp("exercicio_destravado");
  if(etapaB()){cp("exercicio_transferencia_ok");
   clearTimeout(tmT);tmT=setTimeout(function(){if(!etapaB())return;var o={texto:txt("#claim").slice(0,1200),classe:valor("cls").slice(0,40),evidencia:txt("#evid").slice(0,1200)};var s=JSON.stringify(o);if(s===ultT)return;ultT=s;o.tipo="tese_pronta";msg(o)},700)}}
}
function secao(id){if(location.hash==="#"+id)return;try{location.replace(location.href.split("#")[0]+"#"+id)}catch(x){}if(location.hash!=="#"+id)try{location.hash=id}catch(x){}}
function ir(alvo){if(!RXID.test(alvo))return;var e=document.getElementById(alvo);if(!e)return;secao(alvo);setTimeout(function(){try{e.scrollIntoView({block:"start"})}catch(x){}},30)}
addEventListener("DOMContentLoaded",function(){
 qa('#ruler input[name="cr"]:checked').forEach(function(i){crs[i.id]=1});
 document.addEventListener("change",checar,true);
 document.addEventListener("input",checar,true);
 var f=q("#fbd");if(f)f.addEventListener("toggle",function(){setTimeout(checar,0)});
 var pedido=0;function rolou(){pedido=0;var novo=0;["checagens","produtos"].forEach(function(id){var s=document.getElementById(id);if(!s||vistas[id])return;var r=s.getBoundingClientRect();if(r.height>0&&r.bottom<=innerHeight+40&&r.bottom>=-innerHeight){vistas[id]=1;novo=1}});if(novo)checar()}
 function agenda(){if(!pedido){pedido=1;requestAnimationFrame(rolou)}}
 var tmP=0;addEventListener("scroll",function(){if(!tmP)tmP=setTimeout(function(){tmP=0;msg({tipo:"rolagem",y:Math.round(scrollY),secao:location.hash.slice(1)})},200)},{passive:true});
 addEventListener("scroll",agenda,{passive:true});addEventListener("hashchange",function(){setTimeout(agenda,60)});addEventListener("resize",agenda);
 var m=mapa();if(m.length)msg({tipo:"checkpoint_mapa",chaves:m});
 var itens=qa(".open > div").map(function(d){var c=d.cloneNode(true);var sm=c.querySelectorAll("small");for(var i=0;i<sm.length;i++)sm[i].remove();return String(c.textContent||"").replace(/\s+/g," ").trim().slice(0,300)}).filter(Boolean).slice(0,6);
 if(itens.length)msg({tipo:"questoes_abertas",itens:itens});
 checar();
});
addEventListener("message",function(e){if(e.source!==P)return;var d=e.data;if(!d||typeof d!=="object"||d.cc!=="site")return;
 if(d.tipo==="ir"&&typeof d.alvo==="string")ir(d.alvo);
 else if(d.tipo==="carregar"){setTimeout(checar,60);
  if(d.ponto&&typeof d.ponto.y==="number"){var s=d.ponto.secao;if(typeof s==="string"&&RXID.test(s)&&document.getElementById(s))secao(s);setTimeout(function(){scrollTo(0,d.ponto.y)},120)}}
});
})();`;

/* ---------- progresso local: localStorage["cc-progresso-debates"] ----------
   { "<user id>": { "<slug do debate>": { checkpoints: { "<chave>": "<ISO>" }, enviados: { "<chave>": <ms do envio> }, atualizado: "<ISO>" } } }
   O banco (eventos_jornada) guarda os mesmos marcos; conciliarProgresso junta os dois lados. */
const CHAVE_PROGRESSO = "cc-progresso-debates";
const conta = () => getState().user?.id || "anonimo";

function lerTudo() {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE_PROGRESSO) || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch (_) {
    return {};
  }
}

function gravarTudo(tudo) {
  try {
    localStorage.setItem(CHAVE_PROGRESSO, JSON.stringify(tudo));
  } catch (_) {}
}

export function progressoDe(slug) {
  const cps = lerTudo()?.[conta()]?.[slug]?.checkpoints;
  return cps && typeof cps === "object" ? cps : {};
}

export function marcarCheckpoint(slug, chave) {
  if (!slug || !CHAVES_CHECKPOINT.includes(chave)) return false;
  const tudo = lerTudo();
  const minha = (tudo[conta()] ||= {});
  const deb = (minha[slug] ||= { checkpoints: {} });
  if (!deb.checkpoints || typeof deb.checkpoints !== "object") deb.checkpoints = {};
  if (deb.checkpoints[chave]) return false;
  const agora = new Date().toISOString();
  deb.checkpoints[chave] = agora;
  deb.atualizado = agora;
  gravarTudo(tudo);
  return true;
}

/** Anota que o banco já tem este marco. É o que diferencia "ainda não enviado" de "apagado em outro aparelho". */
export function marcarEnviado(slug, chave) {
  const tudo = lerTudo();
  const deb = tudo[conta()]?.[slug];
  if (!deb?.checkpoints?.[chave] || deb.enviados?.[chave]) return;
  deb.enviados = { ...deb.enviados, [chave]: Date.now() };
  gravarTudo(tudo);
}

/**
 * Junta o progresso deste aparelho com os marcos do banco (linhas de eventos_jornada: tipo, alvo, criado_em).
 * Marco que está no banco aparece aqui; debate que já tinha sido enviado e sumiu do banco foi apagado pela
 * pessoa em outro aparelho, então sai daqui também.
 */
export function conciliarProgresso(linhas) {
  const doBanco = linhas.filter((l) => l.alvo && l.tipo !== "exercicio_destravado" && CHAVES_CHECKPOINT.includes(l.tipo));
  const tem = new Set(doBanco.map((l) => `${l.alvo}|${l.tipo}`));
  const tudo = lerTudo();
  const minha = (tudo[conta()] ||= {});
  let mudou = false;
  const antes = Date.now() - 60000; // enviado há menos de um minuto pode não estar na lista que já vinha chegando
  for (const [slug, deb] of Object.entries(minha)) {
    if (!Object.entries(deb?.enviados || {}).some(([k, em]) => em < antes && !tem.has(`${slug}|${k}`))) continue;
    delete minha[slug];
    mudou = true;
  }
  for (const { tipo, alvo, criado_em: em } of doBanco) {
    const deb = (minha[alvo] ||= { checkpoints: {}, atualizado: em });
    deb.checkpoints ||= {};
    // O exercício concluído só existe depois de destravado, e esse passo não vai para o banco.
    for (const k of tipo === "exercicio_transferencia_ok" ? [tipo, "exercicio_destravado"] : [tipo]) {
      if (deb.checkpoints[k]) continue;
      deb.checkpoints[k] = em;
      mudou = true;
    }
    deb.enviados = { ...deb.enviados, [tipo]: deb.enviados?.[tipo] || Date.parse(em) || 1 };
  }
  gravarTudo(tudo);
  if (mudou) dispatchEvent(new CustomEvent("cc-progresso-mudou"));
}

/** "Apagar tudo" no Meu Perfil: tira deste aparelho o progresso da conta, para ele não voltar ao banco. */
export function limparProgresso() {
  const tudo = lerTudo();
  delete tudo[conta()];
  gravarTudo(tudo);
}

/* ===================== METADADOS DO VÍDEO =====================
   Vêm do próprio item (conteudo_json no banco) ou, se faltar, do item de mesmo slug/título em conteudos.json:
   capitulos [{id, titulo, inicio}], pausa_antes_exercicio (s), errata_video (texto), alvo_exercicio (id da seção). */
let jsonPromise = null;
function conteudosJson() {
  jsonPromise ||= fetch("conteudos.json", { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : []))
    .catch(() => []);
  return jsonPromise;
}

const RX_ID = /^[A-Za-z][A-Za-z0-9_-]{0,60}$/;
function capitulosValidos(v) {
  if (!Array.isArray(v)) return null;
  const caps = v
    .filter((c) => c && typeof c === "object" && typeof c.titulo === "string" && c.titulo.trim() && Number.isFinite(Number(c.inicio)) && Number(c.inicio) >= 0)
    .slice(0, 12)
    .map((c, i) => ({ id: RX_ID.test(String(c.id || "")) ? String(c.id) : `c${i + 1}`, titulo: c.titulo.trim().slice(0, 80), inicio: Math.floor(Number(c.inicio)) }))
    .sort((a, b) => a.inicio - b.inicio);
  return caps.length ? caps : null;
}

export async function metaDoLeitor(item) {
  const lista = await conteudosJson();
  const extra = (Array.isArray(lista) ? lista : []).find((i) => i && ((item.slug && i.slug === item.slug) || (item.titulo && i.titulo === item.titulo))) || {};
  const pega = (k) => (item[k] !== undefined && item[k] !== null && item[k] !== "" ? item[k] : extra[k]);
  const pausa = Number(pega("pausa_antes_exercicio"));
  const errata = pega("errata_video");
  const alvo = String(pega("alvo_exercicio") || "exercicio");
  return {
    youtubeId: extrairYoutubeId(item.youtube_id || extra.youtube_id),
    capitulos: capitulosValidos(item.capitulos) || capitulosValidos(extra.capitulos),
    pausa: Number.isFinite(pausa) && pausa > 0 ? pausa : null,
    errata: typeof errata === "string" && errata.trim() ? errata.trim().slice(0, 500) : null,
    alvoExercicio: RX_ID.test(alvo) ? alvo : "exercicio",
  };
}

/* ===================== YOUTUBE IFRAME PLAYER API ===================== */
let apiYT = null;
function carregarApiYT() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiYT) return apiYT;
  apiYT = new Promise((ok, falha) => {
    const anterior = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      try {
        anterior?.();
      } catch (_) {}
      ok(window.YT);
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    s.onerror = () => {
      apiYT = null;
      falha(new Error("Não deu para carregar o player do YouTube."));
    };
    document.head.append(s);
    setTimeout(() => falha(new Error("O player do YouTube demorou demais.")), 15000);
  });
  return apiYT;
}

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/* ===================== FAIXA DO LEITOR (vídeo + percurso) ===================== */
/**
 * @param {HTMLElement} caixa  div[data-sync] do leitor
 * @param {{slug:string, meta:object, enviarAoDoc:(o:object)=>void, segundo?:number, aoAndar?:(s:number)=>void}} opcoes  segundo = onde o vídeo parou neste aparelho
 */
export function montarSync(caixa, { slug, meta, enviarAoDoc, segundo = 0, aoAndar = null }) {
  if (!caixa || !slug) return null;
  let destruido = false;
  let player = null;
  let pronto = false;
  let pendente = null; // segundo pedido antes de o player ficar pronto
  let relogio = 0;
  let ignorouPausa = false;
  let mapa = [];

  const liberado = () => LIBERA_VIDEO.some((k) => progressoDe(slug)[k]);

  /* ---------- Percurso do Debate (3 blocos) ---------- */
  const rotuloBloco = (i) => {
    const t = meta.capitulos?.[i]?.titulo;
    return t ? t.replace(/^\s*\d+\s*[.)·-]\s*/, "") : `Bloco ${i + 1}`;
  };
  const contaPerc = el("small", { class: "percurso-conta" });
  const segs = BLOCOS.map((b, i) =>
    el(
      "button",
      { type: "button", class: "percurso-seg", onClick: () => (tocar("toque"), enviarAoDoc({ tipo: "ir", alvo: b.alvo })) },
      el("span", { class: "percurso-num", "aria-hidden": "true", text: String(i + 1) }),
      el("span", { class: "percurso-nome", text: rotuloBloco(i) })
    )
  );
  const percurso = el(
    "nav",
    { class: "percurso", "aria-label": "Percurso do Debate", hidden: true },
    el("span", { class: "percurso-rot" }, el("span", { class: "percurso-rot-t", text: "Percurso do Debate" }), contaPerc),
    el("div", { class: "percurso-segs" }, ...segs)
  );
  function pintarPercurso() {
    const cps = progressoDe(slug);
    let feitos = 0;
    BLOCOS.forEach((b, i) => {
      const validas = b.chaves.filter((k) => mapa.includes(k));
      const n = validas.filter((k) => cps[k]).length;
      const estado = validas.length && n === validas.length ? "feito" : n ? "meio" : "";
      if (estado === "feito") feitos++;
      segs[i].dataset.estado = estado;
      segs[i].setAttribute("aria-label", `Bloco ${i + 1}: ${rotuloBloco(i)}. ${estado === "feito" ? "Concluído" : estado === "meio" ? "Em andamento" : "A fazer"}`);
    });
    contaPerc.textContent = `${feitos}/${BLOCOS.length}`;
  }

  /* ---------- Vídeo com capítulos e pausa ---------- */
  const temVideo = Boolean(meta.youtubeId);
  const btVideo = temVideo
    ? el(
        "button",
        { type: "button", class: "sync-video-bt", "aria-expanded": "false", "aria-controls": "sync-painel" },
        el("span", { class: "sync-video-ico", "aria-hidden": "true" }),
        el("span", { class: "sync-video-txt", text: "Vídeo do debate" }),
        meta.capitulos ? el("small", { text: `${meta.capitulos.length} capítulos` }) : null
      )
    : null;
  const alvoPlayer = el("div", { class: "sync-player" });
  const aviso = el(
    "div",
    { class: "sync-aviso", role: "alert", hidden: true },
    el("p", { text: "Hora do teste real: responda às Lentes e destrave o Exercício 7 abaixo para liberar o encerramento em vídeo" }),
    el(
      "div",
      { class: "sync-aviso-acoes" },
      el("button", { type: "button", class: "micro-bt", text: "Ir para o Exercício 7", onClick: irParaExercicio }),
      el("button", { type: "button", class: "sync-link", text: "Assistir fecho mesmo assim", onClick: assistirMesmoAssim })
    )
  );
  const caps = (meta.capitulos || []).map((c) =>
    el("button", { type: "button", class: "sync-cap", "aria-pressed": "false", onClick: () => (tocar("toque"), irPara(c.inicio)) }, el("span", { class: "sync-cap-t", text: c.titulo }), el("small", { text: mmss(c.inicio) }))
  );
  const painel = el(
    "section",
    { class: "sync-painel", id: "sync-painel", hidden: true, "aria-label": "Vídeo do debate" },
    el("div", { class: "sync-player-box" }, alvoPlayer, aviso),
    caps.length ? el("div", { class: "sync-caps", role: "group", "aria-label": "Capítulos do vídeo" }, ...caps) : null,
    meta.errata ? el("p", { class: "sync-errata", text: meta.errata }) : null
  );

  function marcarCapitulo(t) {
    let atual = -1;
    (meta.capitulos || []).forEach((c, i) => {
      if (t >= c.inicio) atual = i;
    });
    caps.forEach((b, i) => b.setAttribute("aria-pressed", String(i === atual)));
  }

  // Telemetria (PR C): uma parte do vídeo conta como concluída quando 70% dela foi assistida
  // em reprodução contínua (pular para frente não conta). Avisa js/telemetria.js por evento de janela.
  const partes = meta.capitulos?.length ? meta.capitulos : [{ id: "inteiro", inicio: 0 }];
  const assistido = new Map();
  const partesFeitas = new Set();
  let ultimoT = null;
  function contarParte(t) {
    const d = ultimoT == null ? 0 : t - ultimoT;
    ultimoT = t;
    if (!(d > 0 && d < 2)) return;
    let i = -1;
    partes.forEach((c, k) => {
      if (t >= c.inicio) i = k;
    });
    if (i < 0 || partesFeitas.has(i)) return;
    let fim = partes[i + 1]?.inicio;
    if (fim == null) {
      try {
        fim = Number(player.getDuration()) || 0;
      } catch (_) {
        fim = 0;
      }
    }
    if (!fim) return;
    assistido.set(i, (assistido.get(i) || 0) + d);
    if (assistido.get(i) < Math.max(10, fim - partes[i].inicio) * 0.7) return;
    partesFeitas.add(i);
    const id = String(partes[i].id || i + 1).toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 30) || String(i + 1);
    dispatchEvent(new CustomEvent("cc-jornada", { detail: { tipo: "video_parte_concluida", alvo: `${slug}:${id}`, meta: { parte: i + 1 } } }));
  }

  function mostrarAviso(sim) {
    aviso.hidden = !sim;
    painel.classList.toggle("com-aviso", sim);
  }

  function vigiar() {
    if (!player || !pronto) return;
    let t = 0;
    try {
      t = Number(player.getCurrentTime()) || 0;
    } catch (_) {
      return;
    }
    marcarCapitulo(t);
    contarParte(t);
    if (t > 0) aoAndar?.(Math.floor(t));
    if (meta.pausa && !ignorouPausa && !liberado() && t >= meta.pausa) {
      try {
        player.pauseVideo();
      } catch (_) {}
      if (aviso.hidden) tocar("trava");
      mostrarAviso(true);
    }
  }

  function aoMudarEstado(ev) {
    if (ev.data === 0) aoAndar?.(0); // terminou: da próxima vez, do começo
    clearInterval(relogio);
    relogio = 0;
    ultimoT = null;
    if (ev.data === 1) {
      vigiar();
      relogio = setInterval(vigiar, 400);
    }
  }

  function criarFallback(inicio = 0) {
    // Sem a API (rede bloqueada): player simples, sem trava, para o vídeo continuar acessível.
    const f = el("iframe", {
      src: `https://www.youtube-nocookie.com/embed/${meta.youtubeId}?rel=0&playsinline=1${inicio ? "&autoplay=1&start=" + inicio : ""}`,
      title: "Vídeo do debate",
      allow: "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share",
      allowfullscreen: true,
      referrerpolicy: "strict-origin-when-cross-origin",
    });
    alvoPlayer.replaceChildren(f);
    player = { fallback: true, irPara: (s) => (f.src = `https://www.youtube-nocookie.com/embed/${meta.youtubeId}?rel=0&playsinline=1&autoplay=1&start=${s}`) };
  }

  async function criarPlayer() {
    if (player) return;
    player = { carregando: true };
    alvoPlayer.replaceChildren(el("p", { class: "sync-carregando", text: "Carregando o vídeo…" }));
    let YT;
    try {
      YT = await carregarApiYT();
    } catch (_) {
      if (destruido) return;
      player = null;
      criarFallback(pendente || 0);
      pendente = null;
      return;
    }
    if (destruido) return;
    const div = el("div");
    alvoPlayer.replaceChildren(div);
    player = new YT.Player(div, {
      host: "https://www.youtube-nocookie.com",
      videoId: meta.youtubeId,
      width: "100%",
      height: "100%",
      playerVars: { playsinline: 1, rel: 0, modestbranding: 1, ...(pendente == null && segundo > 0 ? { start: segundo } : {}) },
      events: {
        onReady: () => {
          pronto = true;
          if (pendente != null) {
            irPara(pendente);
            pendente = null;
          }
        },
        onStateChange: aoMudarEstado,
      },
    });
  }

  function irPara(s) {
    if (painel.hidden) abrirPainel(true);
    if (player?.fallback) return player.irPara(s);
    if (!player || !pronto) {
      pendente = s;
      criarPlayer();
      return;
    }
    // Voltar para antes da pausa tira o aviso; passar dela sem destravar mostra de novo (vigiar).
    if (meta.pausa && s < meta.pausa) mostrarAviso(false);
    try {
      player.seekTo(s, true);
      player.playVideo();
    } catch (_) {}
  }

  function abrirPainel(abrir) {
    if (!btVideo) return;
    painel.hidden = !abrir;
    btVideo.setAttribute("aria-expanded", String(abrir));
    caixa.classList.toggle("aberta", abrir);
    if (abrir) criarPlayer();
    else if (player && pronto) {
      try {
        player.pauseVideo();
      } catch (_) {}
    }
  }
  btVideo?.addEventListener("click", () => {
    const abrir = painel.hidden;
    tocar(abrir ? "abrir" : "fechar");
    abrirPainel(abrir);
  });

  function irParaExercicio() {
    tocar("avancar");
    mostrarAviso(false);
    abrirPainel(false);
    enviarAoDoc({ tipo: "ir", alvo: meta.alvoExercicio });
  }

  function assistirMesmoAssim() {
    ignorouPausa = true;
    mostrarAviso(false);
    try {
      player.playVideo();
    } catch (_) {}
  }

  // O progresso feito em outro aparelho chega do banco depois que a página abre (js/telemetria.js).
  const aoMudarProgresso = () => {
    if (mapa.length) pintarPercurso();
    if (liberado()) mostrarAviso(false);
  };
  addEventListener("cc-progresso-mudou", aoMudarProgresso);

  const faixa = el("div", { class: "sync-faixa" }, btVideo, percurso);
  caixa.replaceChildren(faixa, painel);
  caixa.hidden = !temVideo; // sem vídeo, a faixa só aparece quando o documento disser que tem Percurso

  return {
    mapa(chaves) {
      mapa = chaves.filter((k) => CHAVES_CHECKPOINT.includes(k));
      if (!mapa.length) return;
      percurso.hidden = false;
      caixa.hidden = false;
      pintarPercurso();
    },
    checkpoint(chave) {
      const novo = marcarCheckpoint(slug, chave);
      if (!mapa.includes(chave)) mapa.push(chave);
      percurso.hidden = false;
      caixa.hidden = false;
      pintarPercurso();
      if (novo) tocar(chave === "exercicio_destravado" ? "revelar" : "completo");
      if (LIBERA_VIDEO.includes(chave)) mostrarAviso(false);
    },
    destruir() {
      destruido = true;
      removeEventListener("cc-progresso-mudou", aoMudarProgresso);
      clearInterval(relogio);
      try {
        player?.destroy?.();
      } catch (_) {}
      player = null;
      caixa.replaceChildren();
      caixa.hidden = true;
      caixa.classList.remove("aberta");
    },
  };
}

/** Todo o progresso local da conta logada: { "<slug>": { checkpoints: { "<chave>": "<ISO>" }, atualizado } }.
 *  Lido pelos Indicadores de Prática do Meu Perfil (js/meu-perfil.js). Só leitura. */
export function progressoDaConta() {
  const minha = lerTudo()?.[conta()];
  return minha && typeof minha === "object" && !Array.isArray(minha) ? minha : {};
}
