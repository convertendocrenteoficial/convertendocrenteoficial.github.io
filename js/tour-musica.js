// Música de fundo do Ato 1 do tour (antes da Anamnese). Usa o contexto, o volume geral e o botão "Som" de js/sons.js.
// - Só toca depois de um toque real na página (exigência dos navegadores): sem toque antes, começa no primeiro botão.
// - Som desligado, app em segundo plano ou fim do tour: a música some sem estalo e pausa.
// - Se o arquivo faltar ou a internet falhar, o tour segue normal, sem música.
// Para trocar a música, substitua o arquivo abaixo.

import { audio, somLigado } from "./sons.js";

const ARQUIVO = "assets/tour/musica-tour.mp3";
const VOLUME = 0.35; // fundo: os sons dos botões continuam por cima
const TOQUES = ["touchend", "click", "keydown"];

/** Começa a música em repetição. Devolve a função que encerra, com fade de `segundos`. */
export function tocarMusicaDoTour() {
  const musica = new Audio(ARQUIVO);
  musica.loop = true;
  let ganho = null;
  let relogio = 0;
  let acabou = false;

  function volume(alvo, segundos) {
    if (!ganho) return;
    const g = ganho.gain;
    const agora = ganho.context.currentTime;
    const v = g.value;
    g.cancelScheduledValues(agora);
    g.setValueAtTime(v, agora);
    g.setTargetAtTime(alvo, agora, segundos / 5);
  }

  function tentar() {
    clearTimeout(relogio);
    if (acabou || !somLigado() || document.hidden) return;
    const a = audio();
    if (!a) return;
    if (!ganho) {
      ganho = a.ctx.createGain();
      ganho.gain.value = 0;
      a.ctx.createMediaElementSource(musica).connect(ganho).connect(a.saida);
    }
    if (a.ctx.state !== "running") a.ctx.resume().catch(() => {});
    musica.play().then(() => !acabou && somLigado() && volume(VOLUME, 1.5), () => {}); // recusado: o próximo toque tenta de novo
  }
  function calar(segundos) {
    volume(0, segundos);
    clearTimeout(relogio);
    relogio = setTimeout(() => musica.pause(), segundos * 1000);
  }

  const aoTocar = () => musica.paused && tentar();
  const aoMudarSom = (e) => (e.detail ? tentar() : calar(0.4));
  const aoMudarTela = () => (document.hidden ? calar(0.1) : tentar());
  for (const ev of TOQUES) addEventListener(ev, aoTocar, { capture: true, passive: true });
  addEventListener("cc-som", aoMudarSom);
  document.addEventListener("visibilitychange", aoMudarTela);
  if (navigator.userActivation?.hasBeenActive) tentar();

  return (segundos = 0.8) => {
    if (acabou) return;
    acabou = true;
    for (const ev of TOQUES) removeEventListener(ev, aoTocar, { capture: true });
    removeEventListener("cc-som", aoMudarSom);
    document.removeEventListener("visibilitychange", aoMudarTela);
    calar(segundos);
    setTimeout(() => ganho?.disconnect(), segundos * 1000 + 100);
  };
}
