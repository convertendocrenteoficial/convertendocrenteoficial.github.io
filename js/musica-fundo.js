// Músicas de fundo em arquivo: a do tour (Ato 1) e a da Anamnese, com passagem de uma para a outra.
// Usa o contexto, o volume geral e o botão "Som" de js/sons.js.
// - Só toca depois de um toque real na página (exigência dos navegadores): sem toque antes, começa no primeiro botão.
// - Som desligado, app em segundo plano ou fim: a música some sem estalo e pausa.
// - Arquivo ausente ou sem internet: nada quebra. O tour segue em silêncio e a Anamnese usa a trilha sintetizada.
// Para trocar uma música, substitua o arquivo.

import { audio, somLigado } from "./sons.js";

const TOUR = { arquivo: "assets/musicas/tour.mp3", volume: 0.35 };
const ANAMNESE = { arquivo: "assets/musicas/anamnese.mp3", volume: 0.16 }; // baixo de propósito: a pessoa está lendo e respondendo
const CRUZAMENTO = 4; // segundos em que as duas músicas soam juntas
const TOQUES = ["touchend", "click", "keydown"];
const PASSAGEM = "cc-musica-passagem"; // onde a música do tour parou, para a Anamnese continuar dali
const VALIDADE = 30000; // ms: passou disso, não veio direto do tour

/**
 * Toca um arquivo em repetição.
 * @param {object} o
 * @param {number} [o.de]          segundo em que começa
 * @param {number} [o.entrada]     fade de entrada, em segundos
 * @param {Function} [o.aoComecar] chamada na primeira vez que soa
 * @param {Function} [o.aoFaltar]  o arquivo não carregou
 */
function tocarMusica({ arquivo, volume, de = 0, entrada = 1.5, aoComecar, aoFaltar }) {
  const musica = new Audio();
  musica.loop = true;
  musica.preload = "auto";
  let ganho = null;
  let relogio = 0;
  let acabou = false;
  let comecou = false;

  function rampa(...pontos) {
    if (!ganho) return;
    const g = ganho.gain;
    let t = ganho.context.currentTime;
    const v = g.value;
    g.cancelScheduledValues(t);
    g.setValueAtTime(v, t);
    for (const [alvo, segundos] of pontos) g.linearRampToValueAtTime(alvo, (t += segundos));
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
    musica.play().then(
      () => {
        if (acabou || !somLigado() || document.hidden) return;
        rampa([volume, comecou ? 1 : entrada]);
        if (!comecou) {
          comecou = true;
          aoComecar?.();
        }
      },
      () => {} // recusado: o próximo toque tenta de novo
    );
  }
  function calar(segundos) {
    rampa([0, segundos]);
    clearTimeout(relogio);
    relogio = setTimeout(() => musica.pause(), segundos * 1000 + 30);
  }

  const aoTocar = () => musica.paused && tentar();
  const aoMudarSom = (e) => (e.detail ? tentar() : calar(0.4));
  const aoMudarTela = () => (document.hidden ? calar(0.1) : tentar());
  function desligar() {
    acabou = true;
    for (const ev of TOQUES) removeEventListener(ev, aoTocar, { capture: true });
    removeEventListener("cc-som", aoMudarSom);
    document.removeEventListener("visibilitychange", aoMudarTela);
  }
  musica.addEventListener("error", () => {
    if (acabou) return;
    desligar();
    aoFaltar?.();
  });
  for (const ev of TOQUES) addEventListener(ev, aoTocar, { capture: true, passive: true });
  addEventListener("cc-som", aoMudarSom);
  document.addEventListener("visibilitychange", aoMudarTela);
  musica.src = arquivo;
  if (de) musica.currentTime = de;
  tentar(); // se o navegador recusar, espera o primeiro toque

  return {
    /** Segundo atual, ou null se não está soando. */
    posicao: () => (musica.paused || acabou ? null : musica.currentTime),
    /** Abre espaço para um efeito e volta. */
    abaixar(segundos = 1) {
      if (!acabou && !musica.paused) rampa([volume * 0.4, 0.12], [volume * 0.4, segundos], [volume, 0.8]);
    },
    parar(segundos = 0.8) {
      if (acabou) return;
      desligar();
      calar(segundos);
      setTimeout(() => ganho?.disconnect(), segundos * 1000 + 150);
    },
  };
}

/** Música do Ato 1. Devolve a função que encerra; com `paraAnamnese`, a próxima página continua dali. */
export function tocarMusicaDoTour() {
  const m = tocarMusica(TOUR);
  return (paraAnamnese) => {
    const t = m.posicao();
    if (paraAnamnese && t !== null) {
      try {
        sessionStorage.setItem(PASSAGEM, JSON.stringify({ t, q: Date.now() }));
      } catch (_) {}
    }
    m.parar(paraAnamnese ? 0.18 : 0.8); // a Anamnese abre 180 ms depois do botão final
  };
}

function lerPassagem() {
  try {
    const p = JSON.parse(sessionStorage.getItem(PASSAGEM));
    sessionStorage.removeItem(PASSAGEM);
    return p && Date.now() - p.q < VALIDADE ? p.t : null;
  } catch (_) {
    return null;
  }
}

/** Música da Anamnese. Vindo direto do tour, a dele volta de onde parou e some enquanto esta entra. */
export function tocarMusicaDaAnamnese(aoFaltar) {
  const de = lerPassagem();
  const tour = de === null ? null : tocarMusica({ ...TOUR, de, entrada: 0.3, aoComecar: () => setTimeout(() => tour.parar(CRUZAMENTO), 350) });
  const m = tocarMusica({
    ...ANAMNESE,
    entrada: tour ? CRUZAMENTO : 1.5,
    aoFaltar: () => {
      tour?.parar(1);
      aoFaltar();
    },
  });
  return {
    abaixar: m.abaixar,
    parar(segundos) {
      tour?.parar(segundos);
      m.parar(segundos);
    },
  };
}
