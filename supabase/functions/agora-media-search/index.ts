// Busca de livros para a Ágora. Só para quem está logado. Música e podcast saem direto do aparelho.
// Fontes: Google Books (se houver GOOGLE_BOOKS_API_KEY) e Open Library.
// Se uma fonte falhar, devolve lista vazia com um aviso: a pessoa preenche à mão.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};
const responder = (corpo: unknown, status = 200, cache = "no-store") =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": cache, Vary: "Authorization" } });

type Item = Record<string, string | number | undefined>;
// Guarda por alguns minutos o que já foi buscado, para poupar a cota das fontes.
const guardado = new Map<string, { quando: number; items: Item[] }>();
const VALIDADE = 5 * 60 * 1000;

const https = (u: unknown) => (typeof u === "string" && u ? u.replace(/^http:\/\//i, "https://") : undefined);
const ano = (d: unknown) => Number(String(d || "").match(/\d{4}/)?.[0]) || undefined;
const curto = (t: unknown, n = 180) => {
  const limpo = String(t || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return limpo.length > n ? `${limpo.slice(0, n - 1).trimEnd()}…` : limpo || undefined;
};
async function json(url: string) {
  const r = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`fonte ${r.status}`);
  return await r.json();
}

async function googleBooks(q: string, chave: string): Promise<Item[]> {
  const buscar = async (pt: boolean) => {
    const p = new URLSearchParams({ q, printType: "books", maxResults: "8", key: chave });
    if (pt) p.set("langRestrict", "pt");
    return (await json(`https://www.googleapis.com/books/v1/volumes?${p}`)).items || [];
  };
  let lista = await buscar(true);
  if (lista.length < 3) {
    const vistos = new Set(lista.map((x: any) => x.id));
    lista = [...lista, ...(await buscar(false)).filter((x: any) => !vistos.has(x.id))].slice(0, 8);
  }
  return lista.map((x: any) => {
    const v = x.volumeInfo || {};
    return {
      provider: "google_books",
      kind: "book",
      title: v.title,
      subtitle: (v.authors || []).join(", ") || undefined,
      artwork_url: https(v.imageLinks?.thumbnail || v.imageLinks?.smallThumbnail),
      external_url: https(v.canonicalVolumeLink || v.infoLink),
      year: ano(v.publishedDate),
      page_count: v.pageCount || undefined,
      description_snippet: curto(v.description),
    };
  });
}

async function openLibrary(q: string): Promise<Item[]> {
  const p = new URLSearchParams({ q, limit: "8", fields: "key,title,author_name,first_publish_year,cover_i,number_of_pages_median" });
  const d = await json(`https://openlibrary.org/search.json?${p}`);
  return (d.docs || []).map((x: any) => ({
    provider: "open_library",
    kind: "book",
    title: x.title,
    subtitle: (x.author_name || []).slice(0, 3).join(", ") || undefined,
    artwork_url: x.cover_i ? `https://covers.openlibrary.org/b/id/${x.cover_i}-M.jpg` : undefined,
    external_url: x.key ? `https://openlibrary.org${x.key}` : undefined,
    year: x.first_publish_year,
    page_count: x.number_of_pages_median,
  }));
}

async function livros(q: string): Promise<Item[]> {
  const chave = Deno.env.get("GOOGLE_BOOKS_API_KEY");
  if (chave) {
    try {
      const items = await googleBooks(q, chave);
      if (items.length) return items;
    } catch (e) {
      console.warn("google_books:", (e as Error).message); // nunca registra o endereço: ele leva a chave
    }
  }
  return await openLibrary(q);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "GET") return responder({ error: "metodo" }, 405);

  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") || "";
  const banco = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
  const { data } = await banco.auth.getUser(token);
  if (!data?.user) return responder({ error: "login" }, 401);

  const url = new URL(req.url);
  const kind = url.searchParams.get("kind");
  const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
  if (kind !== "book") return responder({ error: "kind" }, 400);
  if (q.length < 2) return responder({ items: [] });

  const chave = `${kind}:${q.toLowerCase()}`;
  const antes = guardado.get(chave);
  if (antes && Date.now() - antes.quando < VALIDADE) return responder({ items: antes.items }, 200, "private, max-age=300");

  try {
    const items = (await livros(q)).filter((x) => x.title);
    if (guardado.size > 200) guardado.clear();
    guardado.set(chave, { quando: Date.now(), items });
    return responder({ items }, 200, "private, max-age=300");
  } catch (e) {
    console.warn(kind, (e as Error).message);
    return responder({ items: [], aviso: "A busca está fora do ar agora. Preencha à mão ou cole um link." });
  }
});
