// Card Meme "Áudio do Filósofo" (1080×1920), montado no aparelho a partir de um Momento do Filósofo.
// Recebe só o meme (legenda e pedrada), o filósofo e a duração. NUNCA a fala, o nome, notas ou a resposta da pessoa.

import { imagemLente, lenteDe } from "./perfil-dados.js";
import { abrirPreviaStories, ajustarFonte, carregarImagem, quebrar } from "./card-stories.js";
import { rostoDe } from "./momento-filosofo.js";
import { registrarEvento } from "./telemetria.js";

const W = 1080;
const H = 1920;
const M = 84;
const COR = { fundo: "#0B0B0B", caixa: "#17161A", borda: "#2B292F", texto: "#F3F1EF", sub: "#B3AEAA", carmim: "#940008" };
const TITULO = '"Bodoni Moda", "Bodoni 72", Didot, Georgia, serif';
const TEXTO = '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

const tempo = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

/** Maior corpo de letra em que o texto cabe no número de linhas. */
function encaixar(ctx, texto, { peso, familia, max, min, largura, linhas }) {
  for (let px = max; ; px -= 2) {
    ctx.font = `${peso} ${px}px ${familia}`;
    const l = quebrar(ctx, texto, largura);
    if ((l.length <= linhas && l.every((x) => ctx.measureText(x).width <= largura)) || px <= min) return { px, l };
  }
}

// Barras da onda: a curva de volume da própria fala; sem ela, um desenho fixo.
function barras(curva, n) {
  if (!curva?.length) return Array.from({ length: n }, (_, i) => 0.25 + 0.7 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)));
  return Array.from({ length: n }, (_, i) => {
    const ini = Math.floor((i / n) * curva.length);
    return Math.max(0.12, ...curva.slice(ini, Math.max(ini + 1, Math.floor(((i + 1) / n) * curva.length))));
  });
}

export async function gerarCanvasMeme(m, curva = null) {
  const lente = lenteDe(m.filosofo_slug);
  try {
    await Promise.all([document.fonts.load(`700 60px "Bodoni Moda"`), document.fonts.load(`400 40px "Inter"`), document.fonts.load(`600 40px "Inter"`)]);
  } catch (_) {}
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = COR.fundo;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "alphabetic";
  const larg = W - M * 2;

  // Player no centro; legenda acima e pedrada abaixo, para os três lerem como um bloco só.
  const PY = 800;
  const PH = 300;
  ctx.fillStyle = COR.texto;
  const setup = encaixar(ctx, m.meme_setup, { peso: 600, familia: TEXTO, max: 76, min: 48, largura: larg, linhas: 4 });
  const altS = Math.round(setup.px * 1.24);
  setup.l.forEach((l, i) => ctx.fillText(l, M, PY - 90 - (setup.l.length - 1 - i) * altS));

  ctx.beginPath();
  ctx.roundRect(M, PY, larg, PH, 44);
  ctx.fillStyle = COR.caixa;
  ctx.fill();
  ctx.strokeStyle = COR.borda;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Retrato circular: rosto, no alto da imagem.
  const R = 92;
  const cx = M + 44 + R;
  const cy = PY + PH / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fillStyle = "#2A0204";
  ctx.fill();
  ctx.clip();
  const img = await carregarImagem(imagemLente(lente.slug));
  if (img) {
    const lado = img.naturalWidth / 2.1;
    const [rx, ry] = rostoDe(lente.slug).map((n) => ((img.naturalWidth - lado) * n) / 100);
    ctx.drawImage(img, rx, ry, lado, lado, cx - R, cy - R, R * 2, R * 2);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, R + 3, 0, Math.PI * 2);
  ctx.strokeStyle = COR.carmim;
  ctx.lineWidth = 6;
  ctx.stroke();

  const x0 = cx + R + 40;
  const x1 = W - M - 44;
  const rotulo = `${lente.nome}${m.duracao_seg ? ` · ${tempo(Math.max(1, m.duracao_seg))}` : ""}`;
  const px = ajustarFonte(ctx, rotulo, 600, 42, 28, TEXTO, x1 - x0);
  ctx.font = `600 ${px}px ${TEXTO}`;
  ctx.fillStyle = COR.texto;
  ctx.fillText(rotulo, x0, PY + 104);

  // Botão de tocar e onda.
  const oy = PY + 192;
  ctx.fillStyle = COR.texto;
  ctx.beginPath();
  ctx.moveTo(x0 + 2, oy - 28);
  ctx.lineTo(x0 + 48, oy);
  ctx.lineTo(x0 + 2, oy + 28);
  ctx.closePath();
  ctx.fill();
  const ox = x0 + 76;
  const n = Math.floor((x1 - ox) / 15);
  barras(curva, n).forEach((v, i) => {
    const h = 12 + v * 84;
    ctx.fillStyle = COR.carmim;
    ctx.beginPath();
    ctx.roundRect(ox + i * 15, oy - h / 2, 8, h, 4);
    ctx.fill();
  });

  ctx.fillStyle = COR.texto;
  const punch = encaixar(ctx, `“${m.meme_punchline}”`, { peso: 700, familia: TITULO, max: 74, min: 46, largura: larg, linhas: 5 });
  const altP = Math.round(punch.px * 1.26);
  punch.l.forEach((l, i) => ctx.fillText(l, M, PY + PH + 90 + punch.px * 0.8 + i * altP));

  ctx.fillStyle = COR.sub;
  ctx.font = `400 28px ${TEXTO}`;
  ctx.textAlign = "center";
  ctx.fillText("COMUNIDADE O FRUTO · convertendocrente.com.br", W / 2, H - 150);
  return cv;
}

/** Prévia do Card Meme com Compartilhar e Baixar. `origem`: o gatilho do momento; "teste" não grava nada. */
export function abrirCardMeme(m, { curva = null, origem = "" } = {}) {
  const lente = lenteDe(m.filosofo_slug);
  return abrirPreviaStories({
    titulo: "Card Meme",
    nota: "Texto e voz gerados por IA a partir do seu momento de treino. O card não leva seu nome, suas notas nem o que você escreveu. Confira antes de compartilhar.",
    alt: `Card Meme de ${lente.nome}. ${m.meme_setup} ${m.meme_punchline}`,
    arquivo: `ofruto-meme-${lente.slug}.png`,
    compartilhar: `Áudio do Filósofo · ${lente.nome}`,
    gerar: () => gerarCanvasMeme(m, curva),
    // Sem alvo: o Pulso conta cards da Lente pelo alvo, e o meme não é um deles.
    registrar: (acao) => origem !== "teste" && registrarEvento("stories_gerado", null, { modo: "meme", origem, acao, lente: lente.slug }),
  });
}
