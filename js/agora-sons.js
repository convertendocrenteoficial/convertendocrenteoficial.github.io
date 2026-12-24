// Sons da Ágora. Usam o motor de js/sons.js: mesmo contexto, mesmo destrave no primeiro toque (iPhone)
// e mesmo botão "Som" (cc-som). Com o som desligado, nada toca.
// Regra de volume da casa: a soma dos ganhos simultâneos de cada timbre não passa de 0.08.

import { sintetizar } from "./sons.js";

/** Troca de filósofo ou filtro: clique acústico grave e limpo (~90 ms). */
export function somFiltro() {
  sintetizar((tom) => {
    tom({ freq: 247, ate: 165, tipo: "triangle", dur: 0.09, vol: 0.06, ataque: 0.002 });
    tom({ freq: 494, dur: 0.03, vol: 0.016, ataque: 0.002 });
  });
}

/** "Afinidade": um tom só, quente, com a quinta por baixo (~420 ms). */
export function somAfinidade() {
  sintetizar((tom) => {
    tom({ freq: 293.66, dur: 0.42, vol: 0.045, ataque: 0.018 });
    tom({ freq: 440, dur: 0.34, vol: 0.02, ataque: 0.024 });
  });
}

/** Fio ou indicação enviados: dois toques secos de madeira (~100 ms). */
export function somEnvio() {
  sintetizar((tom) => {
    tom({ freq: 330, ate: 294, tipo: "triangle", dur: 0.04, vol: 0.055, ataque: 0.002 });
    tom({ freq: 220, ate: 208, tipo: "triangle", dur: 0.05, vol: 0.055, ataque: 0.002, ini: 0.055 });
  });
}

/** Foto que entra (sobe) ou sai (desce): um toque curto de papel na mesa (~70 ms). */
export function somFoto(entrou) {
  sintetizar((tom) => {
    tom({ freq: entrou ? 262 : 330, ate: entrou ? 330 : 233, tipo: "triangle", dur: 0.07, vol: 0.05, ataque: 0.002 });
  });
}

/** Afinidade mútua: acorde aberto e suave (~1,3 s). */
export function somMutuo() {
  sintetizar((tom) => {
    [220, 329.63, 493.88].forEach((freq, i) => tom({ freq, dur: 1.3 - i * 0.15, vol: 0.026, ataque: 0.05, ini: i * 0.07 }));
  });
}
