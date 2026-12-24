// Busca de música e podcast na Apple, direto do aparelho (não usa chave). O limite de ~20 buscas
// por minuto vale por pessoa.
// No iPhone a Apple responde /search mandando abrir o app Música. Por isso ali o pedido vai em //search
// (caminho não documentado) e, se falhar, quem chama usa a Edge Function, que não é um iPhone.

const guardado = new Map();
const https = (u) => (typeof u === "string" && u ? u.replace(/^http:\/\//i, "https://") : undefined);

function jsonp(url) {
  return new Promise((certo, errado) => {
    const nome = `ccItunes${Date.now()}${Math.floor(Math.random() * 1e6)}`;
    const s = document.createElement("script");
    const fim = () => {
      clearTimeout(limite);
      s.remove();
      window[nome] = () => {}; // resposta atrasada não vira erro
    };
    const limite = setTimeout(() => (fim(), errado(new Error("tempo"))), 8000);
    window[nome] = (d) => (fim(), certo(d));
    s.onerror = () => (fim(), errado(new Error("jsonp")));
    s.src = `${url}&callback=${nome}`;
    document.head.append(s);
  });
}
async function pedir(params) {
  const iphone = /iPhone|iPod/.test(navigator.userAgent);
  const url = `https://itunes.apple.com${iphone ? "//search" : "/search"}?${new URLSearchParams(params)}`;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout?.(8000), referrerPolicy: "no-referrer" });
    if (!r.ok) throw new Error(`apple ${r.status}`);
    return (await r.json()).results || [];
  } catch (erro) {
    if (iphone) throw erro;
    return (await jsonp(url)).results || [];
  }
}

export async function buscarApple(kind, q) {
  const chave = `${kind}:${q.toLowerCase()}`;
  if (guardado.has(chave)) return guardado.get(chave);
  const de = (media, entity) => pedir({ term: q, country: "BR", media, entity, limit: "8" });
  let lista = kind === "music" ? await de("music", "song") : await de("podcast", "podcastEpisode");
  if (kind === "podcast" && !lista.length) lista = await de("podcast", "podcast");
  const items = lista.map((x) => ({
    provider: "itunes",
    kind,
    title: x.trackName || x.collectionName,
    subtitle: kind === "music" ? x.artistName : x.trackName && x.collectionName !== x.trackName ? x.collectionName : x.artistName,
    artwork_url: https(x.artworkUrl600 || x.artworkUrl160 || x.artworkUrl100)?.replace("100x100bb", "300x300bb"),
    preview_url: https(x.previewUrl || x.episodeUrl),
    external_url: https(x.trackViewUrl || x.collectionViewUrl),
    duration_ms: x.trackTimeMillis,
    year: Number(String(x.releaseDate || "").slice(0, 4)) || undefined,
  })).filter((x) => x.title);
  guardado.set(chave, items);
  return items;
}
