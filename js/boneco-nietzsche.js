// Nietzsche em pé, animado (Meu Perfil e fim da anamnese).
// Boneco em camadas recortadas do retrato (assets/nietzsche): fundo, corpo, cabeça e queixo.
// Parado ele respira, balança, olha para os lados e pisca; a boca acompanha a voz gravada pelo vivek.
// Ao toque: reage onde levou a cutucada (cabeça, olho, corpo, pé), dá um dos 5 gemidos e fala uma das 5 frases,
// sorteados (nunca o mesmo duas vezes seguidas).
// Respeita o botão de som (cc-som).

import { somLigado } from "./sons.js";
import { calmo } from "./perfil-dados.js";

const BASE = "assets/nietzsche/";
const GEMIDOS = [1, 2, 3, 4, 5].map((n) => `${BASE}gemido-${n}.mp3`);
// frase-N.mp3 segue a ordem de lente.falas (1 = "Deus está morto." … 5 = "As convicções…").
const FRASES = [1, 2, 3, 4, 5].map((n) => `${BASE}frase-${n}.mp3`);
const FRASE_CARD = `${BASE}frase-card.mp3`;

// Áudio: um único <audio> reaproveitado (destravado no toque, toca mesmo com o iPhone no silencioso,
// e pode emendar o gemido e a frase sem novo toque). A boca segue o volume calculado do próprio arquivo.
let player = null;
let ctx = null;
const envelopes = new Map(); // url -> Float32Array de volume a cada 1/60 s
const QUADROS = 60;

function tocador() {
  if (player) return player;
  try {
    // Safari 16.4+: trata o som como mídia (não é calado pela chave de silencioso).
    if (navigator.audioSession) navigator.audioSession.type = "playback";
  } catch (_) {}
  player = new Audio();
  player.preload = "auto";
  player.setAttribute("playsinline", "");
  return player;
}

function contexto() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  ctx = AC ? new AC() : null;
  return ctx;
}

// Lê o arquivo uma vez e guarda a curva de volume para mexer a boca.
function envelope(url) {
  if (envelopes.has(url)) return envelopes.get(url);
  const p = fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.arrayBuffer();
    })
    .then((b) => new Promise((ok, erro) => contexto().decodeAudioData(b, ok, erro)))
    .then((buf) => {
      const d = buf.getChannelData(0);
      const passo = Math.floor(buf.sampleRate / QUADROS);
      const n = Math.ceil(d.length / passo);
      const out = new Float32Array(n);
      let max = 0.0001;
      for (let i = 0; i < n; i++) {
        let s = 0;
        const ini = i * passo;
        const fim = Math.min(d.length, ini + passo);
        for (let j = ini; j < fim; j++) s += d[j] * d[j];
        out[i] = Math.sqrt(s / Math.max(1, fim - ini));
        if (out[i] > max) max = out[i];
      }
      for (let i = 0; i < n; i++) out[i] = Math.min(1, Math.max(0, (out[i] / max - 0.12) * 1.4));
      return out;
    });
  envelopes.set(url, p);
  p.catch(() => envelopes.delete(url));
  return p;
}

function sortear(lista, ultimo) {
  if (lista.length < 2) return 0;
  let i = Math.floor(Math.random() * lista.length);
  if (i === ultimo) i = (i + 1 + Math.floor(Math.random() * (lista.length - 1))) % lista.length;
  return i;
}

function el(tag, classe, attrs = {}) {
  const n = document.createElement(tag);
  if (classe) n.className = classe;
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}

function img(nome) {
  return el("img", `nz-camada nz-${nome}`, { src: `${BASE}${nome}.webp`, alt: "", "aria-hidden": "true", decoding: "async", draggable: "false" });
}

/**
 * Monta o palco com o boneco. Devolve { palco, balao, falarCard(), calar(), parar() }.
 * grande: true para a tela cheia do fim da anamnese.
 */
