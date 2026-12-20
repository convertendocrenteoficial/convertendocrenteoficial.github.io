// Sons discretos da Anamnese e do Meu Perfil, sintetizados na hora (Web Audio, sem arquivos para baixar).
// Ligado por padrão; a escolha "Som desligado" fica guardada neste aparelho (cc-som).
// Navegadores só liberam áudio depois de um toque, então o contexto é criado no primeiro toque.
// No iPhone, a chave de silencioso também cala estes sons.

const CHAVE = "cc-som";
let ctx = null;
let mestre = null;

export function somLigado() {
  try {
    return localStorage.getItem(CHAVE) !== "0";
  } catch (_) {
    return true;
  }
}

export function ligarSom(ligado) {
  try {
    localStorage.setItem(CHAVE, ligado ? "1" : "0");
  } catch (_) {}
  if (ligado) {
    tocar("toque");
    ligarFundo();
  } else apagarFundo(0.6);
}

function contexto() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  mestre = ctx.createGain();
  mestre.gain.value = 0.9;
  // Compressor leve: nada estoura, mesmo com vários sons juntos.
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 4;
  mestre.connect(comp).connect(ctx.destination);
  return ctx;
}

// Destrava o áudio no primeiro toque da página (exigência do Safari/Chrome).
function destravar() {
  const c = contexto();
  if (c && c.state === "suspended") c.resume().catch(() => {});
}
for (const ev of ["pointerdown", "keydown", "touchend"]) addEventListener(ev, destravar, { capture: true, passive: true });

function tom(c, { freq, tipo = "sine", ini = 0, dur = 0.12, vol = 0.06, ate = null, ataque = 0.004 }) {
  const t = c.currentTime + ini;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(freq, t);
  if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + ataque);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(mestre);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function sopro(c, { ini = 0, dur = 0.2, vol = 0.05, de = 900, ate = 2600, q = 0.8 }) {
  const t = c.currentTime + ini;
  const n = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = q;
  f.frequency.setValueAtTime(de, t);
  f.frequency.exponentialRampToValueAtTime(ate, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.35);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(mestre);
  src.start(t);
  src.stop(t + dur + 0.02);
}

