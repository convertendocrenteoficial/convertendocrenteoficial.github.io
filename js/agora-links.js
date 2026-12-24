// Ágora: leitura de links colados. Só https; player embutido só de Spotify e YouTube.
// O banco repete a conferência (agora_limpar_midia): aqui é para montar a tela.

const YT_ID = /^[A-Za-z0-9_-]{11}$/;
export const EMBEDS = /^https:\/\/(open\.spotify\.com\/embed\/(track|episode|album|show)\/[A-Za-z0-9]{10,40}\?theme=0|www\.youtube-nocookie\.com\/embed\/[A-Za-z0-9_-]{11})$/;

/** Endereço https ou null. Também é a porta de todo link que vai para a tela. */
export function seguro(valor) {
  try {
    const u = new URL(String(valor || "").trim());
    return u.protocol === "https:" && !u.username && !u.password ? u.href : null;
  } catch (_) {
    return null;
  }
}
export const dominio = (valor) => {
  const u = seguro(valor);
  return u ? new URL(u).hostname.replace(/^www\./, "") : "";
};
export const pareceLink = (t) => /^\s*(https?:\/\/|www\.)\S+\s*$/i.test(t);

export function parseMediaLink(valor) {
  const href = seguro(valor);
  if (!href) return null;
  const u = new URL(href);
  const host = u.hostname.replace(/^(www|m|music(?=\.youtube))\./, "");

  if (host === "open.spotify.com") {
    const m = u.pathname.match(/^\/(?:intl-[a-z-]+\/)?(track|episode|album|show)\/([A-Za-z0-9]{10,40})\/?$/);
    if (m) {
      const [, tipo, id] = m;
      return { provider: "spotify", kind: tipo === "episode" || tipo === "show" ? "podcast" : "music", external_url: `https://open.spotify.com/${tipo}/${id}`, embed_url: `https://open.spotify.com/embed/${tipo}/${id}?theme=0` };
    }
  }
  const id = host === "youtu.be" ? u.pathname.slice(1).split("/")[0]
    : host === "youtube.com" ? (u.pathname === "/watch" ? u.searchParams.get("v") : u.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1])
    : null;
  if (id && YT_ID.test(id))
    return { provider: "youtube", kind: "video", external_url: `https://www.youtube.com/watch?v=${id}`, embed_url: `https://www.youtube-nocookie.com/embed/${id}`, artwork_url: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` };

  if (host === "music.apple.com" || host === "podcasts.apple.com") {
    const nome = decodeURIComponent(u.pathname.split("/").filter(Boolean)[2] || "").replace(/-/g, " ");
    const i = u.searchParams.get("i");
    return { provider: "apple", kind: host === "music.apple.com" ? "music" : "podcast", title: /^id\d+$|^\d+$/.test(nome) ? undefined : nome || undefined, external_url: `${u.origin}${u.pathname}${i ? `?i=${i}` : ""}` };
  }
  // artigo, ensaio, documento: guarda o link sem os rastreadores
  for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$|igsh$|si$)/i.test(k)) u.searchParams.delete(k);
  return { provider: "link", kind: "link", external_url: u.href };
}
