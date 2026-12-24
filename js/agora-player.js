// AgoraMediaPlayer: o mesmo cartão na prévia, na Caixa de Sinais, no card do membro e no editor.
// Um só som por vez. O play é um pedido da pessoa, então toca mesmo com o "Som" dos efeitos desligado.
// Nada é baixado antes do toque (o player de fora só é montado no play).

import { el, icone } from "./agora-dados.js";
import { EMBEDS, dominio, seguro } from "./agora-links.js";

const PLAY = '<path d="M8 5v14l11-7z"/>';
const PAUSA = '<path d="M9 5v14M15 5v14"/>';
const FOLHA = '<path d="M6 3h9l4 4v14H6zM9 11h7M9 15h7"/>';
const TELA = '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 5v14M16 5v14M4 12h16"/>';
const NOTA = '<path d="M9 18V5l10-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>';

let parar = null; // encerra quem está tocando
let tocando = null; // áudio tocando ou player de fora aberto: os efeitos da tela se calam
export const midiaTocando = () => Boolean(tocando);
export function pararMidia() {
  parar?.();
  parar = null;
  tocando = null;
}

const dois = (n) => String(Math.floor(n)).padStart(2, "0");
const tempo = (s) => (!Number.isFinite(s) ? "–:––" : s < 3600 ? `${Math.floor(s / 60)}:${dois(s % 60)}` : `${Math.floor(s / 3600)}:${dois((s % 3600) / 60)}:${dois(s % 60)}`);
const fora = (url, texto, classe = "ag-midia-link") => el("a", { class: classe, href: url, target: "_blank", rel: "noopener noreferrer", text: texto });

function capa(meta, titulo) {
  const livro = meta.kind === "book";
  const c = el("span", { class: `ag-capa${livro ? " livro" : ""}`, "aria-hidden": "true" },
    livro ? el("span", { class: "ag-capa-texto", text: titulo }) : icone(meta.kind === "music" || meta.kind === "podcast" ? NOTA : meta.kind === "video" ? TELA : FOLHA));
  const url = seguro(meta.artwork_url);
  if (url) {
    const img = new Image();
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    img.onload = () => img.naturalWidth > 1 && c.replaceChildren(img); // a Open Library responde 1x1 quando não há capa
    img.src = url;
  }
  return c;
}

function audio(meta, url) {
  let som = null;
  const botao = el("button", { type: "button", class: "ag-play", "aria-label": "Tocar" }, icone(PLAY));
  const barra = el("input", { type: "range", min: "0", max: "1000", value: "0", disabled: true, "aria-label": "Posição do áudio" });
  const marca = el("span", { class: "ag-tempo", text: "" });
  const pintar = (tocando) => {
    botao.replaceChildren(icone(tocando ? PAUSA : PLAY));
    botao.setAttribute("aria-label", tocando ? "Pausar" : "Tocar");
  };
  const criar = () => {
    som = new Audio();
    som.preload = "none"; // um episódio inteiro não pode baixar no 4G antes do toque
    som.src = url;
    som.addEventListener("timeupdate", () => {
      barra.value = String(Math.round((som.currentTime / (som.duration || 1)) * 1000) || 0);
      marca.textContent = `${tempo(som.currentTime)} / ${tempo(som.duration)}`;
    });
    som.addEventListener("loadedmetadata", () => (barra.disabled = !Number.isFinite(som.duration)));
    const este = som;
    som.addEventListener("play", () => ((tocando = este), pintar(true)));
    som.addEventListener("pause", () => (tocando === este && (tocando = null), pintar(false)));
    som.addEventListener("error", () => (marca.textContent = "Não tocou. Use o link."));
  };
  botao.addEventListener("click", () => {
    if (!som) criar();
    if (!som.paused) return som.pause();
    pararMidia();
    const este = som;
    parar = () => este.pause();
    som.play().catch(() => (marca.textContent = "Não tocou. Use o link.")); // direto no toque: exigência do iPhone
  });
  barra.addEventListener("input", () => som?.duration && (som.currentTime = (barra.value / 1000) * som.duration));
  return { botao, linha: el("div", { class: "ag-progresso" }, barra, marca) };
}

function embutido(meta, url, titulo) {
  const palco = el("div", { class: "ag-embed", hidden: true });
  const botao = el("button", { type: "button", class: "ag-play", "aria-label": `Tocar no ${meta.provider === "spotify" ? "Spotify" : "YouTube"}` }, icone(PLAY));
  const fechar = () => {
    if (tocando === palco) tocando = null;
    palco.replaceChildren();
    palco.hidden = true;
    botao.hidden = false;
  };
  botao.addEventListener("click", () => {
    pararMidia();
    const video = meta.provider === "youtube";
    palco.className = `ag-embed ag-embed-${video ? "video" : /\/(track|episode)\//.test(url) ? "faixa" : "lista"}`;
    palco.replaceChildren(el("iframe", { src: video ? `${url}?autoplay=1&rel=0&playsinline=1` : url, title: titulo, allow: "autoplay; encrypted-media; fullscreen", loading: "lazy", referrerpolicy: "strict-origin-when-cross-origin" }));
    palco.hidden = false;
    botao.hidden = true;
    parar = fechar;
    tocando = palco; // Spotify e YouTube não contam quando pausam: enquanto o player estiver aberto, silêncio
  });
  return { botao, palco };
}

/** meta = media_meta guardada; titulo = o que a pessoa escreveu (vale mais que o título da fonte). */
export function AgoraMediaPlayer(meta = {}, { titulo = meta.title, subtitulo = meta.subtitle } = {}) {
  const preview = meta.kind !== "book" && seguro(meta.preview_url);
  const embed = EMBEDS.test(meta.embed_url || "") ? meta.embed_url : null;
  const link = seguro(meta.external_url);
  const nome = titulo || dominio(link) || "Mídia";
  const toque = preview ? audio(meta, preview) : embed ? embutido(meta, embed, nome) : null;

  const detalhe = meta.kind === "book" ? [meta.year, meta.page_count && `${meta.page_count} págs.`].filter(Boolean).join(" • ") : "";
  let sinopse = null;
  if (meta.description_snippet) {
    sinopse = el("button", { type: "button", class: "ag-sinopse", "aria-expanded": "false", text: meta.description_snippet });
    sinopse.addEventListener("click", () => sinopse.setAttribute("aria-expanded", String(sinopse.getAttribute("aria-expanded") !== "true")));
  }
  const rotuloLink = meta.kind === "book" ? "Ver ficha"
    : preview && meta.provider === "itunes" ? `Ouvir completa no ${meta.kind === "podcast" ? "Apple Podcasts" : "Apple Music"}`
    : meta.provider === "spotify" ? "Abrir no Spotify" : meta.provider === "youtube" ? "Abrir no YouTube" : "Abrir link";
  const interno = meta.provider === "biblioteca" && meta.slug;

  return el("div", { class: "ag-midia" },
    el("div", { class: "ag-midia-topo" }, capa(meta, nome),
      el("div", { class: "ag-midia-quem" }, el("strong", { text: nome }), subtitulo ? el("span", { text: subtitulo }) : null,
        detalhe ? el("small", { text: detalhe }) : null,
        !toque && meta.provider === "link" && link ? el("span", { class: "ag-dominio", text: dominio(link) }) : null),
      toque?.botao),
    toque?.linha, toque?.palco, sinopse,
    interno ? el("a", { class: "ag-midia-link", href: `conteudos.html#ler=${encodeURIComponent(meta.slug)}`, text: "Abrir na Biblioteca" })
      : link ? fora(link, rotuloLink) : null);
}
