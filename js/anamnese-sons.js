// Motor sonoro da Anamnese: trilha ambiente que evolui por etapa e efeitos próprios, tudo sintetizado
// na hora (Web Audio, sem arquivos). Usa o mesmo contexto, volume geral e botão "Som" de js/sons.js.
//
// Regras de áudio:
// - Nada soa antes de um toque real (exigência do Safari no iPhone). A trilha fica "pedida" e só começa
//   quando o contexto destrava no primeiro toque.
// - "Som" desligado: os efeitos calam na hora e a trilha some em 0,5 s, sem estalo.
// - Aba ou app em segundo plano: tudo cala e o contexto é suspenso; na volta, a trilha recomeça com fade.
// Tudo está em Ré maior pentatônica (ré, mi, fá#, lá, si): qualquer efeito combina com qualquer acorde.

import { audio, somLigado } from "./sons.js";

const GANHO_TRILHA = 0.075; // teto do volume da trilha (nunca passar de 0.08)
const ENTRADA = 1.2;
const SAIDA = 0.5;
const PASSO = 0.5; // segundos por nota do arpejo
const PASSOS_POR_ACORDE = 16;

const N = {
  B2: 123.47, D3: 146.83, E3: 164.81, Fs3: 185, G3: 196, A3: 220, B3: 246.94, D4: 293.66, E4: 329.63, Fs4: 369.99,
  G4: 392, A4: 440, B4: 493.88, D5: 587.33, E5: 659.25, Fs5: 739.99, A5: 880, B5: 987.77, D6: 1174.66, Fs6: 1479.98, A6: 1760,
};

// Clima de cada etapa: dois acordes que se alternam, arpejo (null = pausa), brilho do filtro (Hz) e pulso.
const CALMO = {
  acordes: [[N.D3, N.A3, N.D4, N.E4], [N.B2, N.Fs3, N.B3, N.D4]],
  arpejo: [N.D4, null, null, N.A4, null, null, N.E4, null, null, null, N.Fs4, null, null, N.A3, null, null],
  filtro: 900,
};
const CLIMAS = [
  CALMO, // convite
  CALMO, // 1 · Ritmo: calmo e curioso
  {
    // 2 · Hábitos: a nona e a sexta abrem o acorde
    acordes: [[N.D3, N.A3, N.E4, N.Fs4, N.B4], [N.G3, N.D4, N.Fs4, N.B4]],
    arpejo: [N.D4, null, N.A4, null, N.B4, null, N.Fs4, null, null, N.E4, null, N.A4, null, null, N.D5, null],
    filtro: 1050,
  },
  {
    // 3 · Calibração: base menor e um pulso discreto de foco
    acordes: [[N.B2, N.Fs3, N.B3, N.E4], [N.E3, N.B3, N.D4, N.Fs4]],
    arpejo: [N.B3, null, N.Fs4, null, N.E4, null, N.Fs4, null, N.B3, null, N.D4, null, N.E4, null, null, null],
    filtro: 1150,
    pulso: true,
  },
  {
    // 4 · Compromisso: resolução luminosa
    acordes: [[N.D3, N.A3, N.Fs4, N.A4, N.D5], [N.G3, N.D4, N.G4, N.B4]],
    arpejo: [N.D4, N.Fs4, N.A4, null, N.D5, null, N.A4, null, N.D4, N.Fs4, N.B4, null, N.A4, null, N.Fs4, null],
    filtro: 1400,
  },
];

/* ---------- saída ---------- */
let bus = null; // { ctx, saida, efeitos }
let houveToque = false;

function abrir() {
  const a = audio();
  if (!a) return null;
  if (!bus) {
    const efeitos = a.ctx.createGain();
    efeitos.gain.value = somLigado() ? 1 : 0;
    efeitos.connect(a.saida);
    bus = { ctx: a.ctx, saida: a.saida, efeitos };
    a.ctx.addEventListener("statechange", tentarTrilha);
  }
  return bus;
}

function nota(b, { freq, ate = null, tipo = "sine", ini = 0, dur = 0.2, vol = 0.05, ataque = 0.004, destino = b.efeitos }) {
  const t = b.ctx.currentTime + ini;
  const o = b.ctx.createOscillator();
  const g = b.ctx.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(freq, t);
  if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + ataque);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(destino);
  o.start(t);
  o.stop(t + dur + 0.03);
}

