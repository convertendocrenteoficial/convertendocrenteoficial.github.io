// Nietzsche em pé, animado (Meu Perfil e fim da anamnese).
// Boneco em camadas recortadas do retrato (assets/nietzsche): fundo, corpo, cabeça e queixo.
// Parado ele respira, balança, olha para os lados e pisca; a boca acompanha a voz gravada pelo vivek.
// Ao toque: um dos 5 gemidos e uma das 5 falas, sorteados (nunca o mesmo duas vezes seguidas).
// Áudio por Web Audio (para a boca seguir o volume); respeita o botão de som (cc-som).

import { somLigado } from "./sons.js";
import { calmo } from "./perfil-dados.js";

const BASE = "assets/nietzsche/";
const GEMIDOS = [1, 2, 3, 4, 5].map((n) => `${BASE}gemido-${n}.mp3`);
// frase-N.mp3 segue a ordem de lente.falas (1 = "Deus está morto." … 5 = "As convicções…").
const FRASES = [1, 2, 3, 4, 5].map((n) => `${BASE}frase-${n}.mp3`);
const FRASE_CARD = `${BASE}frase-card.mp3`;

let ctx = null;
const buffers = new Map();

function audio() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

async function carregar(url) {
  if (buffers.has(url)) return buffers.get(url);
  const p = fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.arrayBuffer();
    })
    .then((b) => new Promise((ok, erro) => audio().decodeAudioData(b, ok, erro)));
  buffers.set(url, p);
  p.catch(() => buffers.delete(url));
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
 * Monta o palco com o boneco. Devolve { palco, balao, falarCard(), parar() }.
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
  respira.append(img("corpo"), cabeca);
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

  // Boca: segue o volume da voz.
  let fonte = null;
  let raf = 0;
  const pararBoca = () => {
    cancelAnimationFrame(raf);
    palco.style.setProperty("--boca", "0");
    palco.classList.remove("nz-falando");
  };

  function tocarBuffer(buf) {
    const c = audio();
    return new Promise((fim) => {
      const src = c.createBufferSource();
      src.buffer = buf;
      const an = c.createAnalyser();
      an.fftSize = 1024;
      const g = c.createGain();
      g.gain.value = 1;
      src.connect(an).connect(g).connect(c.destination);
      const dados = new Uint8Array(an.fftSize);
      let suave = 0;
      const passo = () => {
        an.getByteTimeDomainData(dados);
        let s = 0;
        for (let i = 0; i < dados.length; i++) {
          const v = (dados[i] - 128) / 128;
          s += v * v;
        }
        const rms = Math.sqrt(s / dados.length);
        const alvo = Math.min(1, Math.max(0, (rms - 0.02) * 6));
        suave += (alvo - suave) * 0.45;
        palco.style.setProperty("--boca", suave.toFixed(3));
        raf = requestAnimationFrame(passo);
      };
      src.onended = () => {
        pararBoca();
        fim();
      };
      fonte = src;
      palco.classList.add("nz-falando");
      src.start();
      raf = requestAnimationFrame(passo);
    });
  }

  function calar() {
    try {
      fonte?.stop();
    } catch (_) {}
    fonte = null;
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

  function doer() {
    if (calmo()) return;
    palco.classList.remove("nz-ai");
    void palco.offsetWidth;
    palco.classList.add("nz-ai");
  }

  // Sequência: [gemido opcional] e depois a fala. Cada nova chamada interrompe a anterior.
  let vez = 0;
  async function sequencia(urls, texto) {
    const minha = ++vez;
    calar();
    mostrar(texto);
    if (!somLigado()) return;
    const c = audio();
    if (!c) return;
    if (c.state === "suspended") c.resume().catch(() => {});
    for (const u of urls) {
      let buf;
      try {
        buf = await carregar(u);
      } catch (_) {
        return;
      }
      if (minha !== vez) return;
      await tocarBuffer(buf);
      if (minha !== vez) return;
      await new Promise((r) => setTimeout(r, 120));
    }
  }

  let ultGemido = -1;
  let ultFala = -1;
  palco.addEventListener("click", () => {
    audio()?.resume?.().catch(() => {});
    doer();
    ultGemido = sortear(GEMIDOS, ultGemido);
    ultFala = sortear(lente.falas || [], ultFala);
    sequencia([GEMIDOS[ultGemido], FRASES[ultFala]], lente.falas[ultFala]);
  });

  // Pré-carrega os áudios só depois do primeiro toque na página (economiza dados).
  addEventListener("pointerdown", () => GEMIDOS.concat(FRASES).forEach((u) => audio() && carregar(u).catch(() => {})), { once: true, passive: true });

  return {
    palco,
    balao,
    falarCard: () => sequencia([FRASE_CARD], lente.frase_card),
    parar: () => {
      vez++;
      calar();
      clearTimeout(piscaT);
    },
  };
}

/** Tela cheia ao terminar a anamnese: Nietzsche aparece e diz a frase do card. */
export function abrirRevelacao(lente, { aoFechar } = {}) {
  const fundo = el("div", "nz-revela", { role: "dialog", "aria-modal": "true", "aria-label": `Sua Lente do Ciclo: ${lente.nome}` });
  const caixa = el("div", "nz-revela-caixa");
  const kicker = el("p", "nz-revela-kicker");
  kicker.textContent = "Sua Lente do Ciclo";
  const nome = el("h2", "nz-revela-nome");
  nome.textContent = lente.nome;
  const b = criarBoneco(lente, { grande: true });
  const ouvir = el("button", "an-btn nz-revela-ouvir", { type: "button" });
  ouvir.textContent = "Ouvir Nietzsche";
  const seguir = el("button", "an-btn-2 nz-revela-seguir", { type: "button" });
  seguir.textContent = "Continuar para o meu perfil";
  const acoes = el("div", "nz-revela-acoes");
  acoes.append(ouvir, seguir);
  caixa.append(kicker, nome, b.palco, b.balao, acoes);
  fundo.append(caixa);

  const fechar = () => {
    b.parar();
    fundo.classList.add("nz-revela-sai");
    setTimeout(() => fundo.remove(), calmo() ? 0 : 350);
    document.documentElement.style.overflow = "";
    aoFechar?.();
  };
  ouvir.addEventListener("click", () => {
    audio()?.resume?.().catch(() => {});
    b.falarCard();
  });
  seguir.addEventListener("click", fechar);
  fundo.addEventListener("keydown", (e) => e.key === "Escape" && fechar());

  document.documentElement.style.overflow = "hidden";
  document.body.append(fundo);
  // Tenta falar sozinho; se o navegador bloquear o som sem toque, o botão "Ouvir Nietzsche" resolve.
  const c = audio();
  if (c && somLigado()) {
    c.resume().then(() => c.state === "running" && b.falarCard(), () => {});
  }
  ouvir.focus();
}
