// Card preto para Stories (1080×1920) de um Desafio, montado no aparelho.
// Recebe SÓ o card_texto (genérico, do acervo): nunca nome, resposta, gabarito ou dado do membro.

const W = 1080;
const H = 1920;
// Medidas do gabarito oficial do fRuto. A faixa de y = 900 a 1520 fica sempre preta e livre para as figurinhas do Instagram.
const LARGURA = 590;
const CENTRO_Y = 650;
const LIMITE_Y = 890;
const ENTRELINHA = 1.35;
const FONTE = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Inter", system-ui, sans-serif';
const LOGO = { src: new URL("../fruto-logo.png", import.meta.url).href, largura: 100, topo: 1559 };

let logoPronta = null;
// A logo é carregada e decodificada antes do desenho. Se falhar, o card não é gerado (nunca sai sem a logo).
function carregarLogo() {
  logoPronta ??= (async () => {
    const img = new Image();
    await new Promise((ok, erro) => {
      img.onload = ok;
      img.onerror = () => erro(new Error("logo indisponível"));
      img.src = LOGO.src;
    });
    await img.decode?.().catch(() => {});
    if (!img.naturalWidth) throw new Error("logo indisponível");
    return img;
  })().catch((e) => {
    logoPronta = null;
    throw e;
  });
  return logoPronta;
}

// Usa o menor número de linhas que cabe na largura e, com ele, a quebra mais equilibrada,
// sem deixar uma palavra sozinha na última linha.
function quebrar(ctx, texto) {
  // O emoji anda sempre junto da palavra vizinha: nunca fica sozinho numa linha.
  const p = [];
  for (const parte of String(texto).trim().split(/\s+/)) {
    const so = !/[\p{L}\p{N}]/u.test(parte);
    if (p.length && (so || !/[\p{L}\p{N}]/u.test(p[p.length - 1]))) p[p.length - 1] += ` ${parte}`;
    else p.push(parte);
  }
  const larg = (i, j) => ctx.measureText(p.slice(i, j).join(" ")).width;
  let n = 1;
  for (let i = 0, j = 1; j <= p.length; j++) {
    if (larg(i, j) > LARGURA && j - 1 > i) {
      n++;
      i = j - 1;
    }
  }
  const alvo = larg(0, p.length) / n;
  const memo = new Map();
  const melhor = (i, resta) => {
    const chave = `${i}:${resta}`;
    if (memo.has(chave)) return memo.get(chave);
    let r = { custo: Infinity, linhas: [] };
    for (let j = resta === 1 ? p.length : i + 1; j <= p.length - (resta - 1); j++) {
      const w = larg(i, j);
      if (w > LARGURA && j > i + 1) break;
      const orfa = resta === 1 && n > 1 && j - i === 1 ? 1e6 : 0;
      const depois = resta === 1 ? { custo: 0, linhas: [] } : melhor(j, resta - 1);
      const custo = (w - alvo) ** 2 + orfa + depois.custo;
      if (custo < r.custo) r = { custo, linhas: [p.slice(i, j).join(" "), ...depois.linhas] };
    }
    memo.set(chave, r);
    return r;
  };
  return melhor(0, n).linhas;
}

export async function gerarCanvasDesafio(cardTexto) {
  // Na Apple a letra é a SF Pro do próprio aparelho; nos outros, a Inter do site.
  const [logo] = await Promise.all([carregarLogo(), document.fonts.load('500 48px "Inter"').catch(() => {})]);
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  let px = 48;
  let linhas;
  for (; ; px--) {
    ctx.font = `500 ${px}px ${FONTE}`;
    linhas = quebrar(ctx, cardTexto);
    if (linhas.length <= 7 || px <= 36) break;
  }
  const alt = Math.round(px * ENTRELINHA);
  const bloco = linhas.length * alt;
  const topo = Math.min(CENTRO_Y - bloco / 2, LIMITE_Y - bloco);
  // 0,71 = altura das maiúsculas: centraliza a letra dentro da linha.
  const base = topo + (alt + px * 0.71) / 2;
  linhas.forEach((l, i) => ctx.fillText(l, W / 2, Math.round(base + i * alt)));

  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(logo, (W - LOGO.largura) / 2, LOGO.topo, LOGO.largura, (LOGO.largura * logo.naturalHeight) / logo.naturalWidth);
  return cv;
}

const paraBlob = (cv) => new Promise((ok) => cv.toBlob(ok, "image/png"));

/** Janela com a prévia, Compartilhar e Baixar. Os Guias usam a mesma janela, com o aviso e o arquivo deles. */
export async function abrirCardDesafio(cardTexto, registrar = () => {}, { nota = "Só o texto do desafio: sem o seu nome, sem a sua resposta e sem o gabarito.", arquivo: nomeArquivo = "fRuto-desafio.png" } = {}) {
  const dlg = document.createElement("dialog");
  dlg.className = "ds-card";
  dlg.setAttribute("aria-labelledby", "ds-card-t");
  dlg.innerHTML = `
    <div class="ds-card-caixa">
      <h2 id="ds-card-t">Card para Stories</h2>
      <p class="ds-nota" data-nota></p>
      <div class="ds-card-previa" data-previa><p>Preparando o card…</p></div>
      <div class="ds-acoes">
        <button type="button" class="ds-bt ds-bt-forte" data-share hidden>Compartilhar</button>
        <a class="ds-bt" data-baixar hidden>Baixar imagem</a>
        <button type="button" class="ds-bt" data-fechar>Fechar</button>
      </div>
      <p class="ds-nota" data-msg role="status"></p>
    </div>`;
  dlg.querySelector("[data-nota]").textContent = nota;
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
    baixar.download = nomeArquivo;
    baixar.hidden = false;
    baixar.addEventListener("click", () => registrar("baixado"));
    const arquivo = new File([blob], nomeArquivo, { type: "image/png" });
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