const SONS = {
  // Escolha de cartão, pílula ou botão segmentado: um "tic" de papel, curto e seco.
  toque: (c) => {
    tom(c, { freq: 1550, tipo: "triangle", dur: 0.05, vol: 0.05 });
    tom(c, { freq: 420, dur: 0.06, vol: 0.03 });
  },
  // Avançar etapa: virada de página + nota grave.
  avancar: (c) => {
    sopro(c, { dur: 0.22, vol: 0.05, de: 700, ate: 3200 });
    tom(c, { freq: 220, dur: 0.35, vol: 0.05, ini: 0.05 });
    tom(c, { freq: 330, dur: 0.35, vol: 0.03, ini: 0.09 });
  },
  voltar: (c) => {
    sopro(c, { dur: 0.2, vol: 0.04, de: 3000, ate: 700 });
    tom(c, { freq: 196, dur: 0.3, vol: 0.04, ini: 0.04 });
  },
  // Cada frase da montagem do dossiê: um sino suave, subindo.
  frase1: (c) => tom(c, { freq: 523.25, dur: 0.7, vol: 0.05, ataque: 0.01 }),
  frase2: (c) => tom(c, { freq: 659.25, dur: 0.7, vol: 0.05, ataque: 0.01 }),
  frase3: (c) => tom(c, { freq: 783.99, dur: 0.8, vol: 0.05, ataque: 0.01 }),
  // Dossiê pronto: acorde grave e longo.
  revelar: (c) => {
    [220, 277.18, 329.63, 440].forEach((f, i) => tom(c, { freq: f, dur: 1.6, vol: 0.035, ini: i * 0.06, ataque: 0.05 }));
    sopro(c, { dur: 0.6, vol: 0.025, de: 400, ate: 1800, q: 0.5 });
  },
  // Barra do CC-MET enchendo: deslize ascendente quase inaudível.
  barra: (c) => tom(c, { freq: 300, ate: 620, dur: 0.45, vol: 0.025, ataque: 0.05 }),
  // Abrir/fechar nota de critério.
  abrir: (c) => tom(c, { freq: 880, ate: 1100, dur: 0.09, vol: 0.035, tipo: "triangle" }),
  fechar: (c) => tom(c, { freq: 1100, ate: 820, dur: 0.09, vol: 0.03, tipo: "triangle" }),
  // Checklist do Protocolo.
  check: (c) => {
    tom(c, { freq: 880, dur: 0.08, vol: 0.045, tipo: "triangle" });
    tom(c, { freq: 1318.5, dur: 0.16, vol: 0.04, ini: 0.07, tipo: "triangle" });
  },
  desmarcar: (c) => tom(c, { freq: 660, ate: 440, dur: 0.12, vol: 0.035, tipo: "triangle" }),
  // Protocolo completo (6/6): três notas firmes.
  completo: (c) => [523.25, 659.25, 1046.5].forEach((f, i) => tom(c, { freq: f, dur: 0.5, vol: 0.04, ini: i * 0.1, ataque: 0.01 })),
  // Cofre: clique de trava.
  trava: (c) => {
    tom(c, { freq: 2400, tipo: "square", dur: 0.025, vol: 0.02 });
    tom(c, { freq: 140, dur: 0.12, vol: 0.06, ini: 0.02 });
  },
  // Apagar dados: baque grave.
  apagar: (c) => {
    tom(c, { freq: 110, ate: 60, dur: 0.4, vol: 0.07 });
    sopro(c, { dur: 0.3, vol: 0.03, de: 2000, ate: 300 });
  },
  // Retrato que fala (Meu Perfil): gemido curto de dor, voz sintetizada com formantes de "ai/uh".
  // Cada toque sai um pouco diferente (altura e duração variam).
  gemido: (c) => {
    const t = c.currentTime;
    const dur = 0.55 + Math.random() * 0.25;
    const f0 = 150 + Math.random() * 40;
    const o = c.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(f0 * 0.9, t);
    o.frequency.linearRampToValueAtTime(f0 * 1.25, t + 0.08);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.62, t + dur);
    // Tremor na voz.
    const lfo = c.createOscillator();
    const lfoG = c.createGain();
    lfo.frequency.value = 7 + Math.random() * 3;
    lfoG.gain.value = f0 * 0.04;
    lfo.connect(lfoG).connect(o.frequency);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.05);
    g.gain.setValueAtTime(0.2, t + dur * 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    // Formantes: "a" abrindo para "u" (dor que se fecha).
    const saida = c.createGain();
    saida.gain.value = 0.5;
    [[800, 330, 9, 1], [1150, 700, 11, 0.6], [2600, 2300, 14, 0.25]].forEach(([de, ate, q, v]) => {
      const f = c.createBiquadFilter();
      f.type = "bandpass";
      f.Q.value = q;
      f.frequency.setValueAtTime(de, t);
      f.frequency.exponentialRampToValueAtTime(ate, t + dur);
      const fg = c.createGain();
      fg.gain.value = v;
      g.connect(f).connect(fg).connect(saida);
    });
    o.connect(g);
    saida.connect(mestre);
    o.start(t);
    lfo.start(t);
    o.stop(t + dur + 0.05);
    lfo.stop(t + dur + 0.05);
    // Ar saindo junto com o gemido.
    sopro(c, { dur: dur * 0.9, vol: 0.03, de: 1400, ate: 500, q: 0.6 });
  },
  erro: (c) => {
    tom(c, { freq: 180, dur: 0.14, vol: 0.05, tipo: "triangle" });
    tom(c, { freq: 150, dur: 0.18, vol: 0.05, ini: 0.12, tipo: "triangle" });
  },
};

export function tocar(nome) {
  if (!somLigado()) return;
  const c = contexto();
  if (!c || !SONS[nome]) return;
  if (c.state === "suspended") c.resume().catch(() => {});
  if (c.state !== "running" && c.state !== "suspended") return;
  try {
    SONS[nome](c);
  } catch (_) {}
}

