// Molde de mídia reutilizável para "analise_debate" e "guia_leitura_ficcao".
// Slots opcionais: youtube_id, audio_url, pdf_url. Slot vazio/NULL = não aparece (o layout não quebra).
// - YouTube: só a capa carrega; o iframe (youtube-nocookie) entra quando a pessoa aperta play.
// - Áudio: <audio controls preload="none"> (nada é baixado até dar play). MP3 externo, ex.: Cloudflare R2.
// - PDF: link externo (Google Drive, bucket...).
// Uso em HTML estático: <div data-molde-midia data-youtube-id="..." data-audio-url="" data-pdf-url=""></div>
// Uso em JS: montarMidia({ youtube_id, audio_url, pdf_url, titulo, capitulos })

const ESTILO = `
.mm{display:grid;gap:12px}
.mm-video{position:relative;aspect-ratio:16/9;width:100%;overflow:hidden;border-radius:14px;background:#111113}
.mm-capa{position:absolute;inset:0;width:100%;height:100%;padding:0;border:0;background:#111113;cursor:pointer;display:block}
.mm-capa img{width:100%;height:100%;object-fit:cover;display:block}
.mm-play{position:absolute;left:50%;top:50%;width:68px;height:68px;margin:-34px 0 0 -34px;border-radius:50%;background:rgba(148,0,8,.92);box-shadow:0 10px 30px rgba(0,0,0,.5);display:grid;place-items:center;transition:transform .15s}
.mm-play::before{content:"";margin-left:5px;border-style:solid;border-width:13px 0 13px 21px;border-color:transparent transparent transparent #fff}
.mm-capa:hover .mm-play,.mm-capa:focus-visible .mm-play{transform:scale(1.07)}
.mm-capa:focus-visible{outline:3px solid #F4515C;outline-offset:-3px}
.mm-video iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.mm-audio{width:100%;max-width:100%}
.mm-pdf{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:10px 18px;border-radius:999px;border:1px solid currentColor;color:inherit;text-decoration:none;font-weight:600;justify-self:start}
.mm-pdf:hover{opacity:.85}
.mm [hidden]{display:none!important}
`;

function garantirEstilo() {
  if (document.getElementById("mm-estilo")) return;
  const st = document.createElement("style");
  st.id = "mm-estilo";
  st.textContent = ESTILO;
  document.head.appendChild(st);
}

// Aceita o ID puro ou links youtu.be / youtube.com/watch?v= / /embed/ / /shorts/ / /live/.
export function extrairYoutubeId(valor) {
  const s = String(valor || "").trim();
  if (!s) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    const host = u.hostname.replace(/^www\.|^m\./, "");
    let id = null;
    if (host === "youtu.be") id = u.pathname.split("/")[1];
    else if (/(^|\.)youtube(-nocookie)?\.com$/.test(host)) {
      id = u.searchParams.get("v") || (u.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/) || [])[1];
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch (_) {
    return null;
  }
}

function urlHttps(v) {
  const s = String(v || "").trim();
  return /^https:\/\//i.test(s) ? s : null;
}

function criarVideo(id, titulo) {
  const box = document.createElement("div");
  box.className = "mm-video";

  const capa = document.createElement("button");
  capa.type = "button";
  capa.className = "mm-capa";
  capa.setAttribute("aria-label", `Assistir ao vídeo${titulo ? ": " + titulo : ""}`);
  const img = document.createElement("img");
  img.alt = "";
  img.loading = "lazy";
  img.decoding = "async";
  img.width = 1280;
  img.height = 720;
  img.src = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
  // maxresdefault nem sempre existe: dá erro ou volta a miniatura cinza de 120px. Nos dois casos, usa hqdefault.
  const reserva = () => {
    if (!img.dataset.reserva) {
      img.dataset.reserva = "1";
      img.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
    }
  };
  img.addEventListener("error", reserva);
  img.addEventListener("load", () => {
    if (img.naturalWidth > 0 && img.naturalWidth <= 120) reserva();
  });
  const play = document.createElement("span");
  play.className = "mm-play";
  play.setAttribute("aria-hidden", "true");
  capa.append(img, play);
  box.append(capa);

  const tocar = (inicio = 0) => {
    const t = Math.max(0, Math.floor(Number(inicio) || 0));
    const f = document.createElement("iframe");
    f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1${t ? "&start=" + t : ""}`;
    f.title = titulo ? `Vídeo: ${titulo}` : "Vídeo";
    f.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    f.setAttribute("allow", "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share");
    f.setAttribute("allowfullscreen", "");
    box.replaceChildren(f);
  };
  capa.addEventListener("click", () => tocar(0));
  return { box, tocar };
}

export function montarMidia({ youtube_id, audio_url, pdf_url, titulo = "", rotuloPdf = "Abrir o PDF" } = {}) {
  garantirEstilo();
  const raiz = document.createElement("div");
  raiz.className = "mm";
  let tocar = null;

  const id = extrairYoutubeId(youtube_id);
  if (id) {
    const v = criarVideo(id, titulo);
    raiz.append(v.box);
    tocar = v.tocar;
  }
  const audio = urlHttps(audio_url);
  if (audio) {
    const a = document.createElement("audio");
    a.className = "mm-audio";
    a.controls = true;
    a.preload = "none";
    a.src = audio;
    raiz.append(a);
  }
  const pdf = urlHttps(pdf_url);
  if (pdf) {
    const l = document.createElement("a");
    l.className = "mm-pdf";
    l.href = pdf;
    l.target = "_blank";
    l.rel = "noopener noreferrer";
    l.textContent = rotuloPdf;
    raiz.append(l);
  }
  if (!raiz.childElementCount) return null;
  raiz.tocar = tocar || (() => {});
  return raiz;
}

// Preenche todos os [data-molde-midia] da página. Esconde o bloco inteiro ([data-molde-bloco]) se não houver mídia.
export function iniciarMoldes(raizBusca = document) {
  const saida = [];
  raizBusca.querySelectorAll("[data-molde-midia]").forEach((alvo) => {
    const m = montarMidia({
      youtube_id: alvo.dataset.youtubeId,
      audio_url: alvo.dataset.audioUrl,
      pdf_url: alvo.dataset.pdfUrl,
      titulo: alvo.dataset.titulo || "",
    });
    const bloco = alvo.closest("[data-molde-bloco]");
    if (!m) {
      if (bloco) bloco.hidden = true;
      else alvo.hidden = true;
      return;
    }
    alvo.replaceChildren(m);
    alvo.mmTocar = m.tocar;
    saida.push(alvo);
  });
  return saida;
}
