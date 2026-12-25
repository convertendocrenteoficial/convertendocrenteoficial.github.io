// Card para Stories (1080×1920) da Lente do Ciclo, gerado 100% no aparelho (canvas).
// Regra: o card NUNCA leva e-mail, dados sensíveis, Convicção em Exame, texto do Caderno
// ou números do CC-MET. Ele recebe só a lente (nome, subtítulo, frase fixa) e o número do ciclo.

import { imagemLente } from "./perfil-dados.js";

const W = 1080;
const H = 1920;
const COR = { fundo: "#0B0B0B", kicker: "#F4515C", nome: "#F3F1EF", sub: "#B3AEAA", linha: "#940008", frase: "#E6E1DA", rodape: "#B3AEAA" };
const TITULO = '"Bodoni Moda", "Bodoni 72", Didot, Georgia, serif';
const TEXTO = '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export function carregarImagem(src) {
  return new Promise((ok) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = src;
  });
}

export function iniciaisLente(nome) {
  const partes = String(nome || "").split(/\s+/).filter((p) => !/^(de|da|do|of|s\.)$/i.test(p));
  const ult = partes[partes.length - 1] || "";
  return ((partes[0]?.[0] || "") + (partes.length > 1 ? ult[0] : "")).toUpperCase();
}

// Quebra o texto em linhas que caibam na largura.
export function quebrar(ctx, texto, largura) {
  const linhas = [];
  let atual = "";
  for (const palavra of String(texto).split(/\s+/)) {
    const teste = atual ? `${atual} ${palavra}` : palavra;
    if (ctx.measureText(teste).width > largura && atual) {
      linhas.push(atual);
      atual = palavra;
    } else atual = teste;
  }
  if (atual) linhas.push(atual);
  return linhas;
}

export function ajustarFonte(ctx, texto, peso, maxPx, minPx, familia, largura) {
  let px = maxPx;
  for (; px > minPx; px -= 4) {
    ctx.font = `${peso} ${px}px ${familia}`;
    if (ctx.measureText(texto).width <= largura) break;
  }
  return px;
}

