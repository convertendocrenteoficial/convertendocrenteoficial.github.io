// Motor sonoro da Anamnese: música de fundo (js/musica-fundo.js) e efeitos próprios, sintetizados na hora.
// Se o arquivo da música faltar, toca a trilha acústica sintetizada daqui, que evolui por etapa. Usa o mesmo contexto, volume geral e botão "Som" de js/sons.js.
//
// Regras de áudio:
// - Nada soa antes de um toque real (exigência do Safari no iPhone). A trilha fica "pedida" e só começa
//   quando o contexto destrava no primeiro toque.
// - "Som" desligado: os efeitos calam na hora e a trilha some em 0,5 s, sem estalo.
// - A trilha é só corda, martelo e madeira: toda nota nasce de um toque e decai sozinha. Nada de som contínuo,
//   vibrato ou filtro ressonante (lembram sopro e órgão), e nunca mais de VOZES notas ao mesmo tempo.
// - Aba ou app em segundo plano: tudo cala e o contexto é suspenso; na volta, a trilha recomeça com fade.
// A trilha sintetizada está em Ré maior pentatônica, e os efeitos são escritos no mesmo tom. A música em arquivo está em
// Mi maior: enquanto é ela que vale, os efeitos sobem um tom (TOM_DO_ARQUIVO). Ao trocar a música, ajuste esse valor.

import { audio, somLigado } from "./sons.js";
import { tocarMusicaDaAnamnese } from "./musica-fundo.js";

const GANHO_TRILHA = 0.075; // teto do volume da trilha (nunca passar de 0.08)
const ENTRADA = 1.2;
const SAIDA = 0.5;
const TOM_DO_ARQUIVO = 2 ** (2 / 12); // de ré para mi
const VOZES = 3; // máximo de notas da trilha soando juntas
const PASSOS_POR_COMPASSO = 8;

const N = {
  D2: 73.42, G2: 98, A2: 110, B2: 123.47, D3: 146.83, E3: 164.81, Fs3: 185, G3: 196, A3: 220, B3: 246.94, D4: 293.66, E4: 329.63, Fs4: 369.99,
  G4: 392, A4: 440, B4: 493.88, D5: 587.33, E5: 659.25, Fs5: 739.99, G5: 783.99, A5: 880, B5: 987.77, D6: 1174.66, Fs6: 1479.98, A6: 1760,
};

