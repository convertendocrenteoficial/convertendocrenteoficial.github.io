// Som 3D da abertura do Desafio do Dia: gravações reais (metal, trava, ar) já mixadas em binaural, uma faixa por
// movimento da animação. Com fone, o cadeado treme dos dois lados e a luz passa pela cabeça.
// Usa o mesmo contexto, volume geral e botão "Som" de js/sons.js. Origem e licença: assets/sons/licenca.txt.
import { audio, somLigado } from "./sons.js";
import { fraseTocando } from "./ui-sons.js";

const FAIXAS = ["treme", "abre", "sai"];
const VOLUME = 0.6;
const prontas = {};
let carregando = null;

// Decodifica sem abrir o contexto principal, que só pode nascer de um toque. Callbacks por causa do Safari antigo.
function decodificar(dados) {
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  return new Promise((ok, erro) => new Off(2, 1, 44100).decodeAudioData(dados, ok, erro));
}

/** Baixa as três faixas (~100 KB) antes do toque, para o som sair junto com a animação. */
export function prepararSomDesafio() {
  if (carregando) return;
  carregando = Promise.all(
    FAIXAS.map(async (nome) => {
      const r = await fetch(`/assets/sons/desafio-${nome}.mp3`);
      if (!r.ok) throw new Error(`som ${nome}: ${r.status}`);
      prontas[nome] = await decodificar(await r.arrayBuffer());
    })
  ).catch(() => (carregando = null)); // sem rede: tenta de novo na próxima vez
}

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

/**
 * Espera o áudio destravar e as faixas chegarem (no iPhone leva alguns quadros), no máximo `limite` ms,
 * para a animação não sair na frente. Se passar disso, `tocar` ainda alcança a animação no meio.
 */
export async function audioPronto(limite = 350) {
  const a = somLigado() && audio();
  if (!a) return;
  prepararSomDesafio(); // se a primeira tentativa ficou sem rede
  await Promise.race([Promise.all([a.ctx.state === "running" || a.ctx.resume().catch(() => {}), carregando]), espera(limite)]);
}

// iPhone (Safari 16.4+): por padrão a chave de silencioso cala o Web Audio. Só durante a abertura, que a pessoa pediu
// com um toque, o som é tratado como mídia. Depois volta ao que era, para não segurar a música de outro app.
function comoMidia() {
  const sessao = navigator.audioSession;
  if (!sessao) return () => {};
  const antes = sessao.type;
  try {
    sessao.type = "playback";
  } catch (_) {}
  return () => {
    try {
      sessao.type = antes;
    } catch (_) {}
  };
}

/**
 * Uma abertura; criar dentro do toque, antes de `audioPronto`.
 * `tocar(nome, reserva)` toca a faixa daquele movimento; se ela ainda não baixou, chama `reserva`.
 * `parar()` some com o que estiver soando (a pessoa fechou no meio). `terminar()` avisa que não vem mais faixa.
 */
export function somDaAbertura() {
  const soando = new Set();
  let parou = false;
  let ultima = false;
  let devolver = somLigado() ? comoMidia() : () => {};
  const soltar = () => {
    devolver();
    devolver = () => {};
  };
  const conferir = () => ultima && !soando.size && soltar();

  return {
    tocar(nome, reserva) {
      if (parou || !somLigado() || fraseTocando()) return;
      const a = prontas[nome] && audio();
      if (!a) return reserva?.();
      const pedido = performance.now();
      const comecar = () => {
        const atraso = (performance.now() - pedido) / 1000;
        if (parou || atraso >= prontas[nome].duration) return;
        const fonte = a.ctx.createBufferSource();
        const ganho = a.ctx.createGain();
        fonte.buffer = prontas[nome];
        ganho.gain.value = VOLUME;
        fonte.connect(ganho).connect(a.saida);
        const item = { fonte, ganho, ctx: a.ctx };
        soando.add(item);
        fonte.onended = () => (soando.delete(item), conferir());
        fonte.start(0, atraso);
      };
      if (a.ctx.state === "running") comecar();
      else a.ctx.resume().then(comecar, () => {}); // destravou atrasado: entra no ponto certo da animação
    },
    terminar() {
      ultima = true;
      conferir();
    },
    parar() {
      parou = true;
      for (const { fonte, ganho, ctx } of soando) {
        ganho.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
        fonte.stop(ctx.currentTime + 0.25);
      }
      setTimeout(soltar, 300);
    },
  };
}