// Marimba: fundamental + parcial 4x bem curta.
function marimba(b, freq, { ini = 0, vol = 0.06, dur = 0.42, destino } = {}) {
  nota(b, { freq, ini, dur, vol, ataque: 0.004, destino });
  nota(b, { freq: freq * 4, ini, dur: dur * 0.22, vol: vol * 0.2, ataque: 0.002, destino });
}

let ruido = null;
function brisa(b, { ini = 0, dur = 0.3, vol = 0.02, de = 800, ate = 2600 }) {
  if (!ruido) {
    ruido = b.ctx.createBuffer(1, b.ctx.sampleRate, b.ctx.sampleRate);
    const d = ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = b.ctx.currentTime + ini;
  const s = b.ctx.createBufferSource();
  s.buffer = ruido;
  const f = b.ctx.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 0.7;
  f.frequency.setValueAtTime(de, t);
  f.frequency.exponentialRampToValueAtTime(ate, t + dur);
  const g = b.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.5);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(b.efeitos);
  s.start(t);
  s.stop(t + dur + 0.02);
}

/* ---------- efeitos ---------- */
function soar(fazer) {
  if (!somLigado() || document.hidden) return;
  const b = abrir();
  if (!b || b.ctx.state === "closed") return;
  if (b.ctx.state !== "running") b.ctx.resume().catch(() => {});
  try {
    fazer(b);
  } catch (_) {}
}

/** Abertura do ritual: acorde curto com brilho. */
export function somInicioRitual() {
  soar((b) => {
    [N.D4, N.A4, N.D5, N.Fs5].forEach((f, i) => marimba(b, f, { ini: i * 0.07, vol: 0.05, dur: 0.9 }));
    [N.D6, N.A6].forEach((freq, i) => nota(b, { freq, ini: 0.3 + i * 0.09, dur: 0.5, vol: 0.012, ataque: 0.01 }));
    brisa(b, { dur: 0.6, vol: 0.02, de: 500, ate: 2800 });
  });
}

const ESCADA = [N.D4, N.E4, N.Fs4, N.A4, N.B4, N.D5, N.E5];
/** Toque de marimba ao escolher; sobe um degrau a cada opção. */
export function somOpcao(indice = 0) {
  soar((b) => marimba(b, ESCADA[Math.max(0, Math.min(ESCADA.length - 1, indice))], { vol: 0.08, dur: 0.34 }));
}

let ultimaEscala = 0;
/** Micro-clique cristalino do controle deslizante (0 a 100); no máximo um a cada 50 ms. */
export function somEscala(valorPercentual = 0) {
  const agora = performance.now();
  if (agora - ultimaEscala < 50) return;
  ultimaEscala = agora;
  const p = Math.max(0, Math.min(100, valorPercentual)) / 100;
  soar((b) => {
    const freq = 700 * 2 ** (p * 1.3);
    nota(b, { freq, dur: 0.06, vol: 0.045, ataque: 0.002 });
    nota(b, { freq: freq * 2.76, dur: 0.03, vol: 0.012, ataque: 0.002 });
  });
}

export function somAvancar() {
  soar((b) => {
    marimba(b, N.A4, { vol: 0.055, dur: 0.24 });
    marimba(b, N.D5, { ini: 0.085, vol: 0.055, dur: 0.36 });
    brisa(b, { dur: 0.26, vol: 0.016, de: 900, ate: 3000 });
  });
}

export function somVoltar() {
  soar((b) => nota(b, { freq: N.A4, ate: N.D4, dur: 0.24, vol: 0.05, ataque: 0.012 }));
}