// Clima de cada etapa: duração do passo (s) e 4 compassos de 8 passos. Cada nota é [passo, instrumento, nota, força];
// o que não está escrito é silêncio, e ele faz parte do arranjo. Notas em ordem de passo.
const CALMO = {
  passo: 0.56,
  compassos: [
    [[0, "piano", N.D3, 0.9], [2, "violao", N.A3, 0.8], [3, "violao", N.D4, 0.85], [5, "violao", N.Fs4, 0.75]],
    [[2, "violao", N.E4, 0.7], [4, "violao", N.A3, 0.65]],
    [[0, "piano", N.B2, 0.9], [2, "violao", N.Fs3, 0.8], [3, "violao", N.B3, 0.8], [5, "violao", N.D4, 0.75]],
    [[1, "piano", N.A3, 0.6], [4, "violao", N.E4, 0.65]],
  ],
};
const CLIMAS = [
  CALMO, // convite
  CALMO, // 1 · Ritmo: violão lento e piano bem espaçado
  {
    // 2 · Hábitos: entra o contrabaixo na cabeça do compasso
    passo: 0.5,
    compassos: [
      [[0, "baixo", N.D2, 0.9], [1, "violao", N.A3, 0.8], [2, "violao", N.E4, 0.75], [3, "violao", N.Fs4, 0.85]],
      [[0, "baixo", N.B2, 0.75], [1, "violao", N.Fs3, 0.8], [2, "violao", N.B3, 0.75], [3, "violao", N.D4, 0.85], [6, "piano", N.Fs3, 0.6]],
      [[0, "baixo", N.G2, 0.85], [1, "violao", N.B3, 0.8], [2, "violao", N.D4, 0.75], [3, "violao", N.Fs4, 0.85], [6, "violao", N.B4, 0.6]],
      [[0, "baixo", N.A2, 0.8], [2, "piano", N.E3, 0.65], [4, "violao", N.A3, 0.7]],
    ],
  },
  {
    // 3 · Calibração: dedilhado mais rítmico, com toques de kalimba
    passo: 0.4,
    compassos: [
      [[0, "baixo", N.B2, 0.8], [0, "violao", N.Fs3, 0.8], [2, "violao", N.B3, 0.75], [3, "violao", N.D4, 0.7], [4, "violao", N.Fs4, 0.85], [6, "violao", N.B3, 0.65]],
      [[0, "baixo", N.G2, 0.8], [0, "violao", N.D4, 0.75], [2, "violao", N.B3, 0.7], [4, "violao", N.E4, 0.8], [6, "kalimba", N.Fs5, 0.8]],
      [[0, "baixo", N.B2, 0.8], [0, "violao", N.Fs3, 0.8], [2, "violao", N.B3, 0.75], [3, "violao", N.D4, 0.7], [4, "violao", N.Fs4, 0.85], [6, "violao", N.D4, 0.65]],
      [[0, "baixo", N.A2, 0.8], [0, "violao", N.E4, 0.7], [2, "violao", N.A3, 0.65], [4, "kalimba", N.B5, 0.65]],
    ],
  },
  {
    // 4 · Compromisso: acordes abertos, rasgados devagar com o polegar, e piano
    passo: 0.56,
    compassos: [
      [[0, "violao", N.D3, 0.8], [0.14, "violao", N.A3, 0.7], [0.28, "violao", N.Fs4, 0.8], [4, "piano", N.D4, 0.65]],
      [[0, "violao", N.G2, 0.8], [0.14, "violao", N.D4, 0.7], [0.28, "violao", N.B4, 0.7], [4, "piano", N.G3, 0.7]],
      [[0, "violao", N.B2, 0.8], [0.14, "violao", N.Fs3, 0.7], [0.28, "violao", N.D4, 0.8], [4, "piano", N.A3, 0.65], [6, "violao", N.Fs4, 0.6]],
      [[0, "violao", N.D3, 0.8], [0.14, "violao", N.A3, 0.7], [0.28, "violao", N.E4, 0.75], [3, "piano", N.D3, 0.7]],
    ],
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
  const tom = semArquivo ? 1 : TOM_DO_ARQUIVO;
  const o = b.ctx.createOscillator();
  const g = b.ctx.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(freq * tom, t);
  if (ate) o.frequency.exponentialRampToValueAtTime(ate * tom, t + dur);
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
    [N.D4, N.A4, N.D5, N.A5].forEach((f, i) => marimba(b, f, { ini: i * 0.07, vol: 0.05, dur: 0.9 }));
    [N.D6, N.A6].forEach((freq, i) => nota(b, { freq, ini: 0.3 + i * 0.09, dur: 0.5, vol: 0.012, ataque: 0.01 }));
    brisa(b, { dur: 0.6, vol: 0.02, de: 500, ate: 2800 });
  });
}

const ESCADA = [N.D4, N.E4, N.G4, N.A4, N.D5, N.E5, N.G5];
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
  [N.D4, N.G4, N.A4],
  [N.G4, N.A4, N.D5],
  [N.A4, N.D5, N.E5],
  [N.D5, N.E5, N.A5],
];
/** Três notas que sobem ao fechar uma etapa; mais agudas e brilhantes da 1 à 4. */
export function somEtapaConcluida(numeroEtapa = 1) {
  const n = Math.max(1, Math.min(4, numeroEtapa));
  soar((b) => {
    MOTIVOS[n - 1].forEach((f, i) => marimba(b, f, { ini: i * 0.11, vol: 0.06, dur: 0.6 + i * 0.12 }));
    for (let i = 0; i < n; i++) nota(b, { freq: [N.D6, N.A6, N.D6 * 2, N.A6 * 2][i], ini: 0.36 + i * 0.06, dur: 0.3, vol: 0.009, ataque: 0.005 });
  });
}

