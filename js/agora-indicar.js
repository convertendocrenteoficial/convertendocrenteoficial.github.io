// Ágora: o seletor de mídia (busca ou link), o formulário "Indicar" e a música-tema.

import { TIPOS_INDICACAO, api, el, icone, mensagemErro } from "./agora-dados.js";
import { pareceLink, parseMediaLink } from "./agora-links.js";
import { AgoraMediaPlayer, pararMidia } from "./agora-player.js";
import { somToqueLeve } from "./agora-sons.js";
import { dizer } from "./agora-aviso.js";

const ICONES = {
  livro: '<path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h10"/>',
  musica: '<path d="M9 18V5l10-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  filme: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 5v14M16 5v14M4 12h16"/>',
  documentario: '<rect x="3" y="7" width="12" height="10" rx="2"/><path d="m15 11 6-3v8l-6-3z"/>',
  podcast: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  artigo_video: '<path d="M6 3h9l4 4v14H6zM9 11h7M9 15h7"/>',
};
const BUSCA = { musica: "music", podcast: "podcast", livro: "book" };
const ONDE = { livro: "Título ou autor", musica: "Música ou artista", podcast: "Episódio ou programa" };

const campo = (rotulo, entrada) => el("label", { class: "ag-campo" }, el("span", { text: rotulo }), entrada);
const texto = (max, extra = {}) => el("input", { type: "text", maxlength: String(max), autocomplete: "off", ...extra });
const campoLink = () => el("input", { type: "url", maxlength: "600", inputmode: "url", autocapitalize: "off", autocomplete: "off", spellcheck: "false", placeholder: "https://" });

/**
 * Campo único. Livro busca enquanto digita; música e podcast, no botão ou no Enter (a Apple limita as buscas).
 * Um link colado também é reconhecido, sem precisar. aoEscolher(meta | null).
 * Devolve o nó; meta.title pode vir vazio quando é link colado.
 */
export function seletorMidia(tipo, aoEscolher) {
  const entrada = el("input", { type: "search", enterkeyhint: "search", maxlength: "600", autocomplete: "off", autocapitalize: "off", placeholder: ONDE[tipo], "aria-label": ONDE[tipo] });
  const lista = el("ul", { class: "ag-resultados" });
  const aviso = el("p", { class: "ag-nota", role: "status" });
  let espera = 0;
  let pedido = 0;
  const limpar = () => (lista.replaceChildren(), (aviso.textContent = ""));
  const escolher = (meta) => {
    somToqueLeve();
    limpar();
    entrada.value = "";
    aoEscolher(meta);
  };
  const linha = (meta) => {
    const selo = meta.provider === "biblioteca" ? el("em", { text: "Na Biblioteca" }) : null;
    const li = el("li", {},
      el("button", { type: "button", class: `ag-resultado${meta.kind === "book" ? " livro" : ""}`, onClick: () => escolher(meta) },
        miniatura(meta), el("span", {}, el("strong", { text: meta.title }), el("small", { text: [meta.subtitle, meta.year].filter(Boolean).join(" · ") }), selo)));
    if (meta.kind !== "book" && meta.preview_url) {
      const ouvir = el("button", { type: "button", class: "ag-ouvir", text: "Ouvir" });
      ouvir.addEventListener("click", () => {
        const p = AgoraMediaPlayer(meta);
        li.append(p);
        ouvir.remove();
        p.querySelector(".ag-play")?.click();
      });
      li.append(ouvir);
    }
    return li;
  };

  async function buscar(q) {
    const meu = ++pedido;
    aviso.textContent = "Buscando…";
    const daCasa = tipo === "livro" ? await api.buscarBiblioteca(q).catch(() => []) : [];
    if (meu !== pedido) return;
    lista.replaceChildren(...daCasa.map(linha));
    const r = await api.buscarMidia(BUSCA[tipo], q);
    if (meu !== pedido || !entrada.isConnected) return;
    lista.replaceChildren(...[...daCasa, ...r.items].map(linha));
    aviso.textContent = r.aviso || (lista.children.length ? "" : "Nada encontrado. Tente outro nome ou preencha à mão.");
  }
  entrada.addEventListener("input", () => {
    clearTimeout(espera);
    pedido++;
    const q = entrada.value.trim();
    if (pareceLink(q)) {
      const meta = parseMediaLink(q.replace(/^www\./i, "https://www."));
      if (meta && tipo !== "livro") return escolher(meta);
      limpar();
      aviso.textContent = tipo === "livro" ? "Para livro, busque pelo nome." : "Use um link que comece com https://";
      return;
    }
    if (q.length < 2) return limpar();
    if (tipo === "livro") espera = setTimeout(() => buscar(q), 400);
  });
  const agora = () => {
    const q = entrada.value.trim();
    if (q.length < 2 || pareceLink(q)) return entrada.focus();
    clearTimeout(espera);
    entrada.blur(); // recolhe o teclado para os resultados aparecerem
    buscar(q);
  };
  entrada.addEventListener("keydown", (e) => e.key === "Enter" && (e.preventDefault(), agora()));
  return el("div", { class: "ag-busca" },
    el("div", { class: "ag-busca-linha" }, entrada, el("button", { type: "button", class: "ag-bt-2", text: "Buscar", onClick: agora })), aviso, lista);
}

function miniatura(meta) {
  const m = el("span", { class: "ag-miniatura", "aria-hidden": "true" });
  if (meta.artwork_url) {
    const img = new Image();
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    img.onload = () => img.naturalWidth > 1 && m.replaceChildren(img);
    img.src = meta.artwork_url;
  }
  return m;
}