export function criarBoneco(lente, { grande = false } = {}) {
  const palco = el("button", `nz-palco${grande ? " nz-grande" : ""}`, { type: "button", "aria-label": `Tocar em ${lente.nome}` });
  const brilho = el("span", "nz-velas", { "aria-hidden": "true" });
  const rig = el("span", "nz-rig");
  const respira = el("span", "nz-respira");
  const cabeca = el("span", "nz-cabeca-g");
  const palpebras = el("span", "nz-palpebras", { "aria-hidden": "true" });
  palpebras.append(el("i", "nz-palp nz-palp-e"), el("i", "nz-palp nz-palp-d"));
  cabeca.append(img("cabeca"), img("queixo"), palpebras);
  respira.append(img("pernas"), img("corpo"), cabeca);
  rig.append(respira);
  palco.append(img("fundo"), brilho, rig, el("span", "nz-dor", { "aria-hidden": "true" }));

  const balao = el("p", "nz-balao", { role: "status", "aria-live": "polite" });
  balao.hidden = true;

  // Piscar em intervalos irregulares.
  let piscaT = null;
  const piscar = () => {
    if (!palco.isConnected) return;
    palco.classList.add("nz-pisca");
    setTimeout(() => palco.classList.remove("nz-pisca"), 140);
    piscaT = setTimeout(piscar, 2200 + Math.random() * 4200);
  };
  if (!calmo()) piscaT = setTimeout(piscar, 1500);

  // Inclinação 3D seguindo o dedo/mouse.
  const inclinar = (e) => {
    const r = palco.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width - 0.5) * 2;
    const y = ((e.clientY - r.top) / r.height - 0.5) * 2;
    palco.style.setProperty("--ix", (x * 7).toFixed(2));
    palco.style.setProperty("--iy", (-y * 4).toFixed(2));
  };
  if (!calmo()) {
    palco.addEventListener("pointermove", inclinar);
    palco.addEventListener("pointerleave", () => {
      palco.style.setProperty("--ix", "0");
      palco.style.setProperty("--iy", "0");
    });
  }

  // Boca: segue a curva de volume do arquivo que está tocando.
  let raf = 0;
  const pararBoca = () => {
    cancelAnimationFrame(raf);
    palco.style.setProperty("--boca", "0");
    palco.classList.remove("nz-falando");
  };
  function animarBoca(url) {
    cancelAnimationFrame(raf);
    palco.classList.add("nz-falando");
    let curva = null;
    envelope(url).then((c) => (curva = c), () => {});
    const a = tocador();
    let suave = 0;
    const passo = () => {
      let alvo = 0;
      if (curva) alvo = curva[Math.min(curva.length - 1, Math.floor(a.currentTime * QUADROS))] || 0;
      else if (!a.paused) alvo = 0.35 + 0.35 * Math.sin(a.currentTime * 22);
      suave += (alvo - suave) * 0.5;
      palco.style.setProperty("--boca", suave.toFixed(3));
      raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
  }

  // Toca uma lista de arquivos em sequência no mesmo <audio>. Precisa começar dentro do toque.
  let vez = 0;
  function tocarLista(urls) {
    const minha = ++vez;
    const a = tocador();
    let i = 0;
    const proximo = () => {
      if (minha !== vez) return;
      if (i >= urls.length) {
        pararBoca();
        return;
      }
      const url = urls[i++];
      a.onended = () => setTimeout(proximo, 120);
      a.onerror = () => setTimeout(proximo, 0);
      a.src = url;
      animarBoca(url);
      const p = a.play();
      if (p && p.catch) p.catch(() => pararBoca());
    };
    proximo();
  }

  function calar() {
    vez++;
    const a = player;
    if (a) {
      a.onended = null;
      a.pause();
    }
    pararBoca();
  }

  let balaoT = null;
  function mostrar(texto) {
    balao.textContent = `“${texto}”`;
    balao.hidden = false;
    if (!calmo()) {
      balao.classList.remove("nz-balao-entra");
      void balao.offsetWidth;
      balao.classList.add("nz-balao-entra");
    }
    clearTimeout(balaoT);
    balaoT = setTimeout(() => (balao.hidden = true), 10000);
  }

  function sequencia(urls, texto) {
    calar();
    mostrar(texto);
    if (!somLigado()) return;
    tocarLista(urls);
  }

  // Onde foi a cutucada (em % do quadro do retrato 1200×1600).
  function zona(e) {
    const r = palco.getBoundingClientRect();
    if (!r.width) return "corpo";
    const x = ((e.clientX - r.left) / r.width) * 100;
    const y = ((e.clientY - r.top) / r.height) * 100;
    const perto = (cx, cy) => Math.abs(x - cx) < 3.6 && Math.abs(y - cy) < 2.6;
    if (perto(47, 26.8)) return "olho-e";
    if (perto(56.8, 26.8)) return "olho-d";
    if (x > 33 && x < 65 && y > 7 && y < 40.5) return "cabeca";
    if (x > 33 && x < 66 && y >= 71 && y < 88) return "pe";
    if (x > 18 && x < 80 && y >= 40.5 && y < 71) return "corpo";
    return null; // fundo
  }

  let ultGemido = -1;
  let ultFala = -1;
  let reacaoT = null;
  palco.addEventListener("click", (e) => {
    // Teclado (Enter/Espaço) não tem posição: reage no corpo.
    const z = e.detail === 0 ? "corpo" : zona(e);
    if (!z) return;
    if (!calmo()) {
      palco.classList.remove("nz-ai", "nz-z-cabeca", "nz-z-corpo", "nz-z-pe", "nz-z-olho-e", "nz-z-olho-d");
      void palco.offsetWidth;
      palco.classList.add("nz-ai", `nz-z-${z}`);
      clearTimeout(reacaoT);
      reacaoT = setTimeout(() => palco.classList.remove(`nz-z-${z}`), 1400);
    }
    ultGemido = sortear(GEMIDOS, ultGemido);
    ultFala = sortear(lente.falas || [], ultFala);
    sequencia([GEMIDOS[ultGemido], FRASES[ultFala]], lente.falas[ultFala]);
  });

  // Prepara as curvas da boca depois do primeiro toque na página (economiza dados).
  addEventListener("pointerdown", () => GEMIDOS.concat(FRASES).forEach((u) => contexto() && envelope(u).catch(() => {})), { once: true, passive: true });

  return {
    palco,
    balao,
    falarCard: () => sequencia([FRASE_CARD], lente.frase_card),
    calar: () => calar(),
    parar: () => {
      calar();
      clearTimeout(piscaT);
    },
  };
}

