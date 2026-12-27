// Audiobook do guia: faixas do JSON, player nativo, retomada por guia e controles na tela bloqueada.
// Faixa sem endereço aparece como "Áudio em produção" e não trava as outras.
import { el } from "./desafios-comum.js";
import { getState } from "./auth.js";
import { tocar } from "./sons.js";
import { faixaPronta } from "./guia-esquema.js";

const CHAVE = "cc-guia-audio"; // {conta: {slug: {faixa, seg, vel}}}
const VELOCIDADES = [1, 1.25, 1.5];
const PULO = 15;
const ESCUTA_REAL = 180;

function lerTudo() {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE) || "{}");
    return v && typeof v === "object" ? v : {};
  } catch (_) {
    return {};
  }
}
const conta = () => getState().user?.id || null;
export function limparAudioDosGuias() {
  const tudo = lerTudo();
  delete tudo[conta()];
  try {
    localStorage.setItem(CHAVE, JSON.stringify(tudo));
  } catch (_) {}
}

const mmss = (s) => {
  s = Math.max(0, Math.floor(Number(s) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * @param {HTMLElement} caixa  div[data-sync] do leitor
 * @param {{slug:string, obra:string, faixas:object[], enderecoDe:(f:object)=>Promise<string>, guardar?:boolean, aoPraticar?:()=>Promise<boolean>, aoAndar?:(ponto:string, tocando:boolean)=>void}} opcoes
 */
export function montarAudio(caixa, { slug, obra, faixas, enderecoDe, guardar = true, aoPraticar = null, aoAndar = null }) {
  if (!caixa || !faixas.length) return null;
  const uid = conta();
  const prontas = faixas.filter(faixaPronta);
  const salvo = (guardar && lerTudo()[uid]?.[slug]) || {};
  let atual = faixas.find((f) => f.id === salvo.faixa && faixaPronta(f)) || prontas[0] || null;
  let seg = atual?.id === salvo.faixa ? Number(salvo.seg) || 0 : 0; // onde retomar quando a faixa carregar
  let vel = VELOCIDADES.includes(salvo.vel) ? salvo.vel : 1;
  let carregada = null; // faixa que já está no player
  let vez = 0; // descarta endereços que chegaram tarde
  let tentouDeNovo = false;
  let ultimoSalvo = 0;
  let destruido = false;
  let ouviu = false; // tocou nesta visita: só abrir o guia não vira "Continuar ouvindo"

  const player = el("audio", { preload: "none" });
  const painel = el("div", { class: "sync-painel ga-painel", id: "ga-painel", hidden: true });
  const bt = el(
    "button",
    { type: "button", class: "sync-video-bt", "aria-expanded": "false", "aria-controls": "ga-painel" },
    el("span", { class: "ga-ico", "aria-hidden": "true", text: "🎧" }),
    el("span", { text: "Audiobook do guia" })
  );
  const resumo = el("span", { class: "ga-resumo" });
  const mini = el("button", { type: "button", class: "ga-mini", onclick: () => alternar() });
  const status = el("p", { class: "ga-status", role: "status" });

  bt.addEventListener("click", () => {
    painel.hidden = !painel.hidden;
    bt.setAttribute("aria-expanded", String(!painel.hidden));
    caixa.classList.toggle("aberta", !painel.hidden);
    tocar(painel.hidden ? "fechar" : "abrir");
  });

  /* ---------- controles ---------- */
  const titulo = el("p", { class: "ga-titulo" });
  const barra = el("input", { type: "range", class: "ga-barra", min: "0", max: "100", step: "1", value: "0", "aria-label": "Posição na faixa" });
  const tempo = el("span", { text: "0:00" });
  const total = el("span", { text: "0:00" });
  const btPlay = el("button", { type: "button", class: "ga-play", onclick: () => alternar() });
  const pulo = (n, t, rot) => el("button", { type: "button", class: "ga-pulo", "aria-label": rot, text: t, onclick: () => irPara(posicao() + n) });
  const btVel = VELOCIDADES.map((v) =>
    el("button", { type: "button", class: "ga-vel", text: `${v}x`, "aria-label": `Velocidade ${v}x`, onclick: () => ((vel = v), (player.playbackRate = v), salvar(), pintar()) })
  );
  const btFaixas = faixas.map((f, i) =>
    el(
      "button",
      { type: "button", class: "sync-cap", disabled: !faixaPronta(f), onclick: () => trocarFaixa(f, true) },
      el("span", { class: "ga-num", text: String(i + 1) }),
      el("span", { class: "ga-nome", text: f.titulo }),
      el("small", { text: faixaPronta(f) ? (f.duracaoSeg ? mmss(f.duracaoSeg) : "") : "Áudio em produção" })
    )
  );
  const controles = atual
    ? el(
        "div",
        { class: "ga-controles" },
        titulo,
        barra,
        el("div", { class: "ga-tempos" }, tempo, total),
        el("div", { class: "ga-botoes" }, pulo(-PULO, "−15 s", "Voltar 15 segundos"), btPlay, pulo(PULO, "+15 s", "Avançar 15 segundos")),
        el("div", { class: "ga-vels", role: "group", "aria-label": "Velocidade" }, ...btVel),
        status
      )
    : null;
  painel.append(...[controles, el("div", { class: "sync-caps ga-faixas", role: "group", "aria-label": "Faixas" }, ...btFaixas)].filter(Boolean));
  caixa.replaceChildren(el("div", { class: "sync-faixa" }, bt, atual ? el("div", { class: "ga-agora" }, resumo, mini) : el("small", { class: "ga-resumo", text: "Áudio em produção" })), painel, player);
  caixa.hidden = false;

  /* ---------- estado ---------- */
  const duracao = () => (carregada === atual && Number.isFinite(player.duration) ? player.duration : atual?.duracaoSeg || 0);
  const posicao = () => (carregada === atual && player.readyState > 0 ? player.currentTime : seg);

  function salvar() {
    if (!guardar || !atual || destruido || uid !== conta()) return; // saiu da conta: não regrava o que foi apagado
    ultimoSalvo = Date.now();
    const tudo = lerTudo();
    (tudo[uid] ||= {})[slug] = { faixa: atual.id, seg: Math.round(posicao() * 10) / 10, vel };
    try {
      localStorage.setItem(CHAVE, JSON.stringify(tudo));
    } catch (_) {}
    if (ouviu) aoAndar?.(mmss(posicao()), !player.paused);
  }

  let arrastando = false;
  function pintar() {
    if (!atual) return;
    const tocando = !player.paused;
    const n = faixas.indexOf(atual) + 1;
    for (const b of [btPlay, mini]) {
      b.dataset.tocando = String(tocando);
      b.setAttribute("aria-label", tocando ? "Pausar" : "Ouvir");
    }
    const p = posicao();
    const d = duracao();
    titulo.textContent = `${n}. ${atual.titulo}`;
    resumo.textContent = `${n}/${faixas.length} · ${mmss(p)}`;
    barra.max = String(Math.max(1, Math.floor(d)));
    barra.disabled = !d;
    if (!arrastando) {
      barra.value = String(Math.floor(p));
      tempo.textContent = mmss(p);
    }
    barra.setAttribute("aria-valuetext", `${mmss(p)} de ${mmss(d)}`);
    total.textContent = d ? mmss(d) : "";
    btFaixas.forEach((b, i) => b.setAttribute("aria-pressed", String(faixas[i] === atual)));
    btVel.forEach((b, i) => b.setAttribute("aria-pressed", String(VELOCIDADES[i] === vel)));
  }

  async function carregar() {
    const f = atual;
    const minha = ++vez;
    status.textContent = "Carregando o áudio…";
    const url = await enderecoDe(f);
    if (destruido || minha !== vez) return false;
    carregada = f;
    player.src = url;
    player.playbackRate = vel;
    player.addEventListener(
      "loadedmetadata",
      () => {
        if (seg > 0 && seg < player.duration - 1) player.currentTime = seg;
        player.playbackRate = vel;
        pintar();
      },
      { once: true }
    );
    status.textContent = "";
    return true;
  }
  const falhou = () => {
    status.textContent = "Não deu para carregar o áudio agora. Tente de novo em instantes.";
    painel.hidden = false;
    bt.setAttribute("aria-expanded", "true");
    caixa.classList.add("aberta");
  };

  async function ouvir() {
    if (!atual) return;
    document.querySelectorAll("audio").forEach((a) => a !== player && a.pause()); // um áudio por vez
    try {
      if (carregada !== atual && !(await carregar())) return;
      telaBloqueada();
      await player.play();
    } catch (e) {
      if (e?.name === "AbortError" || destruido) return;
      // iPhone: se o endereço demorou, o toque "venceu". A faixa já está pronta e o próximo toque ouve.
      if (e?.name === "NotAllowedError") status.textContent = "Áudio pronto. Toque de novo para ouvir.";
      else falhou();
    }
  }
  const alternar = () => (player.paused ? ouvir() : player.pause());

  function irPara(s) {
    const d = duracao();
    seg = Math.max(0, d ? Math.min(s, Math.max(0, d - 0.5)) : s);
    if (carregada === atual && player.readyState > 0) player.currentTime = seg;
    salvar();
    pintar();
  }
  function trocarFaixa(f, ouvirJa) {
    if (!f || !faixaPronta(f)) return;
    if (f !== atual) {
      player.pause();
      atual = f;
      seg = 0;
      tentouDeNovo = false;
      salvar();
    }
    pintar();
    if (ouvirJa) ouvir();
  }
  const vizinha = (n) => prontas[prontas.indexOf(atual) + n] || null;

  /* ---------- escuta real: 3 minutos tocando valem como prática (uma vez por dia de Brasília) ---------- */
  let ouvido = 0; // segundos de relógio com o áudio andando; pular faixa ou arrastar a barra não soma
  let marca = null;
  let diaContado = null;
  let avisando = false;
  async function contarEscuta() {
    const agora = performance.now();
    const pos = player.currentTime;
    if (marca) {
      const real = (agora - marca.agora) / 1000;
      const andou = (pos - marca.pos) / (player.playbackRate || 1);
      if (andou > 0 && andou <= real + 1.5) ouvido += Math.min(real, andou);
    }
    marca = { agora, pos };
    if (!aoPraticar || avisando || ouvido < ESCUTA_REAL) return;
    const dia = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
    if (dia === diaContado) return;
    avisando = true;
    const ok = await aoPraticar();
    avisando = false;
    if (ok) diaContado = dia;
    ouvido = ok ? 0 : ESCUTA_REAL - 60; // sem conexão: tenta de novo daqui a um minuto de áudio
  }

  /* ---------- eventos do player ---------- */
  barra.addEventListener("input", () => {
    arrastando = true;
    tempo.textContent = mmss(barra.value);
  });
  barra.addEventListener("change", () => {
    arrastando = false;
    irPara(Number(barra.value));
  });
  const naTela = () => {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.playbackState = player.paused ? "paused" : "playing";
    try {
      if (Number.isFinite(player.duration)) navigator.mediaSession.setPositionState({ duration: player.duration, playbackRate: player.playbackRate, position: Math.min(player.currentTime, player.duration) });
    } catch (_) {}
  };
  player.addEventListener("play", () => ((marca = null), (ouviu = true), naTela(), pintar()));
  player.addEventListener("pause", () => {
    marca = null;
    if (destruido || carregada !== atual) return;
    seg = player.currentTime;
    salvar();
    naTela();
    pintar();
  });
  player.addEventListener("seeked", naTela);
  player.addEventListener("ratechange", naTela);
  player.addEventListener("timeupdate", () => {
    if (carregada !== atual || !player.currentTime) return;
    if (!player.paused) contarEscuta();
    seg = player.currentTime;
    tentouDeNovo = false;
    if (Date.now() - ultimoSalvo > 1000) salvar();
    pintar();
  });
  player.addEventListener("ended", () => {
    const prox = vizinha(1);
    if (prox) return trocarFaixa(prox, true);
    seg = 0;
    salvar();
    pintar();
  });
  // O link do arquivo privado vence depois de algumas horas: pede outro uma vez e continua do mesmo ponto.
  player.addEventListener("error", () => {
    if (destruido || !player.getAttribute("src")) return;
    carregada = null;
    if (tentouDeNovo) return falhou();
    tentouDeNovo = true;
    ouvir();
  });
  const aoSair = () => salvar();
  addEventListener("pagehide", aoSair);

  /* ---------- tela bloqueada ---------- */
  const ACOES = {
    play: () => ouvir(),
    pause: () => player.pause(),
    seekbackward: (d) => irPara(posicao() - (d.seekOffset || PULO)),
    seekforward: (d) => irPara(posicao() + (d.seekOffset || PULO)),
    seekto: (d) => irPara(d.seekTime),
    previoustrack: prontas.length > 1 ? () => trocarFaixa(vizinha(-1), true) : null,
    nexttrack: prontas.length > 1 ? () => trocarFaixa(vizinha(1), true) : null,
  };
  const ligarAcoes = (ligar) => {
    for (const [nome, fazer] of Object.entries(ACOES)) {
      try {
        navigator.mediaSession.setActionHandler(nome, ligar ? fazer : null);
      } catch (_) {} // ação que este navegador não conhece
    }
  };
  function telaBloqueada() {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: atual.titulo,
      artist: "fRuto",
      album: obra,
      artwork: [192, 512].map((n) => ({ src: new URL(`../icon-${n}.png`, import.meta.url).href, sizes: `${n}x${n}`, type: "image/png" })),
    });
    ligarAcoes(true);
  }

  pintar();
  return {
    /** Abre o player no ponto guardado. O play é da pessoa. */
    abrir: () => painel.hidden && bt.click(),
    destruir() {
      salvar();
      destruido = true;
      vez++;
      removeEventListener("pagehide", aoSair);
      player.pause();
      player.removeAttribute("src");
      player.load();
      if ("mediaSession" in navigator && navigator.mediaSession.metadata) {
        ligarAcoes(false);
        navigator.mediaSession.metadata = null;
        navigator.mediaSession.playbackState = "none";
      }
      caixa.hidden = true;
      caixa.classList.remove("aberta");
      caixa.replaceChildren();
    },
  };
}
