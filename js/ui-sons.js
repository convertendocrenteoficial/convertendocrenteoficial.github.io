// Micro-sons táteis do Meu Perfil (PR E): 4 timbres curtos em Web Audio pura, sem arquivos.
// Usa o mesmo contexto, o mesmo desbloqueio no primeiro toque (iPhone) e o mesmo botão "Som"
// de js/sons.js (cc-som no aparelho): com o som desligado, nada toca.
// Regra de volume: a soma dos ganhos simultâneos de cada timbre nunca passa de 0.08.

import { sintetizar } from "./sons.js";

// Enquanto a frase do filósofo toca (frase-card.mp4), a interface fica em silêncio.
const fraseTocando = () => [...document.querySelectorAll(".nz-video-tela video")].some((v) => !v.paused && !v.ended);
const soar = (fazer) => {
  if (!fraseTocando()) sintetizar(fazer);
};

// Sementes, Ciclo, Selos, Protocolo: ré, mi, fá sustenido, lá (subida curta e consonante).
const NOTAS_BENTO = [1174.66, 1318.51, 1479.98, 1760];

/** Clique cristalino (~65 ms) da Faixa Bento; sobe um degrau a cada quadrado (0 a 3). */
export function somBento(indice = 0) {
  const f = NOTAS_BENTO[Math.max(0, Math.min(3, indice))];
  soar((tom) => {
    tom({ freq: f, dur: 0.065, vol: 0.05, ataque: 0.003 });
    tom({ freq: f * 2.76, dur: 0.03, vol: 0.014, ataque: 0.002 }); // parcial de vidro
  });
}

/** Tick leve (~30 ms) de abas, barra do app, acordeões e selos. */
export function somAba() {
  soar((tom) => tom({ freq: 920, ate: 640, tipo: "triangle", dur: 0.03, vol: 0.045, ataque: 0.002 }));
}

/** Duplo pulso de madeira (~85 ms) dos botões principais. */
export function somAcao() {
  soar((tom) => {
    tom({ freq: 392, ate: 330, tipo: "triangle", dur: 0.04, vol: 0.065, ataque: 0.003 });
    tom({ freq: 587.33, ate: 520, tipo: "triangle", dur: 0.04, vol: 0.06, ataque: 0.003, ini: 0.045 });
  });
}

/** Mini acorde (~170 ms): Contraponto salvo, passo do Protocolo, Cofre revelado, Expedição aceita. */
export function somConquista() {
  soar((tom) => {
    [587.33, 739.99, 880].forEach((freq, i) => tom({ freq, dur: 0.17 - i * 0.018, vol: 0.025, ataque: 0.008, ini: i * 0.018 }));
  });
}