const MOTIVOS = [
  [N.D4, N.Fs4, N.A4],
  [N.Fs4, N.A4, N.D5],
  [N.A4, N.D5, N.Fs5],
  [N.D5, N.Fs5, N.A5],
];
/** Três notas que sobem ao fechar uma etapa; mais agudas e brilhantes da 1 à 4. */
export function somEtapaConcluida(numeroEtapa = 1) {
  const n = Math.max(1, Math.min(4, numeroEtapa));
  soar((b) => {
    MOTIVOS[n - 1].forEach((f, i) => marimba(b, f, { ini: i * 0.11, vol: 0.06, dur: 0.6 + i * 0.12 }));
    for (let i = 0; i < n; i++) nota(b, { freq: [N.D6, N.Fs6, N.A6, N.D6 * 2][i], ini: 0.36 + i * 0.06, dur: 0.3, vol: 0.009, ataque: 0.005 });
  });
}

/** Trava de cofre: grave e confortável. */
export function somTravaPrivada() {
  soar((b) => {
    nota(b, { freq: 1900, tipo: "triangle", dur: 0.025, vol: 0.03, ataque: 0.002 });
    nota(b, { freq: 190, ate: 92, dur: 0.18, vol: 0.09, ini: 0.025 });
    nota(b, { freq: 1300, tipo: "triangle", dur: 0.03, vol: 0.022, ini: 0.12, ataque: 0.002 });
    nota(b, { freq: N.D4, dur: 0.32, vol: 0.025, ini: 0.13, ataque: 0.02 });
  });
}

/** Entrega do dossiê: crescendo, acorde cheio e cintilação. Cabe em ~1,3 s, antes da troca de página. */
export function somRevelacaoDossie() {
  soar((b) => {
    brisa(b, { dur: 0.4, vol: 0.035, de: 300, ate: 3200 });
    nota(b, { freq: N.D3, ate: N.A3, dur: 0.34, vol: 0.05, ataque: 0.26 });
    [N.D3, N.A3, N.D4, N.Fs4, N.A4, N.D5].forEach((freq, i) => {
      nota(b, { freq, ini: 0.28 + i * 0.012, dur: 1.15, vol: 0.036, ataque: 0.02 });
      if (i > 1) marimba(b, freq, { ini: 0.28 + i * 0.03, vol: 0.03, dur: 0.8 });
    });
    [N.D6, N.Fs6, N.A6, N.D6 * 2].forEach((freq, i) => nota(b, { freq, ini: 0.46 + i * 0.075, dur: 0.4, vol: 0.011, ataque: 0.005 }));
  });
}

/* ---------- trilha ambiente ---------- */
let pedida = false; // a tela quer trilha
let etapaAtual = 0;
let trilha = null; // a que está tocando agora
let relogio = 0;

function acorde(b, t, freqs, ini) {
  const dur = PASSOS_POR_ACORDE * PASSO;
  const g = b.ctx.createGain();
  const quando = b.ctx.currentTime + ini;
  g.gain.setValueAtTime(0.0001, quando);
  g.gain.linearRampToValueAtTime(1, quando + 1.6);
  g.gain.setValueAtTime(1, quando + dur - 0.6);
  g.gain.linearRampToValueAtTime(0.0001, quando + dur + 1.8);
  g.connect(t.filtro);
  freqs.forEach((f, i) => {
    for (const desafina of [-5, 5]) {
      const o = b.ctx.createOscillator();
      const v = b.ctx.createGain();
      o.type = i === 0 ? "sine" : "triangle";
      o.frequency.value = f;
      o.detune.value = desafina;
      v.gain.value = i === 0 ? 0.13 : 0.085;
      o.connect(v).connect(g);
      o.start(quando);
      o.stop(quando + dur + 1.9);
    }
  });
  t.acorde = g;
}

// Agenda um pouco à frente do relógio do áudio: o ritmo não depende da precisão do setInterval.
function agendar() {
  const b = bus;
  const t = trilha;
  if (!b || !t || b.ctx.state !== "running") return;
  const agora = b.ctx.currentTime;
  if (t.proximo < agora) t.proximo = agora + 0.05;
  while (t.proximo < agora + 0.6) {
    const c = CLIMAS[etapaAtual];
    const ini = t.proximo - agora;
    if (t.passo % PASSOS_POR_ACORDE === 0) acorde(b, t, c.acordes[(t.passo / PASSOS_POR_ACORDE) % c.acordes.length], ini);
    const f = c.arpejo[t.passo % c.arpejo.length];
    if (f) marimba(b, f, { ini, vol: 0.34, dur: 1.1, destino: t.filtro });
    if (c.pulso && t.passo % 2 === 0) nota(b, { freq: N.B2, ate: N.B2 * 0.8, ini, dur: 0.26, vol: 0.3, ataque: 0.012, destino: t.filtro });
    t.proximo += PASSO;
    t.passo++;
  }
}

