// Card preto para Stories (1080×1920) de um Desafio, montado no aparelho.
// Recebe SÓ o card_texto (genérico, do acervo): nunca nome, resposta, gabarito ou dado do membro.

const W = 1080;
const H = 1920;
const M = 118;
const TITULO = '"Newsreader", Georgia, "Times New Roman", serif';
const TEXTO = '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
// A maçã do "Fruto" (mesma silhueta de js/icones-3d.js), em caixa de 48×48.
const MACA = "M24 13.5c-5-4.5-18-3.5-18 10.5 0 10 6.5 20.5 12.5 20.5 2.5 0 3.5-1.2 5.5-1.2s3 1.2 5.5 1.2C35.5 44.5 42 34 42 24c0-14-13-15-18-10.5z";
const FOLHA = "M27.5 9.5C29.5 4.5 34 2.5 40 3.5 38.5 9 34 11.5 27.5 9.5z";

function quebrar(ctx, texto, largura) {
  const linhas = [];
  let atual = "";
  for (const p of String(texto).trim().split(/\s+/)) {
    const teste = atual ? `${atual} ${p}` : p;
    if (ctx.measureText(teste).width > largura && atual) {
      linhas.push(atual);
      atual = p;
    } else atual = teste;
  }
  if (atual) linhas.push(atual);
  return linhas;
}

// Linhas equilibradas: estreita a caixa enquanto o número de linhas não aumenta.
function equilibrar(ctx, texto, largura) {
  let linhas = quebrar(ctx, texto, largura);
  for (let l = largura - 20; l > largura * 0.6; l -= 20) {
    const t = quebrar(ctx, texto, l);
    if (t.length > linhas.length) break;
    linhas = t;
  }
  return linhas;
}

export async function gerarCanvasDesafio(cardTexto) {
  try {
    await Promise.all([document.fonts.load(`500 70px "Newsreader"`), document.fonts.load(`500 36px "Inter"`)]);
  } catch (_) {}
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  let px = 76;
  let linhas;
  for (; ; px -= 2) {
    ctx.font = `500 ${px}px ${TITULO}`;
    linhas = equilibrar(ctx, cardTexto, W - M * 2);
    if (linhas.length <= 7 || px <= 52) break;
  }
  const alt = Math.round(px * 1.28);
  const topo = Math.max(330, Math.round(H * 0.34 - (linhas.length * alt) / 2));
  linhas.forEach((l, i) => ctx.fillText(l, W / 2, topo + i * alt + alt / 2));

  // Rodapé: acima da faixa que o Instagram cobre com a caixa de resposta.
  const escala = 1.7;
  ctx.save();
  ctx.translate(W / 2 - 24 * escala, 1540);
  ctx.scale(escala, escala);
  ctx.fill(new Path2D(MACA));
  ctx.fill(new Path2D(FOLHA));
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.stroke(new Path2D("M24 13c0-4 .8-7 3.5-9.8"));
  ctx.restore();
  ctx.font = `500 34px ${TEXTO}`;
  ctx.fillText("fruto", W / 2, 1656);
  return cv;
}

const paraBlob = (cv) => new Promise((ok) => cv.toBlob(ok, "image/png"));

/** Janela com a prévia, Compartilhar e Baixar. */
export async function abrirCardDesafio(cardTexto, registrar = () => {}) {
  const dlg = document.createElement("dialog");
  dlg.className = "ds-card";
  dlg.setAttribute("aria-labelledby", "ds-card-t");
  dlg.innerHTML = `
    <div class="ds-card-caixa">
      <h2 id="ds-card-t">Card para Stories</h2>
      <p class="ds-nota">Só o texto do desafio: sem o seu nome, sem a sua resposta e sem o gabarito.</p>
      <div class="ds-card-previa" data-previa><p>Preparando o card…</p></div>
      <div class="ds-acoes">
        <button type="button" class="ds-bt ds-bt-forte" data-share hidden>Compartilhar</button>
        <a class="ds-bt" data-baixar hidden>Baixar imagem</a>
        <button type="button" class="ds-bt" data-fechar>Fechar</button>
      </div>
      <p class="ds-nota" data-msg role="status"></p>
    </div>`;
  document.body.append(dlg);
  let url = "";
  dlg.addEventListener("close", () => {
    if (url) URL.revokeObjectURL(url);
    dlg.remove();
  });
  dlg.addEventListener("click", (e) => e.target === dlg && dlg.close());
  dlg.querySelector("[data-fechar]").addEventListener("click", () => dlg.close());
  dlg.showModal();
  registrar("aberto");

  const msg = dlg.querySelector("[data-msg]");
  try {
    const blob = await paraBlob(await gerarCanvasDesafio(cardTexto));
    if (!blob) throw new Error("sem imagem");
    url = URL.createObjectURL(blob);
    const img = document.createElement("img");
    img.src = url;
    img.alt = `Card preto com o texto: ${cardTexto}`;
    dlg.querySelector("[data-previa]").replaceChildren(img);
    const baixar = dlg.querySelector("[data-baixar]");
    baixar.href = url;
    baixar.download = "fruto-desafio.png";
    baixar.hidden = false;
    baixar.addEventListener("click", () => registrar("baixado"));
    const arquivo = new File([blob], "fruto-desafio.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [arquivo] })) {
      const share = dlg.querySelector("[data-share]");
      share.hidden = false;
      share.addEventListener("click", async () => {
        try {
          await navigator.share({ files: [arquivo] });
          registrar("compartilhado");
        } catch (e) {
          if (e?.name !== "AbortError") msg.textContent = "Não deu para abrir o compartilhamento. Use “Baixar imagem”.";
        }
      });
    } else msg.textContent = "Neste aparelho, baixe a imagem e poste pelo Instagram.";
  } catch (_) {
    dlg.querySelector("[data-previa]").replaceChildren();
    msg.textContent = "Não deu para gerar o card agora. Tente de novo em instantes.";
  }
}
