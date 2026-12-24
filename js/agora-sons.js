// Sons da Ágora. Usam o motor de js/sons.js: mesmo contexto, mesmo destrave no primeiro toque (iPhone)
// e mesmo botão "Som" (cc-som). Com o som desligado, nada toca.
// Regra de volume da casa: a soma dos ganhos simultâneos de cada timbre não passa de 0.08.
// Enquanto o AgoraMediaPlayer toca, os efeitos ficam calados: nenhum clique invade a música.

import { sintetizar } from "./sons.js";
import { midiaTocando } from "./agora-player.js";

const tocar = (fazer) => !midiaTocando() && sintetizar(fazer);

/** Filósofo, sub-aba ou filtro que mudou: tique de madeira muito suave (~45 ms), no máximo um a cada 180 ms. */
let ultimo = 0;
export function somNavegar() {
  const agora = performance.now();
  if (agora - ultimo < 180) return;
  ultimo = agora;
  tocar((tom) => tom({ freq: 247, ate: 180, tipo: "triangle", dur: 0.045, vol: 0.035, ataque: 0.002 }));
}

/** Chave, formato, resultado, pergunta, ordem de foto, foto que entra: microtoque (~24 ms). */
export function somToqueLeve() {
  tocar((tom) => tom({ freq: 392, tipo: "triangle", dur: 0.024, vol: 0.025, ataque: 0.002 }));
}

/** Folha que abre (sobe) ou fecha (desce), ~80 ms. */
export function somFolha(abriu) {
  tocar((tom) => tom({ freq: abriu ? 190 : 240, ate: abriu ? 260 : 175, dur: 0.08, vol: 0.028, ataque: 0.012 }));
}

/** "Afinidade": quinta quente (~380 ms). */
export function somAfinidade() {
  tocar((tom) => {
    tom({ freq: 293.66, dur: 0.38, vol: 0.045, ataque: 0.018 });
    tom({ freq: 440, dur: 0.32, vol: 0.02, ataque: 0.024 });
  });
}

/** Desfazer, desmarcar, apagar, encerrar, ignorar: intervalo que desce (~85 ms). */
export function somDesfazer() {
  tocar((tom) => tom({ freq: 280, ate: 210, dur: 0.085, vol: 0.035, ataque: 0.006 }));
}

/** Enviar, publicar, salvar: dois toques secos de madeira (~100 ms). */
export function somEnvio() {
  tocar((tom) => {
    tom({ freq: 330, ate: 294, tipo: "triangle", dur: 0.04, vol: 0.055, ataque: 0.002 });
    tom({ freq: 220, ate: 208, tipo: "triangle", dur: 0.05, vol: 0.055, ataque: 0.002, ini: 0.055 });
  });
}

/** Afinidade mútua ou fio aceito: acorde aberto (~1,3 s). */
export function somMutuo() {
  tocar((tom) => {
    [220, 329.63, 493.88].forEach((freq, i) => tom({ freq, dur: 1.3 - i * 0.15, vol: 0.026, ataque: 0.05, ini: i * 0.07 }));
  });
}

/** Erro, limite ou ação barrada: dois toques graves e abafados (~120 ms). */
export function somErro() {
  tocar((tom) => {
    tom({ freq: 150, dur: 0.055, vol: 0.042, ataque: 0.006 });
    tom({ freq: 110, dur: 0.06, vol: 0.042, ataque: 0.006, ini: 0.062 });
  });
}
