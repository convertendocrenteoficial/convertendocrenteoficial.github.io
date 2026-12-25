// Card para Stories (1080×1920), gerado 100% no aparelho (canvas), em 5 ângulos: A Lente, O Espelho,
// Minha Tensão, Meu Foco e Semana. Frases e seleção: js/espelho-stories-dados.js.
// Regra: o card recebe só a whitelist fechada de `montarWhitelistStories`. NUNCA leva nome, e-mail, notas, dados sensíveis,
// Convicção em Exame, sinais do Cofre ou texto do Caderno.

import { imagemLente } from "./perfil-dados.js";
import { MODOS, resolverCardStories } from "./espelho-stories-dados.js";

const W = 1080;
const H = 1920;
// Limites da matriz: o texto não passa de 4 linhas nem cobre o rosto do filósofo.
export const MAX_LINHAS = 4;
export const MIN_Y = 950;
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
function quebrar(ctx, texto, largura) {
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

function ajustarFonte(ctx, texto, peso, maxPx, minPx, familia, largura) {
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

/**
 * Desenha o card. `lente` só escolhe o retrato; `card` vem de resolverCardStories.
 * `reuso` ({ cv, img }) evita criar 158 telas na auditoria do laboratório.
 * @returns {{ cv: HTMLCanvasElement, medidas: { caracteres: number, linhas: number, y: number, largura: number, cabe: boolean } }}
 */
export async function gerarCanvasStories(lente, card, reuso = {}) {
  try {
    await Promise.all([
      document.fonts.load(`700 120px "Bodoni Moda"`),
      document.fonts.load(`400 40px "Inter"`),
      document.fonts.load(`600 40px "Inter"`),
    ]);
    await document.fonts.ready;
  } catch (_) {}

  const cv = reuso.cv || document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = COR.fundo;
  ctx.fillRect(0, 0, W, H);

  desenharRetrato(ctx, reuso.img || (await carregarImagem(imagemLente(lente.slug))), lente);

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
  const linhas = quebrar(ctx, card.frase, larg);
  const alt = 66;
  let y = H - 260 - (linhas.length - 1) * alt;
  const yFrase = y;

  // Linha fina carmim, subtítulo, nome e kicker acima da frase.
  ctx.fillStyle = COR.linha;
  ctx.fillRect(M, yFrase - 96, 140, 4);

  ctx.fillStyle = COR.sub;
  ctx.font = `400 40px ${TEXTO}`;
  ctx.fillText(card.subtitulo, M, yFrase - 140);

  ctx.fillStyle = COR.nome;
  const px = ajustarFonte(ctx, card.titulo, 700, 124, 72, TITULO, larg);
  ctx.font = `700 ${px}px ${TITULO}`;
  ctx.fillText(card.titulo, M, yFrase - 204);

  ctx.fillStyle = COR.kicker;
  ctx.letterSpacing = "5px";
  const pxSelo = ajustarFonte(ctx, card.selo, 600, 30, 22, TEXTO, larg);
  ctx.font = `600 ${pxSelo}px ${TEXTO}`;
  const larguras = [ctx.measureText(card.selo).width];
  ctx.fillText(card.selo, M, yFrase - 204 - px - 28);
  ctx.letterSpacing = "0px";

  ctx.fillStyle = COR.frase;
  ctx.font = `400 46px ${TEXTO}`;
  for (const l of linhas) {
    ctx.fillText(l, M, y);
    larguras.push(ctx.measureText(l).width);
    y += alt;
  }
  ctx.font = `700 ${px}px ${TITULO}`;
  larguras.push(ctx.measureText(card.titulo).width);
  ctx.font = `400 40px ${TEXTO}`;
  larguras.push(ctx.measureText(card.subtitulo).width);
  const topoBloco = yFrase - 204 - px - 28 - pxSelo; // alto do selo: onde o texto começa sobre o retrato
  const largura = Math.ceil(Math.max(...larguras));
  const medidas = { caracteres: card.frase.length, linhas: linhas.length, y: topoBloco, largura };
  medidas.cabe = medidas.linhas <= MAX_LINHAS && topoBloco >= MIN_Y && largura <= larg;
  return { cv, medidas };
}

function blobDe(cv) {
  return new Promise((ok) => cv.toBlob((b) => ok(b), "image/png"));
}

const NOTA = "Gerado aqui no seu aparelho. Mostra apenas a leitura de treino que você escolher: nunca seu nome, suas notas, sua trajetória ou o que está no Caderno e no Cofre.";

/**
 * Janela com as abas, a prévia, a enquete sugerida e Compartilhar / Baixar.
 * @param {object} whitelist  o que `montarWhitelistStories` devolve
 * @param {object} [op]
 * @param {() => Promise<object>} [op.lerSemana]  a whitelist com os últimos 7 dias, lida só quando a aba Semana abre
 * @param {(acao: string, modo: string) => void} [op.registrar]  telemetria: "aberto", "compartilhado" ou "baixado"
 * @param {HTMLElement} [op.painel]  painel do laboratório de testes (js/stories-laboratorio.js)
 * @param {(estado: object) => void} [op.aoDesenhar]  avisa o laboratório a cada card desenhado
 * @returns {{ trocar: (whitelist: object, modo?: string) => void }}
 */
export function abrirCardStories(whitelist, { lerSemana = null, registrar = () => {}, painel = null, aoDesenhar = () => {} } = {}) {
  const abas = MODOS.filter((a) => painel || (a.k === "semana" ? lerSemana : resolverCardStories(whitelist, a.k).disponivel));
  const dlg = document.createElement("dialog");
  dlg.className = "pf-stories";
  dlg.setAttribute("aria-labelledby", "pf-stories-t");
  dlg.innerHTML = `
    <div class="pf-stories-caixa">
      <h2 id="pf-stories-t" tabindex="-1" autofocus>Card para Stories</h2>
      <p class="pf-stories-nota">${NOTA}</p>
      <div class="pf-stories-abas" role="group" aria-label="Escolha o card">
        ${abas.map((a) => `<button type="button" class="pf-filtro" data-modo="${a.k}" aria-pressed="false">${a.t}</button>`).join("")}
      </div>
      <div class="pf-stories-previa" data-previa></div>
      <button type="button" class="pf-stories-outra" data-outra hidden></button>
      <div class="pf-stories-enquete" data-enquete hidden>
        <p><small>Sugestão de enquete</small><strong data-pergunta></strong><span data-opcoes></span></p>
        <button type="button" class="pf-mini-bt" data-copiar>Copiar texto da enquete</button>
      </div>
      <p class="pf-stories-msg" data-msg role="status"></p>
      <div class="pf-stories-acoes">
        <button type="button" class="an-btn" data-share hidden>Compartilhar nos Stories</button>
        <a class="an-btn-2" data-baixar hidden>Baixar imagem</a>
        <button type="button" class="an-btn-2" data-fechar>Fechar</button>
      </div>
    </div>`;
  document.body.append(dlg);
  const $ = (nome) => dlg.querySelector(`[data-${nome}]`);
  const [previa, outra, enquete, copiar, share, baixar, msg] = ["previa", "outra", "enquete", "copiar", "share", "baixar", "msg"].map($);
  const passos = {}; // toques em "Outra frase", por modo
  let modo = "lente";
  let atual = null; // { card, arquivo } que está na tela
  let url = "";
  let vez = 0; // só o último pedido de desenho vale

  const aviso = (texto) => {
    const p = document.createElement("p");
    p.textContent = texto;
    previa.replaceChildren(p);
  };

  async function mostrar() {
    const minha = ++vez;
    atual = null;
    msg.textContent = "";
    for (const b of [outra, enquete, share, baixar]) b.hidden = true;
    previa.classList.remove("vazia");
    dlg.querySelectorAll("[data-modo]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.modo === modo)));
    aviso("Preparando o card…");
    try {
      if (modo === "semana" && !whitelist.semanaResumo && lerSemana) {
        const comSemana = await lerSemana();
        if (minha !== vez) return;
        whitelist = comSemana;
      }
      const { lente, cicloNum } = whitelist;
      const card = resolverCardStories(whitelist, modo, passos[modo] || 0);
      if (!card.disponivel) {
        previa.classList.add("vazia");
        aviso(card.avisoIndisponivel);
        aoDesenhar({ whitelist, modo, card, medidas: null });
        return;
      }
      const { cv, medidas } = await gerarCanvasStories(lente, card);
      if (minha !== vez) return;
      const blob = await blobDe(cv);
      if (minha !== vez || !dlg.isConnected) return;
      if (!blob) throw new Error("sem imagem");
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(blob);
      const nomeArq = `ofruto-ciclo-${cicloNum}-${modo}-${lente.slug}.png`;
      const img = document.createElement("img");
      img.src = url;
      img.alt = `${card.selo}. ${card.titulo}, ${card.subtitulo}. ${card.frase}`;
      previa.replaceChildren(img);
      atual = { card, arquivo: new File([blob], nomeArq, { type: "image/png" }) };

      outra.hidden = card.totalVariacoes < 2;
      outra.textContent = `Outra frase (${card.indiceAtual + 1}/${card.totalVariacoes})`;
      if (card.enquete) {
        enquete.hidden = false;
        copiar.textContent = "Copiar texto da enquete";
        $("pergunta").textContent = card.enquete.p;
        $("opcoes").textContent = card.enquete.o.join(" / ");
      }
      baixar.href = url;
      baixar.download = nomeArq;
      baixar.hidden = false;
      share.hidden = !navigator.canShare?.({ files: [atual.arquivo] });
      aoDesenhar({ whitelist, modo, card, medidas });
      if (share.hidden) msg.textContent = "Neste aparelho, baixe a imagem e poste pelo Instagram.";
    } catch (_) {
      if (minha !== vez) return;
      previa.replaceChildren();
      msg.textContent = "Não deu para gerar o card agora. Tente de novo em instantes.";
    }
  }

  dlg.addEventListener("close", () => {
    vez++;
    if (url) URL.revokeObjectURL(url);
    dlg.remove();
  });
  dlg.addEventListener("click", (e) => {
    if (e.target === dlg) return dlg.close();
    const aba = e.target.closest("[data-modo]");
    if (!aba || (aba.dataset.modo === modo && atual)) return;
    modo = aba.dataset.modo;
    aba.scrollIntoView({ inline: "center", block: "nearest" });
    mostrar();
  });
  $("fechar").addEventListener("click", () => dlg.close());
  outra.addEventListener("click", () => {
    passos[modo] = (passos[modo] || 0) + 1;
    mostrar();
  });
  copiar.addEventListener("click", async () => {
    if (!atual) return;
    const { p, o } = atual.card.enquete;
    try {
      await navigator.clipboard.writeText(`${p}\n${o.join("\n")}`);
      copiar.textContent = "Copiado";
    } catch (_) {
      msg.textContent = "Não deu para copiar agora. Segure o dedo no texto da enquete para copiar.";
    }
  });
  share.addEventListener("click", async () => {
    if (!atual) return;
    try {
      await navigator.share({ files: [atual.arquivo], title: atual.card.selo });
      registrar("compartilhado", modo);
    } catch (e) {
      if (e?.name !== "AbortError") msg.textContent = "Não deu para abrir o compartilhamento. Use “Baixar imagem” e poste pelo Instagram.";
    }
  });
  baixar.addEventListener("click", () => registrar("baixado", modo));
  if (painel) msg.after(painel);
  dlg.showModal();
  registrar("aberto", modo);
  mostrar();
  return {
    trocar(nova, novoModo = modo) {
      whitelist = nova;
      modo = novoModo;
      mostrar();
    },
  };
}