function tentarTrilha() {
  if (trilha || !pedida || !houveToque || !somLigado() || document.hidden) return;
  const b = abrir();
  if (!b || b.ctx.state !== "running") return; // o "statechange" chama de novo quando destravar
  const saida = b.ctx.createGain();
  const filtro = b.ctx.createBiquadFilter();
  filtro.type = "lowpass";
  filtro.frequency.value = CLIMAS[etapaAtual].filtro;
  filtro.Q.value = 0.5;
  filtro.connect(saida).connect(b.saida);
  const agora = b.ctx.currentTime;
  saida.gain.setValueAtTime(0.0001, agora);
  saida.gain.linearRampToValueAtTime(GANHO_TRILHA, agora + ENTRADA);
  trilha = { saida, filtro, proximo: agora + 0.05, passo: 0, acorde: null };
  agendar();
  relogio = setInterval(agendar, 150);
}

function calarTrilha(segundos) {
  if (!trilha) return;
  const t = trilha;
  trilha = null;
  clearInterval(relogio);
  const agora = bus.ctx.currentTime;
  const g = t.saida.gain;
  const v = g.value;
  g.cancelScheduledValues(agora);
  g.setValueAtTime(v, agora);
  // Queda exponencial: some quase toda logo no início e termina limpa, sem estalo.
  g.setTargetAtTime(0, agora, segundos / 6);
  setTimeout(() => t.saida.disconnect(), segundos * 1000 + 80);
}

/** Pede a trilha. Se ainda não houve toque na página, ela espera o primeiro. */
export function iniciarTrilha(etapa = 0) {
  pedida = true;
  etapaTrilha(etapa);
  tentarTrilha();
}

/** Muda o clima: o acorde atual se dissolve e o da etapa nova entra no próximo tempo. */
export function etapaTrilha(etapa) {
  const n = Math.max(0, Math.min(CLIMAS.length - 1, etapa));
  const mudou = CLIMAS[n] !== CLIMAS[etapaAtual];
  etapaAtual = n;
  if (!trilha || !mudou) return;
  const agora = bus.ctx.currentTime;
  if (trilha.acorde) {
    const g = trilha.acorde.gain;
    const v = g.value;
    g.cancelScheduledValues(agora);
    g.setValueAtTime(v, agora);
    g.setTargetAtTime(0, agora, 0.6);
  }
  trilha.filtro.frequency.setTargetAtTime(CLIMAS[n].filtro, agora, 0.8);
  trilha.passo = 0;
}

/** Fim da trilha (saída da Anamnese ou cerimônia final). */
export function pararTrilha(segundos = SAIDA) {
  pedida = false;
  calarTrilha(segundos);
}

/* ---------- toque, botão "Som" e segundo plano ---------- */
for (const ev of ["pointerdown", "touchend", "click", "keydown"]) {
  addEventListener(
    ev,
    () => {
      houveToque = true;
      if (pedida && !trilha && somLigado()) {
        abrir();
        tentarTrilha();
      }
    },
    { capture: true, passive: true }
  );
}

addEventListener("cc-som", (e) => {
  if (bus) {
    const g = bus.efeitos.gain;
    g.cancelScheduledValues(bus.ctx.currentTime);
    g.setTargetAtTime(e.detail ? 1 : 0, bus.ctx.currentTime, 0.008);
  }
  if (e.detail) tentarTrilha();
  else calarTrilha(SAIDA);
});

document.addEventListener("visibilitychange", () => {
  if (!bus) return;
  if (document.hidden) {
    calarTrilha(0.12);
    setTimeout(() => document.hidden && bus.ctx.state === "running" && bus.ctx.suspend().catch(() => {}), 150);
  } else {
    bus.ctx.resume().then(tentarTrilha, () => {}); // se o iPhone recusar, o próximo toque destrava
  }
});
addEventListener("pagehide", () => calarTrilha(0.05));
