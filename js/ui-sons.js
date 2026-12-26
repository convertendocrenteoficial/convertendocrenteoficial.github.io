// Micro-sons táteis do Meu Perfil (PR E): 4 timbres curtos em Web Audio pura, sem arquivos.
// Usa o mesmo contexto, o mesmo desbloqueio no primeiro toque (iPhone) e o mesmo botão "Som"
// de js/sons.js (cc-som no aparelho): com o som desligado, nada toca.
// Regra de volume: a soma dos ganhos simultâneos de cada timbre nunca passa de 0.08.

import { sintetizar } from "./sons.js";

// Enquanto a frase do filósofo toca (frase-card.mp4), a interface fica em silêncio.
export const fraseTocando = () => [...document.querySelectorAll(".nz-video-tela video")].some((v) => !v.paused && !v.ended);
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

/** Gota na terra (~190 ms), bem baixa: a rega e o plantio da planta do Perfil. */
export function somGota() {
  soar((tom) => {
    tom({ freq: 1040, ate: 430, dur: 0.07, vol: 0.03, ataque: 0.004 });
    tom({ freq: 520, ate: 1180, dur: 0.08, vol: 0.022, ataque: 0.006, ini: 0.075 });
    tom({ freq: 760, ate: 1500, dur: 0.05, vol: 0.012, ataque: 0.005, ini: 0.17 });
  });
}

/** Semente ganha (~1,6 s), no ritmo da animação de js/semente-festa.js: cai, quica, brota e brilha. */
export function somSemente(parado = false) {
  soar((tom) => {
    const b = parado ? 0 : 1.05; // sem movimento, só o acorde do broto
    if (!parado) {
      tom({ freq: 880, ate: 330, dur: 0.42, vol: 0.016, ataque: 0.05 }); // queda
      tom({ freq: 196, ate: 98, dur: 0.16, vol: 0.07, ini: 0.45 }); // toque no chão
      tom({ freq: 262, ate: 175, dur: 0.09, vol: 0.03, ini: 0.84 }); // quique
      tom({ freq: 330, ate: 784, tipo: "triangle", dur: 0.26, vol: 0.022, ini: 0.86, ataque: 0.04 }); // broto subindo
    }
    [587.33, 739.99, 880, 1174.66].forEach((freq, i) => tom({ freq, dur: 0.55 - i * 0.05, vol: 0.022, ataque: 0.008, ini: b + i * 0.075 }));
    [2349.32, 2959.96, 3520].forEach((freq, i) => tom({ freq, dur: 0.16, vol: 0.008, ataque: 0.004, ini: b + 0.32 + i * 0.07 })); // brilho
  });
}