// Fala uma frase em voz alta (voz do próprio aparelho, em português). Respeita o botão de som.
export function falar(texto, { atraso = 0 } = {}) {
  if (!somLigado() || !("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return;
  const sintese = window.speechSynthesis;
  sintese.cancel();
  const u = new SpeechSynthesisUtterance(texto);
  u.lang = "pt-BR";
  const vozes = sintese.getVoices() || [];
  const voz = vozes.find((v) => /^pt[-_]BR/i.test(v.lang)) || vozes.find((v) => /^pt/i.test(v.lang));
  if (voz) u.voice = voz;
  u.rate = 0.92;
  u.pitch = 0.75;
  if (atraso > 0) setTimeout(() => sintese.speak(u), atraso);
  else sintese.speak(u);
}

// Botão "Som ligado / desligado" para colocar nas páginas.
export function botaoSom() {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "botao-som";
  const pintar = () => {
    const on = somLigado();
    b.setAttribute("aria-pressed", String(on));
    b.setAttribute("aria-label", on ? "Som ligado. Toque para desligar" : "Som desligado. Toque para ligar");
    b.innerHTML = on
      ? '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg><span>Som</span>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg><span>Sem som</span>';
  };
  b.addEventListener("click", () => {
    ligarSom(!somLigado());
    pintar();
  });
  pintar();
  return b;
}

/* ---------- Fundo da anamnese ---------- */
// Um "pad" grave e lento, sintetizado (sem música de terceiros, sem download). Ele sobe um degrau
// harmônico a cada etapa, dando sensação de progresso, e some devagar na montagem do dossiê.
// Volume bem baixo, para ficar por baixo da leitura. Segue o botão de som.
const ACORDES = [
  [110.0, 164.81, 220.0], // abertura: Lá
  [110.0, 164.81, 220.0], // etapa 1: Lá
  [130.81, 196.0, 261.63], // etapa 2: Dó
  [146.83, 220.0, 293.66], // etapa 3: Ré
  [164.81, 246.94, 329.63], // etapa 4: Mi
];
let fundo = null;
let fundoQuerido = false;
let fundoEtapa = 0;

function criarFundo(c) {
  const saida = c.createGain();
  saida.gain.value = 0.0001;
  const filtro = c.createBiquadFilter();
  filtro.type = "lowpass";
  filtro.frequency.value = 700;
  filtro.Q.value = 0.7;
  // O filtro "respira" devagar (a cada ~9 s).
  const lfo = c.createOscillator();
  lfo.frequency.value = 0.11;
  const lfoGanho = c.createGain();
  lfoGanho.gain.value = 260;
  lfo.connect(lfoGanho).connect(filtro.frequency);
  lfo.start();
  filtro.connect(saida).connect(mestre);
  const vozes = [];
  ACORDES[fundoEtapa].forEach((f, i) => {
    for (const desafina of [-4, 4]) {
      const o = c.createOscillator();
      o.type = i === 0 ? "sine" : "triangle";
      o.frequency.value = f;
      o.detune.value = desafina;
      const g = c.createGain();
      g.gain.value = i === 0 ? 0.5 : 0.22;
      o.connect(g).connect(filtro);
      o.start();
      vozes.push({ o, i });
    }
  });
  return { saida, vozes, lfo };
}

function ligarFundo() {
  if (!fundoQuerido || !somLigado()) return;
  const c = contexto();
  if (!c) return;
  if (c.state === "suspended") c.resume().catch(() => {});
  if (!fundo) fundo = criarFundo(c);
  const t = c.currentTime;
  fundo.saida.gain.cancelScheduledValues(t);
  fundo.saida.gain.setValueAtTime(Math.max(0.0001, fundo.saida.gain.value), t);
  fundo.saida.gain.exponentialRampToValueAtTime(0.05, t + 3);
}

function apagarFundo(segundos = 1.5) {
  if (!fundo || !ctx) return;
  const f = fundo;
  fundo = null;
  const t = ctx.currentTime;
  f.saida.gain.cancelScheduledValues(t);
  f.saida.gain.setValueAtTime(Math.max(0.0001, f.saida.gain.value), t);
  f.saida.gain.exponentialRampToValueAtTime(0.0001, t + segundos);
  setTimeout(() => {
    try {
      f.vozes.forEach((v) => v.o.stop());
      f.lfo.stop();
      f.saida.disconnect();
    } catch (_) {}
  }, segundos * 1000 + 100);
}

export function iniciarFundo(etapa = 0) {
  fundoQuerido = true;
  fundoEtapa = Math.max(0, Math.min(ACORDES.length - 1, etapa));
  ligarFundo();
}

export function etapaFundo(etapa) {
  fundoEtapa = Math.max(0, Math.min(ACORDES.length - 1, etapa));
  if (!fundo || !ctx) return;
  const t = ctx.currentTime;
  const acorde = ACORDES[fundoEtapa];
  fundo.vozes.forEach((v) => {
    v.o.frequency.cancelScheduledValues(t);
    v.o.frequency.setValueAtTime(v.o.frequency.value, t);
    v.o.frequency.exponentialRampToValueAtTime(acorde[v.i], t + 1.8);
  });
}

export function pararFundo(segundos = 1.5) {
  fundoQuerido = false;
  apagarFundo(segundos);
}

// Página escondida (trocou de app, bloqueou a tela): o fundo pausa e volta depois.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) apagarFundo(0.4);
  else ligarFundo();
});