function desenharRetrato(ctx, img, lente) {
  if (img) {
    // "cover" no quadro inteiro, ancorado no alto (rosto).
    const esc = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    const w = img.naturalWidth * esc;
    const h = img.naturalHeight * esc;
    ctx.drawImage(img, (W - w) / 2, Math.min(0, (H - h) * 0.25), w, h);
    return;
  }
  // Fallback: monograma em Bodoni Moda sobre degradê carmim.
  const g = ctx.createRadialGradient(W / 2, H * 0.36, 40, W / 2, H * 0.36, H * 0.62);
  g.addColorStop(0, "#5A0006");
  g.addColorStop(0.45, "#2A0204");
  g.addColorStop(1, COR.fundo);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.fillStyle = "rgba(244,81,92,.16)";
  ctx.font = `700 520px ${TITULO}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(iniciaisLente(lente.nome), W / 2, H * 0.36);
  ctx.restore();
}

export async function gerarCanvasStories(lente, cicloNum = 1) {
  try {
    await Promise.all([
      document.fonts.load(`700 120px "Bodoni Moda"`),
      document.fonts.load(`400 40px "Inter"`),
      document.fonts.load(`600 40px "Inter"`),
    ]);
    await document.fonts.ready;
  } catch (_) {}

  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = COR.fundo;
  ctx.fillRect(0, 0, W, H);

  desenharRetrato(ctx, await carregarImagem(imagemLente(lente.slug)), lente);

  // Degradês escuros: topo 15% e base 38% (mais alto, para caber o texto com folga).
  const topo = ctx.createLinearGradient(0, 0, 0, H * 0.15);
  topo.addColorStop(0, "rgba(11,11,11,.92)");
  topo.addColorStop(1, "rgba(11,11,11,0)");
  ctx.fillStyle = topo;
  ctx.fillRect(0, 0, W, H * 0.15);
  const ini = H * 0.38;
  const base = ctx.createLinearGradient(0, ini, 0, H);
  base.addColorStop(0, "rgba(11,11,11,0)");
  base.addColorStop(0.32, "rgba(11,11,11,.82)");
  base.addColorStop(1, "rgba(11,11,11,1)");
  ctx.fillStyle = base;
  ctx.fillRect(0, ini, W, H - ini);

  const M = 96;
  const larg = W - M * 2;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  // Rodapé (fixo, de baixo para cima).
  ctx.fillStyle = COR.rodape;
  ctx.font = `600 26px ${TEXTO}`;
  ctx.letterSpacing = "4px";
  ctx.fillText("COMUNIDADE O FRUTO", M, H - 150);
  ctx.letterSpacing = "0px";
  ctx.font = `400 30px ${TEXTO}`;
  ctx.fillText("convertendocrente.com.br", M, H - 106);

  // Frase do card (Inter, com quebra), acima do rodapé.
  ctx.font = `400 46px ${TEXTO}`;
  const linhas = quebrar(ctx, `“${lente.frase_card}”`, larg);
  const alt = 66;
  let y = H - 260 - (linhas.length - 1) * alt;
  const yFrase = y;

  // Linha fina carmim, subtítulo, nome e kicker acima da frase.
  ctx.fillStyle = COR.linha;
  ctx.fillRect(M, yFrase - 96, 140, 4);

  ctx.fillStyle = COR.sub;
  ctx.font = `400 40px ${TEXTO}`;
  ctx.fillText(lente.subtitulo, M, yFrase - 140);

  ctx.fillStyle = COR.nome;
  const px = ajustarFonte(ctx, lente.nome, 700, 124, 72, TITULO, larg);
  ctx.font = `700 ${px}px ${TITULO}`;
  ctx.fillText(lente.nome, M, yFrase - 204);

  ctx.fillStyle = COR.kicker;
  ctx.font = `600 30px ${TEXTO}`;
  ctx.letterSpacing = "5px";
  ctx.fillText(`LENTE DO CICLO ${cicloNum} · O FRUTO`, M, yFrase - 204 - px - 28);
  ctx.letterSpacing = "0px";

  ctx.fillStyle = COR.frase;
  ctx.font = `400 46px ${TEXTO}`;
  for (const l of linhas) {
    ctx.fillText(l, M, y);
    y += alt;
  }
  return cv;
}

function blobDe(cv) {
  return new Promise((ok) => cv.toBlob((b) => ok(b), "image/png"));
}

/**
 * Janela com a prévia de um card 9:16 e Compartilhar / Baixar. Serve ao card da Lente e ao Card Meme.
 * @param {object} op
 * @param {string} op.titulo
 * @param {string} op.nota
 * @param {string} op.alt  descrição da imagem
 * @param {string} op.arquivo  nome do .png
 * @param {string} op.compartilhar  título enviado ao aparelho no compartilhamento
 * @param {() => Promise<HTMLCanvasElement>} op.gerar
 * @param {(acao: string) => void} [op.registrar]  telemetria: "aberto", "compartilhado" ou "baixado"
 */
export async function abrirPreviaStories({ titulo, nota, alt, arquivo: nomeArq, compartilhar, gerar, registrar = () => {} }) {
  const dlg = document.createElement("dialog");
  dlg.className = "pf-stories";
  dlg.setAttribute("aria-labelledby", "pf-stories-t");
  dlg.innerHTML = `
    <div class="pf-stories-caixa">
      <h2 id="pf-stories-t"></h2>
      <p class="pf-stories-nota"></p>
      <div class="pf-stories-previa" data-previa><p>Preparando o card…</p></div>
      <div class="pf-stories-acoes">
        <button type="button" class="an-btn" data-share hidden>Compartilhar nos Stories</button>
        <a class="an-btn-2" data-baixar hidden>Baixar imagem</a>
        <button type="button" class="an-btn-2" data-fechar>Fechar</button>
      </div>
      <p class="pf-stories-msg" data-msg role="status"></p>
    </div>`;
  dlg.querySelector("h2").textContent = titulo;
  dlg.querySelector(".pf-stories-nota").textContent = nota;
  document.body.append(dlg);
  let url = "";
  const fechar = () => dlg.close();
  dlg.addEventListener("close", () => {
    if (url) URL.revokeObjectURL(url);
    dlg.remove();
  });
  dlg.addEventListener("click", (e) => e.target === dlg && fechar());
  dlg.querySelector("[data-fechar]").addEventListener("click", fechar);
  dlg.showModal();
  registrar("aberto");

  const msg = dlg.querySelector("[data-msg]");
  try {
    const cv = await gerar();
    const blob = await blobDe(cv);
    if (!blob) throw new Error("sem imagem");
    url = URL.createObjectURL(blob);
    const img = document.createElement("img");
    img.src = url;
    img.alt = alt;
    dlg.querySelector("[data-previa]").replaceChildren(img);

    const baixar = dlg.querySelector("[data-baixar]");
    baixar.href = url;
    baixar.download = nomeArq;
    baixar.hidden = false;
    baixar.addEventListener("click", () => registrar("baixado"));

    const arquivo = new File([blob], nomeArq, { type: "image/png" });
    const share = dlg.querySelector("[data-share]");
    if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
      share.hidden = false;
      share.addEventListener("click", async () => {
        try {
          await navigator.share({ files: [arquivo], title: compartilhar });
          registrar("compartilhado");
        } catch (e) {
          if (e?.name !== "AbortError") msg.textContent = "Não deu para abrir o compartilhamento. Use “Baixar imagem” e poste pelo Instagram.";
        }
      });
    } else {
      msg.textContent = "Neste aparelho, baixe a imagem e poste pelo Instagram.";
    }
  } catch (_) {
    dlg.querySelector("[data-previa]").replaceChildren();
    msg.textContent = "Não deu para gerar o card agora. Tente de novo em instantes.";
  }
}

/** Card para Stories: só a Lente do Ciclo, com a frase dela. */
export function abrirCardStories(lente, cicloNum = 1, registrar) {
  return abrirPreviaStories({
    titulo: "Card para Stories",
    nota: "Gerado aqui no seu aparelho. Mostra só a sua lente e a frase dela: nada do seu perfil, do Caderno ou do Cofre.",
    alt: `Card da Lente do Ciclo ${cicloNum}: ${lente.nome}, ${lente.subtitulo}.`,
    arquivo: `lente-ciclo-${cicloNum}-${lente.slug}.png`,
    compartilhar: `Lente do Ciclo ${cicloNum} · ${lente.nome}`,
    gerar: () => gerarCanvasStories(lente, cicloNum),
    registrar,
  });
}
