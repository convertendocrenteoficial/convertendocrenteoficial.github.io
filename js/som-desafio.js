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

/** Espera o áudio destravar (no iPhone leva alguns quadros), no máximo `limite` ms, para a animação não sair na frente. */
export async function audioPronto(limite = 200) {
  const a = somLigado() && audio();
  if (!a || a.ctx.state === "running") return;
  await Promise.race([a.ctx.resume().catch(() => {}), new Promise((ok) => setTimeout(ok, limite))]);
}

/**
 * Uma abertura. `tocar(nome, reserva)` toca a faixa daquele movimento; se ela ainda não baixou, chama `reserva`.
 * `parar()` some com o que estiver soando (a pessoa fechou no meio).
 */
export function somDaAbertura() {
  const soando = new Set();
  return {
    tocar(nome, reserva) {
      if (!somLigado() || fraseTocando()) return;
      const a = prontas[nome] && audio();
      if (!a || a.ctx.state !== "running") return reserva?.();
      const fonte = a.ctx.createBufferSource();
      const ganho = a.ctx.createGain();
      fonte.buffer = prontas[nome];
      ganho.gain.value = VOLUME;
      fonte.connect(ganho).connect(a.saida);
      const item = { fonte, ganho, ctx: a.ctx };
      soando.add(item);
      fonte.onended = () => soando.delete(item);
      fonte.start();
    },
    parar() {
      for (const { fonte, ganho, ctx } of soando) {
        ganho.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
        fonte.stop(ctx.currentTime + 0.25);
      }
    },
  };
}