/** Passagem de bloco: o ar sobe, e um ré grave com a quinta pousa quando o número do bloco aparece. */
export function somPassagemDeBloco() {
  if (!somLigado()) return;
  musica?.abaixar(0.7);
  soar((b) => {
    brisa(b, { dur: 0.5, vol: 0.035, de: 260, ate: 2400 });
    nota(b, { freq: N.D2 * 2, ate: N.D2, ini: 0.3, dur: 0.75, vol: 0.09, ataque: 0.02 });
    [N.D3, N.A3, N.D4].forEach((freq, i) => marimba(b, freq, { ini: 0.32 + i * 0.03, vol: 0.05, dur: 1 }));
    brisa(b, { ini: 0.75, dur: 0.45, vol: 0.018, de: 2600, ate: 500 });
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

/* ---------- instrumentos da trilha ---------- */
// Cada nota é calculada uma vez e guardada: soma de harmônicos que decaem sozinhos, os agudos antes dos graves,
// como numa corda ou lâmina de verdade. Parcial: [múltiplo da nota, volume, tempo de queda em s].
// "toque" é o ruído mínimo do dedo ou do feltro no ataque. "corte" é o passa-baixas do instrumento, em Hz.
const INSTRUMENTOS = {
  // Corda de nylon puxada a 1/4 do comprimento.
  violao: {
    dur: 2.4, ataque: 0.008, toque: 0.05, corte: 1200, vol: 0.62,
    parciais: [1, 2, 3, 5, 6, 7].map((n) => [n * Math.sqrt(1 + 0.00005 * n * n), Math.abs(Math.sin((n * Math.PI) / 4)) / n ** 1.5, 0.62 / (1 + 0.3 * (n - 1))]),
  },
  piano: { dur: 2.8, ataque: 0.016, toque: 0.015, corte: 900, vol: 0.55, parciais: [[1, 0.75, 0.8], [1, 0.25, 0.25], [2, 0.09, 0.4]] },
  kalimba: { dur: 1.5, ataque: 0.004, toque: 0.02, corte: 3200, vol: 0.16, parciais: [[1, 1, 0.36], [5.4, 0.07, 0.04]] },
  baixo: { dur: 0.85, ataque: 0.01, toque: 0, corte: 250, vol: 0.8, parciais: [[1, 1, 0.2], [2, 0.45, 0.13], [3, 0.12, 0.07]] },
};
const TAXA = 24000; // basta: nada na trilha passa de ~5 kHz
const notasProntas = new Map();

function amostra(b, nome, freq) {
  const chave = nome + freq;
  if (notasProntas.has(chave)) return notasProntas.get(chave);
  const { dur, ataque, toque, parciais } = INSTRUMENTOS[nome];
  const total = Math.floor(dur * TAXA);
  const buf = b.ctx.createBuffer(1, total, TAXA);
  const d = buf.getChannelData(0);
  for (const [mult, vol, queda] of parciais) {
    // Senoide amortecida por recorrência: uma conta por amostra, leve no celular.
    const w = (2 * Math.PI * freq * mult) / TAXA;
    const r = Math.exp(-1 / (queda * TAXA));
    const k = 2 * r * Math.cos(w);
    let antes = 0;
    let atual = vol * r * Math.sin(w);
    for (let i = 1; i < total; i++) {
      d[i] += atual;
      const prox = k * atual - r * r * antes;
      antes = atual;
      atual = prox;
    }
  }
  const subida = ataque * TAXA;
  const fim = 0.06 * TAXA;
  let liso = 0;
  let pico = 0;
  for (let i = 0; i < total; i++) {
    liso += 0.25 * (Math.random() * 2 - 1 - liso);
    d[i] += toque * liso * Math.exp(-i / (0.006 * TAXA));
    if (i < subida) d[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / subida);
    if (total - i < fim) d[i] *= (total - 1 - i) / fim;
    pico = Math.max(pico, Math.abs(d[i]));
  }
  for (let i = 0; i < total; i++) d[i] /= pico;
  notasProntas.set(chave, buf);
  return buf;
}

// Toca uma nota da trilha. Se já há VOZES notas soando, a mais antiga é abafada, como o dedo que solta a corda.
function dedilhar(b, t, nome, freq, forca, quando) {
  const { dur, vol } = INSTRUMENTOS[nome];
  t.vozes = t.vozes.filter((v) => v.fim > quando);
  while (t.vozes.length >= VOZES) t.vozes.shift().mao.gain.setTargetAtTime(0, quando, 0.03);
  const s = b.ctx.createBufferSource();
  s.buffer = amostra(b, nome, freq);
  const mao = b.ctx.createGain();
  mao.gain.value = vol * forca * (0.92 + Math.random() * 0.16); // nenhum toque sai idêntico ao outro
  s.connect(mao).connect(t.canais[nome]);
  s.onended = () => mao.disconnect();
  s.start(quando);
  t.vozes.push({ mao, fim: quando + dur });
}

/* ---------- trilha ambiente ---------- */
let pedida = false; // a tela quer trilha
let musica = null; // a música em arquivo
let semArquivo = false; // ela não carregou: vale a trilha sintetizada
let etapaAtual = 0;
let trilha = null; // a que está tocando agora
let relogio = 0;

// Agenda um pouco à frente do relógio do áudio: o ritmo não depende da precisão do setInterval.
function agendar() {
  const b = bus;
  const t = trilha;
  if (!b || !t || b.ctx.state !== "running") return;
  const agora = b.ctx.currentTime;
  for (;;) {
    const { passo, compassos } = CLIMAS[etapaAtual];
    const compasso = compassos[t.compasso % compassos.length];
    if (t.indice >= compasso.length) {
      t.inicio += PASSOS_POR_COMPASSO * passo;
      t.compasso++;
      t.indice = 0;
      continue;
    }
    const [tempo, nome, freq, forca] = compasso[t.indice];
    let quando = t.inicio + tempo * passo;
    if (quando > agora + 0.6) return;
    if (quando < agora) {
      // O navegador atrasou o relógio: a música espera, em vez de despejar as notas perdidas.
      t.inicio += agora + 0.05 - quando;
      quando = agora + 0.05;
    }
    dedilhar(b, t, nome, freq, forca, quando + Math.random() * 0.012);
    t.indice++;
  }
}

function tentarTrilha() {
  if (trilha || !semArquivo || !pedida || !houveToque || !somLigado() || document.hidden) return;
  const b = abrir();
  if (!b || b.ctx.state !== "running") return; // o "statechange" chama de novo quando destravar
  const saida = b.ctx.createGain();
  saida.connect(b.saida);
  const canais = {};
  for (const [nome, { corte }] of Object.entries(INSTRUMENTOS)) {
    const f = b.ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = corte;
    f.Q.value = -3; // em dB no passa-baixas: -3 é a curva plana, sem ressonância
    f.connect(saida);
    canais[nome] = f;
  }
  const agora = b.ctx.currentTime;
  saida.gain.setValueAtTime(0.0001, agora);
  saida.gain.linearRampToValueAtTime(GANHO_TRILHA, agora + ENTRADA);
  trilha = { saida, canais, inicio: agora + 0.05, compasso: 0, indice: 0, vozes: [] };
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
  if (!semArquivo && !musica) {
    try {
      musica = tocarMusicaDaAnamnese(usarSintetizada);
    } catch (_) {
      semArquivo = true;
    }
  }
  tentarTrilha();
}

function usarSintetizada() {
  semArquivo = true;
  musica = null;
  tentarTrilha();
}

/** Muda o clima: as notas no ar se apagam e o arranjo da etapa nova começa em seguida. */
export function etapaTrilha(etapa) {
  const n = Math.max(0, Math.min(CLIMAS.length - 1, etapa));
  const mudou = CLIMAS[n] !== CLIMAS[etapaAtual];
  etapaAtual = n;
  if (!trilha || !mudou) return;
  const agora = bus.ctx.currentTime;
  for (const { mao } of trilha.vozes) {
    const g = mao.gain;
    const v = g.value;
    g.cancelScheduledValues(agora);
    g.setValueAtTime(v, agora);
    g.setTargetAtTime(0, agora, 0.2);
  }
  trilha.vozes = [];
  trilha.inicio = agora + 0.7;
  trilha.compasso = 0;
  trilha.indice = 0;
}

/** Fim da trilha (saída da Anamnese ou cerimônia final). */
export function pararTrilha(segundos = SAIDA) {
  pedida = false;
  musica?.parar(segundos);
  musica = null;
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