// Vídeo da frase do card: vem da lente (lente.video / lente.video_capa), hoje Nietzsche e Aristóteles.
function videoCard(lente) {
  const v = el("video", "nz-video", { src: lente.video, poster: lente.video_capa || "", playsinline: "", "webkit-playsinline": "", preload: "metadata" });
  v.controls = false;
  return v;
}

/** "Ouvir a frase dele": abre o vídeo da lente (Nietzsche, Aristóteles) falando a frase do card, com som, por cima da página. */
export function abrirVideoFrase(lente) {
  const fundo = el("div", "nz-revela nz-video-tela", { role: "dialog", "aria-modal": "true", "aria-label": `${lente.nome} fala` });
  const caixa = el("div", "nz-video-caixa");
  const v = videoCard(lente);
  const fechar = el("button", "nz-video-fechar", { type: "button", "aria-label": "Fechar" });
  fechar.textContent = "×";
  caixa.append(v, fechar);
  fundo.append(caixa);
  const sair = () => {
    v.pause();
    fundo.classList.add("nz-revela-sai");
    setTimeout(() => fundo.remove(), calmo() ? 0 : 350);
    document.documentElement.style.overflow = "";
  };
  fechar.addEventListener("click", sair);
  fundo.addEventListener("click", (e) => e.target === fundo && sair());
  fundo.addEventListener("keydown", (e) => e.key === "Escape" && sair());
  v.addEventListener("ended", () => setTimeout(sair, 600));
  v.addEventListener("click", () => (v.paused ? v.play() : v.pause()));
  document.documentElement.style.overflow = "hidden";
  document.body.append(fundo);
  v.muted = !somLigado();
  const p = v.play();
  if (p && p.catch) p.catch(() => (v.controls = true));
  fechar.focus();
}

/** Tela cheia ao terminar a anamnese: o vídeo da lente dizendo a frase do card. */
export function abrirRevelacao(lente, { aoFechar } = {}) {
  const fundo = el("div", "nz-revela", { role: "dialog", "aria-modal": "true", "aria-label": `Sua Lente do Ciclo: ${lente.nome}` });
  const caixa = el("div", "nz-revela-caixa");
  const kicker = el("p", "nz-revela-kicker");
  kicker.textContent = "Sua Lente do Ciclo";
  const nome = el("h2", "nz-revela-nome");
  nome.textContent = lente.nome;
  const v = videoCard(lente);
  v.classList.add("nz-video-revela");
  const ouvir = el("button", "an-btn nz-revela-ouvir", { type: "button" });
  ouvir.textContent = `Ouvir ${lente.nome_curto || lente.nome}`;
  const seguir = el("button", "an-btn-2 nz-revela-seguir", { type: "button" });
  seguir.textContent = "Continuar para o meu perfil";
  const acoes = el("div", "nz-revela-acoes");
  acoes.append(ouvir, seguir);
  caixa.append(kicker, nome, v, acoes);
  fundo.append(caixa);

  const fechar = () => {
    v.pause();
    fundo.classList.add("nz-revela-sai");
    setTimeout(() => fundo.remove(), calmo() ? 0 : 350);
    document.documentElement.style.overflow = "";
    aoFechar?.();
  };
  const tocar = () => {
    v.muted = !somLigado();
    v.currentTime = 0;
    return v.play();
  };
  ouvir.addEventListener("click", () => tocar().catch(() => (v.controls = true)));
  v.addEventListener("click", () => (v.paused ? tocar().catch(() => {}) : v.pause()));
  seguir.addEventListener("click", fechar);
  fundo.addEventListener("keydown", (e) => e.key === "Escape" && fechar());

  document.documentElement.style.overflow = "hidden";
  document.body.append(fundo);
  // Tenta tocar sozinho; se o navegador bloquear som sem toque, o botão "Ouvir <nome>" resolve.
  if (somLigado()) tocar().catch(() => {});
  ouvir.focus();
}

