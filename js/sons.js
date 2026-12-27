// Sons discretos da Área de Membros, sintetizados na hora (Web Audio, sem arquivos para baixar).
// Ligado por padrão; a escolha "Som desligado" fica guardada neste aparelho (cc-som).
// Navegadores só liberam áudio depois de um toque, então o contexto é criado no primeiro toque.
// No iPhone, a chave de silencioso também cala estes sons (menos a abertura do Desafio do Dia: ver js/som-desafio.js).

import "./modo-membro-novo.js"; // no modo "Ver como membro novo", o som começa ligado, sem mudar a escolha real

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
  if (ligado) tocar("toque");
  dispatchEvent(new CustomEvent("cc-som", { detail: ligado })); // a Anamnese liga e desliga a trilha por aqui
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

// Contexto e saída compartilhados com js/anamnese-sons.js. Só chamar depois de um toque da pessoa.
export function audio() {
  const c = contexto();
  return c && { ctx: c, saida: mestre };
}

// Destrava o áudio no primeiro toque da página (exigência do Safari/Chrome).
function destravar() {
  const c = contexto();
  if (c && c.state !== "running" && c.state !== "closed") c.resume().catch(() => {}); // inclui "interrupted" (iPhone)
}
for (const ev of ["pointerdown", "keydown", "touchend", "click"]) addEventListener(ev, destravar, { capture: true, passive: true });

// Fora da tela, o áudio dorme. Sem isso, o iPhone pode devolver o app com um contexto que diz "running", mas está mudo;
// dormindo, ele volta agora ou, se o iPhone recusar, no próximo toque (destravar).
document.addEventListener("visibilitychange", () => {
  if (!ctx) return;
  if (!document.hidden) return destravar();
  setTimeout(() => document.hidden && ctx.state === "running" && ctx.suspend().catch(() => {}), 200); // dá tempo da música sumir sem estalo
});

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
  // Guardado no Caderno ou no Cofre: gaveta que fecha, grave e macia.
  guardar: (c) => {
    tom(c, { freq: 392, ate: 330, dur: 0.12, vol: 0.045, tipo: "triangle" });
    tom(c, { freq: 196, dur: 0.16, vol: 0.05, ini: 0.07 });
  },
  // Publicado no Mural: duas notas abertas, para fora.
  publicar: (c) => {
    tom(c, { freq: 587.33, dur: 0.1, vol: 0.035 });
    tom(c, { freq: 880, dur: 0.18, vol: 0.03, ini: 0.08 });
  },
  // Apagar dados: baque grave.
  apagar: (c) => {
    tom(c, { freq: 110, ate: 60, dur: 0.4, vol: 0.07 });
    sopro(c, { dur: 0.3, vol: 0.03, de: 2000, ate: 300 });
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
  if (c.state === "closed") return;
  if (c.state !== "running") c.resume().catch(() => {}); // inclui "interrupted" (iPhone)
  try {
    SONS[nome](c);
  } catch (_) {}
}

// Toca um timbre definido fora daqui (js/ui-sons.js), com o mesmo contexto, volume e botão de som.
// `fazer` recebe tom({ freq, ate, tipo, ini, dur, vol, ataque }).
export function sintetizar(fazer) {
  if (!somLigado()) return;
  const c = contexto();
  if (!c || c.state === "closed") return;
  if (c.state !== "running") c.resume().catch(() => {});
  try {
    fazer((o) => tom(c, o));
  } catch (_) {}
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