/** Formulário "Indicar". enviar(tipo, titulo, nota, meta) devolve true quando foi. */
export function formIndicar(enviar, status) {
  let tipo = null;
  let meta = null; // o que veio da busca ou de um link colado no campo único
  let manual = false;
  const corpo = el("div", { class: "ag-indicar" });
  const previa = el("div", { class: "ag-previa-midia" });
  const titulo = texto(120);
  const autor = texto(120);
  const link = campoLink();
  const nota = el("textarea", { maxlength: "140", rows: "2" });
  const botao = el("button", { type: "button", class: "ag-bt", text: "Enviar indicação" });

  const doLink = () => (link.value.trim() ? parseMediaLink(link.value) : null);
  const montarMeta = () => {
    if (meta) return meta;
    const m = doLink();
    const sub = autor.value.trim() || undefined;
    return m || sub ? { ...m, subtitle: sub, kind: m?.kind || (tipo === "livro" ? "book" : undefined) } : null;
  };
  let tocador = ""; // de que mídia é o player na tela
  const pintar = () => {
    const m = montarMeta();
    const t = titulo.value.trim() || m?.title || "";
    const chave = m || t ? JSON.stringify([m?.external_url, m?.preview_url, m?.artwork_url, m?.kind]) : "";
    const nome = previa.querySelector(".ag-midia-quem strong");
    // digitando: só troca o texto, sem remontar o player (o áudio não para)
    if (chave && chave === tocador && nome) return void (nome.textContent = t);
    tocador = chave;
    pararMidia();
    previa.replaceChildren(chave ? AgoraMediaPlayer(m || {}, { titulo: t }) : "");
  };
  // A cada letra: se a prévia só surgisse ao sair do campo, ela empurraria o botão bem na hora do toque.
  for (const c of [titulo, autor, link]) c.addEventListener("input", pintar);

  function campos() {
    tocador = "";
    const busca = BUSCA[tipo] && !manual;
    const semBusca = !BUSCA[tipo] || manual;
    const partes = [];
    if (busca && !meta)
      partes.push(seletorMidia(tipo, (m) => {
        meta = m;
        titulo.value = (m.title || "").slice(0, 120);
        campos();
        if (!titulo.value) titulo.focus();
      }), el("button", { type: "button", class: "ag-link", text: "Digitar manualmente", onClick: () => ((manual = true), campos()) }));
    if (meta)
      partes.push(campo("Título", titulo), el("button", { type: "button", class: "ag-link", text: "Trocar", onClick: () => ((meta = null), (titulo.value = ""), campos()) }));
    if (semBusca) {
      partes.push(campo("Título", titulo));
      if (tipo !== "artigo_video") partes.push(campo(tipo === "livro" ? "Autor (opcional)" : tipo === "musica" ? "Artista (opcional)" : tipo === "podcast" ? "Programa (opcional)" : "Direção ou ano (opcional)", autor));
      partes.push(campo("Link (opcional)", link));
      if (BUSCA[tipo]) partes.push(el("button", { type: "button", class: "ag-link", text: "Voltar à busca", onClick: () => ((manual = false), campos()) }));
    }
    corpo.replaceChildren(...partes, previa, campo("Por que lembrou desta pessoa (opcional)", nota), botao);
    pintar();
  }

  const grade = el("div", { class: "ag-formatos", role: "group", "aria-label": "Formato" }, Object.entries(TIPOS_INDICACAO).map(([v, t]) => {
    const b = el("button", { type: "button", class: "ag-formato", "aria-pressed": "false" }, icone(ICONES[v]), el("span", { text: t }));
    b.addEventListener("click", () => {
      tipo = v;
      meta = null;
      manual = false;
      titulo.value = autor.value = link.value = "";
      dizer(status, "");
      somToqueLeve();
      for (const x of grade.children) x.setAttribute("aria-pressed", String(x === b));
      campos();
    });
    return b;
  }));

  botao.addEventListener("click", async () => {
    dizer(status, "");
    if (!titulo.value.trim()) return titulo.isConnected ? titulo.focus() : dizer(status, "Escolha um item da lista ou digite manualmente.", "erro");
    if (link.isConnected && link.value.trim() && !doLink()) return dizer(status, "O link precisa começar com https://", "erro");
    botao.disabled = true;
    try {
      if (await enviar(tipo, titulo.value.trim(), nota.value, montarMeta())) {
        meta = null;
        titulo.value = autor.value = link.value = nota.value = "";
        campos();
      }
    } catch (err) {
      dizer(status, mensagemErro(err), "erro");
    } finally {
      botao.disabled = false;
    }
  });

  return el("div", {}, grade, corpo);
}

/** "Uma música que diz muito sobre mim": devolve o nó e o valor atual. */
export function campoMusica(inicial) {
  let atual = inicial || null;
  let trocada = false;
  const caixa = el("div", { class: "ag-musica" });
  const pintar = () => {
    pararMidia();
    const definir = (m) => {
      atual = m && (m.kind === "music" || m.kind === "video") ? m : null;
      trocada = true;
      pintar();
      if (m && !atual) caixa.append(el("p", { class: "ag-nota", text: "Use uma música do Spotify, do YouTube ou da busca." }));
    };
    caixa.replaceChildren(el("p", { class: "ag-musica-t", text: "Uma música que diz muito sobre mim (opcional)" }),
      ...(atual
        ? [AgoraMediaPlayer(atual, { titulo: atual.title || "Minha música" }), el("button", { type: "button", class: "ag-link", text: "Trocar ou remover", onClick: () => definir(null) })]
        : [seletorMidia("musica", definir)]));
  };
  pintar();
  return { no: caixa, valor: () => atual, mudou: () => trocada };
}
