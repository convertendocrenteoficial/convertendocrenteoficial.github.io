// Service Worker do site (app instalável).
// Páginas, CSS, JS, conteudos.json e imagens: sempre buscados na internet primeiro (atualização aparece na hora);
// a cópia guardada só é usada quando a pessoa está sem conexão.
// Fontes ficam guardadas para abrir rápido e funcionar offline.
// Vídeos, áudios, PDFs e zips passam direto, sem cache (não atrapalha o play nem o avanço do vídeo), menos o vídeo da abertura.
// Área de Membros: chamadas ao Supabase (login, dados, arquivos com link assinado) NUNCA passam pelo cache:
// vão sempre direto para a internet, para o app instalado não guardar sessão nem conteúdo depois de "Sair".
// Para forçar a limpeza do cache em todo mundo, troque o número da VERSAO.
const VERSAO = "v106";
const CACHE_PAGINAS = "fruto-paginas-" + VERSAO;
const CACHE_ARQUIVOS = "fruto-arquivos-" + VERSAO;

const ESSENCIAIS = [
  "/", "/index.html", "/style.css", "/navegacao.js", "/js/abertura-app.js", "/abertura-fruto.mp4", "/abertura-fruto-parada.webp", "/conteudos.json", "/manifest.json",
  "/marca-128.webp", "/fruto-marca.svg", "/fruto-logo.svg", "/fruto-logo.png", "/favicon.ico", "/favicon-64.png", "/icon-192.png", "/icon-512.png", "/apple-touch-icon.png",
  "/newsreader-600.woff2", "/newsreader-400-italic.woff2", "/inter-400.woff2", "/membros.css", "/css/biblioteca.css", "/css/guias.css", "/css/avisos.css"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE_PAGINAS)
      .then((c) => Promise.all(ESSENCIAIS.map((u) => c.add(new Request(u, {cache: "reload"})).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith("fruto-") && n !== CACHE_PAGINAS && n !== CACHE_ARQUIVOS).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

const MIDIA = /\.(mp4|webm|mov|mp3|m4a|ogg|wav|pdf|zip|whl)$/i;
const SEMPRE_NOVO = /\.(html|css|js|json)$/i;
const FONTE = /\.(woff2?|ttf|otf)$/i;
const IMAGEM = /\.(webp|png|jpe?g|svg|gif|avif|ico)$/i;

// Internet primeiro; sem conexão, usa a cópia guardada.
async function redePrimeiro(req, ehPagina, nomeCache = CACHE_PAGINAS, opcoes = {cache: "no-cache"}) {
  const cache = await caches.open(nomeCache);
  try {
    const resp = await fetch(req, opcoes);
    if (resp.ok) cache.put(req, resp.clone());
    return resp;
  } catch (erro) {
    const guardado = await cache.match(req, {ignoreSearch: true});
    if (guardado) return guardado;
    if (ehPagina) {
      const inicio = await cache.match("/");
      if (inicio) return inicio;
    }
    throw erro;
  }
}

// Cópia guardada primeiro (fontes nunca mudam de nome sem mudar de arquivo).
async function cachePrimeiro(req) {
  const cache = await caches.open(CACHE_ARQUIVOS);
  const guardado = await cache.match(req);
  if (guardado) return guardado;
  const resp = await fetch(req);
  if (resp.ok || resp.type === "opaque") cache.put(req, resp.clone());
  return resp;
}

// Supabase e qualquer pedido autenticado: só rede, sem cache (network-only).
const PRIVADO = /(^|\.)supabase\.(co|in)$/i;

// Ao sair da conta, a página pede para apagar qualquer resposta privada que tenha escapado para o cache.
self.addEventListener("message", (e) => {
  if (!e.data || e.data.tipo !== "limpar-privado") return;
  e.waitUntil((async () => {
    for (const nome of await caches.keys()) {
      if (!nome.startsWith("fruto-")) continue;
      const cache = await caches.open(nome);
      for (const req of await cache.keys()) {
        const u = new URL(req.url);
        if (PRIVADO.test(u.hostname) || u.pathname.includes("/storage/v1/") || u.search.includes("token=")) await cache.delete(req);
      }
    }
  })());
});

// Vídeo da abertura: vem da cópia guardada, para o app abrir na hora mesmo com internet fraca.
// O iPhone pede o vídeo em pedaços (Range) e só toca se a resposta vier em pedaços também (206).
async function videoAbertura(req) {
  const guardado = await caches.match("/abertura-fruto.mp4");
  if (!guardado) return fetch(req);
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get("range") || "");
  if (!m) return guardado;
  const dados = await guardado.arrayBuffer();
  const de = Number(m[1]), ate = Math.min(m[2] ? Number(m[2]) : Infinity, dados.byteLength - 1);
  if (de > ate) return new Response(null, {status: 416, headers: {"Content-Range": `bytes */${dados.byteLength}`}});
  return new Response(dados.slice(de, ate + 1), {status: 206, headers: {
    "Content-Type": "video/mp4", "Accept-Ranges": "bytes",
    "Content-Range": `bytes ${de}-${ate}/${dados.byteLength}`, "Content-Length": String(ate - de + 1)
  }});
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method === "GET" && req.url === self.location.origin + "/abertura-fruto.mp4") { e.respondWith(videoAbertura(req)); return; }
  if (req.method !== "GET" || req.headers.has("range")) return;
  const url = new URL(req.url);
  if (PRIVADO.test(url.hostname) || req.headers.has("authorization")) return;

  // Fontes do Google usadas pela página da análise.
  if (url.hostname === "fonts.gstatic.com") { e.respondWith(cachePrimeiro(req)); return; }
  if (url.hostname === "fonts.googleapis.com") { e.respondWith(redePrimeiro(req, false, CACHE_ARQUIVOS, {})); return; }
  if (url.origin !== self.location.origin) return;

  const caminho = url.pathname;
  if (caminho === "/sw.js" || MIDIA.test(caminho)) return;

  if (req.mode === "navigate" || req.destination === "document") {
    e.respondWith(redePrimeiro(req, true));
  } else if (SEMPRE_NOVO.test(caminho)) {
    e.respondWith(redePrimeiro(req, false));
  } else if (FONTE.test(caminho)) {
    e.respondWith(cachePrimeiro(req));
  } else if (IMAGEM.test(caminho)) {
    e.respondWith(redePrimeiro(req, false, CACHE_ARQUIVOS, {}));
  }
});