/**
 * Vídeo que "sai da tela" (lente com video_3d: true; hoje só Popper, como teste).
 * Em vez de abrir uma janela, o vídeo nasce do retrato do card e salta em 3D por cima da página,
 * e volta para o retrato quando termina ou quando a pessoa toca no ×.
 */
export function videoSaindo(lente, origem, { legenda = "" } = {}) {
  document.querySelector(".v3d-palco")?.remove();
  const palco = el("div", "v3d-palco", { role: "dialog", "aria-label": `${lente.nome} fala` });
  const voo = el("div", "v3d-voo");
  const flutua = el("div", "v3d-flutua");
  const v = videoCard(lente);
  v.classList.add("v3d-video");
  const fechar = el("button", "nz-video-fechar v3d-fechar", { type: "button", "aria-label": "Fechar" });
  fechar.textContent = "×";
  if (legenda) {
    const leg = el("p", "v3d-legenda");
    leg.textContent = legenda;
    flutua.append(leg);
  }
  flutua.append(v, fechar);
  voo.append(flutua);
  palco.append(voo);
  document.body.append(palco);

  // Onde o vídeo termina (centro da tela) e de onde ele sai (o retrato).
  const fim = voo.getBoundingClientRect();
  const o = origem?.getBoundingClientRect?.();
  const ini = o && o.width ? o : { left: innerWidth / 2 - 40, top: innerHeight / 2 - 50, width: 80, height: 100 };
  const dx = ini.left + ini.width / 2 - (fim.left + fim.width / 2);
  const dy = ini.top + ini.height / 2 - (fim.top + fim.height / 2);
  const s = Math.min(ini.width / fim.width, ini.height / fim.height);
  const dentro = `translate3d(${dx}px,${dy}px,0) scale(${s}) rotateX(0deg)`;
  const quadros = [
    { transform: dentro, opacity: 0.4, filter: "drop-shadow(0 0 0 rgba(0,0,0,0))" },
    { transform: `translate3d(${dx * 0.45}px,${dy * 0.45}px,180px) scale(${(s + 1) / 2}) rotateX(42deg) rotateY(-14deg)`, opacity: 1, offset: 0.45 },
    { transform: "translate3d(0,0,260px) scale(1.04) rotateX(-8deg) rotateY(6deg)", offset: 0.8 },
    { transform: "translate3d(0,0,200px) scale(1) rotateX(4deg) rotateY(-3deg)", opacity: 1, filter: "drop-shadow(0 40px 40px rgba(0,0,0,.65))" },
  ];
  const dur = calmo() ? 1 : 1150;
  origem?.classList.add("v3d-vazio");
  const ida = voo.animate(quadros, { duration: dur, easing: "cubic-bezier(.35,.55,.3,1)", fill: "both" });

  let saindo = false;
  const sair = () => {
    if (saindo) return;
    saindo = true;
    v.pause();
    // Volta pelo mesmo caminho, um pouco mais rápido, e entra de novo no retrato.
    ida.reverse();
    if (!calmo()) ida.updatePlaybackRate(-1.4);
    ida.onfinish = () => {
      palco.remove();
      origem?.classList.remove("v3d-vazio");
    };
  };
  fechar.addEventListener("click", sair);
  palco.addEventListener("click", (e) => e.target === palco && sair());
  palco.addEventListener("keydown", (e) => e.key === "Escape" && sair());
  v.addEventListener("ended", () => setTimeout(sair, 500));
  v.addEventListener("click", () => (v.paused ? v.play().catch(() => {}) : v.pause()));
  v.muted = !somLigado();
  const p = v.play();
  if (p && p.catch) p.catch(() => (v.controls = true));
  fechar.focus({ preventScroll: true });
  return { sair };
}
