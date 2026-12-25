// Momentos do Filósofo: o membro toca, o servidor (Edge Function gerar-momento-filosofo) devolve uma fala curta,
// a dublagem e o texto do Card Meme. Um momento por evento, até 6 por mês; pedir de novo devolve o mesmo.
// Daqui só saem categorias fechadas do treino (direção e critério), nunca notas. No Contraponto, a resposta escrita
// é lida pelo servidor no Caderno, e só depois do toque. Sem áudio, a fala fica só no balão: nenhuma voz do aparelho.

import { getClient } from "./auth.js";
import { CCMET, calmo, direcaoCalibracao, espelho, imagemLente, lenteDe, microDe } from "./perfil-dados.js";
import { somLigado } from "./sons.js";

const ERROS = {
  folego: "O filósofo está tomando um fôlego — tente de novo em alguns segundos",
  limite_dia: "O filósofo já falou bastante por hoje. Tente de novo amanhã.",
  cota: "Você já ouviu os 6 momentos deste mês. No próximo, o filósofo volta a falar.",
  gerando: "A fala já está sendo preparada. Tente de novo em alguns segundos.",
  sem_lente: "Conclua a sua Anamnese para ouvir o filósofo.",
};
const ERRO_GERAL = "Não deu para ouvir o filósofo agora. Tente de novo em instantes.";
export const mensagemDeErro = (codigo) => ERROS[codigo] || ERRO_GERAL;

/** No modo "Ver como membro novo" o cliente não tem funções: os botões somem e nada é gasto. */
export const momentosDisponiveis = () => Boolean(getClient()?.functions);

/* ---------- o que o servidor pode saber do treino ---------- */
const maisLonge = (notas, ref) => {
  const lista = CCMET.map((c) => ({ k: c.k, d: Math.abs(Number(notas?.[c.k]) - ref(c)) })).filter((x) => x.d >= 1);
  return lista.sort((a, b) => b.d - a.d)[0]?.k || "forca_inferencial";
};
export const treinoDoCiclo = (ciclo) =>
  ciclo?.bloco_c?.ccmet ? { tipo: espelho(ciclo.bloco_b, ciclo.bloco_c).tipo, foco: maisLonge(ciclo.bloco_c.ccmet, (c) => c.ref) } : {};
export function treinoDaCalibracao(cal) {
  const m = microDe(cal?.conteudo_slug);
  if (!m) return {};
  return { tipo: direcaoCalibracao(cal)?.tipo, foco: cal.acerto_alcance === false ? "alcance" : maisLonge(cal, (c) => m.ref[c.k]) };
}

/** Pede um momento. Devolve o corpo da função ou lança { codigo }. */
export async function pedirMomento(corpo) {
  const { data, error } = await getClient().functions.invoke("gerar-momento-filosofo", { body: corpo });
  if (!error && data?.fala_audio) return data;
  let codigo = "";
  try {
    codigo = (await error?.context?.json?.())?.error || "";
  } catch (_) {}
  throw Object.assign(new Error("momento"), { codigo });
}

/* ---------- áudio: um só <audio>, destravado no toque ---------- */
let player = null;
let vez = 0; // cada fala nova invalida a anterior
let aoParar = null;
const arquivos = new Map(); // audio_url -> { src, curva }
const QUADROS = 30;

function silencioWav() {
  const b = new Uint8Array(44 + 480);
  const v = new DataView(b.buffer);
  const poe = (i, s) => [...s].forEach((c, k) => v.setUint8(i + k, c.charCodeAt(0)));
  poe(0, "RIFF"), v.setUint32(4, 36 + 480, true), poe(8, "WAVEfmt "), v.setUint32(16, 16, true), v.setUint16(20, 1, true), v.setUint16(22, 1, true);
  v.setUint32(24, 24000, true), v.setUint32(28, 48000, true), v.setUint16(32, 2, true), v.setUint16(34, 16, true), poe(36, "data"), v.setUint32(40, 480, true);
  return URL.createObjectURL(new Blob([b], { type: "audio/wav" }));
}

/** Chamar dentro do toque: a fala chega segundos depois, e o iPhone só aceita um <audio> que já tocou. */
function destravar() {
  if (!player) {
    try {
      if (navigator.audioSession) navigator.audioSession.type = "playback"; // toca mesmo com a chave de silencioso
    } catch (_) {}
    player = new Audio();
    player.setAttribute("playsinline", "");
    // Vídeo ou áudio da página começou: a fala para (e vice-versa, em tocarFala).
    document.addEventListener("play", (e) => e.target !== player && calarFilosofo(), true);
    addEventListener("cc-som", (e) => e.detail === false && calarFilosofo());
    addEventListener("pagehide", calarFilosofo);
  }
  if (!somLigado()) return;
  player.src = silencioWav();
  player.play().catch(() => {});
}

export function calarFilosofo() {
  vez++;
  player?.pause();
  aoParar?.();
  aoParar = null;
}

// Baixa o WAV uma vez e tira dele a curva de volume (16 bits, cabeçalho de 44 bytes feito pela função).
async function baixarFala(url) {
  if (arquivos.has(url)) return arquivos.get(url);
  const r = await fetch(url);
  if (!r.ok) throw new Error(String(r.status));
  const buf = await r.arrayBuffer();
  const amostras = new Int16Array(buf, 44, Math.floor((buf.byteLength - 44) / 2));
  const passo = Math.max(1, Math.floor((new DataView(buf).getUint32(24, true) || 24000) / QUADROS));
  const curva = [];
  for (let i = 0; i < amostras.length; i += passo) {
    let s = 0;
    const fim = Math.min(amostras.length, i + passo);
    for (let j = i; j < fim; j++) s += Math.abs(amostras[j]);
    curva.push(s / (fim - i));
  }
  const max = Math.max(1, ...curva);
  const pronto = { src: URL.createObjectURL(new Blob([buf], { type: "audio/wav" })), curva: curva.map((v) => v / max) };
  arquivos.set(url, pronto);
  return pronto;
}

/**
 * Toca a fala. `figuras`: elementos que mexem com o volume (--voz de 0 a 1 e classe .falando).
 * @returns {Promise<boolean>} false se o som está desligado ou o aparelho não deixou tocar
 */
async function tocarFala(url, figuras, aoMudar) {
  calarFilosofo();
  if (!url || !somLigado()) return false;
  const minha = vez;
  const { src, curva } = await baixarFala(url);
  if (minha !== vez) return false;
  document.querySelectorAll("video, audio").forEach((m) => m.pause());
  let raf = 0;
  let suave = 0;
  const alvos = figuras.filter(Boolean);
  const mexer = () => {
    suave += ((curva[Math.floor(player.currentTime * QUADROS)] || 0) - suave) * 0.45;
    alvos.forEach((f) => f.style.setProperty("--voz", suave.toFixed(3)));
    raf = requestAnimationFrame(mexer);
  };
  const liga = () => {
    if (minha !== vez) return;
    aoMudar(true);
    alvos.forEach((f) => f.classList.add("falando"));
    cancelAnimationFrame(raf);
    if (!calmo()) raf = requestAnimationFrame(mexer);
  };
  const desliga = () => {
    cancelAnimationFrame(raf);
    alvos.forEach((f) => (f.classList.remove("falando"), f.style.removeProperty("--voz")));
    aoMudar(false);
  };
  player.onplaying = liga;
  player.onpause = desliga;
  player.onended = desliga;
  aoParar = desliga;
  player.src = src;
  try {
    await player.play();
    return true;
  } catch (_) {
    if (minha === vez) desliga();
    return false;
  }
}

/* ---------- balão ---------- */
/** Centro do rosto na imagem da lente (% da largura e do alto), igual ao .pf-retrato do Meu Perfil. */
const ROSTOS = { peirce: [64, 24], hipatia: [53, 12], hume: [55, 18] };
export const rostoDe = (slug) => ROSTOS[slug] || [50, 24];

function no(tag, props = {}, ...filhos) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...filhos.filter((x) => x !== null && x !== undefined));
  return n;
}

/** Balão com a fala, o botão de tocar e "Virar Meme pro Stories". `figura`: boneco da página que fala junto. */
export function balaoMomento(m, { figura = null, origem = "" } = {}) {
  const lente = lenteDe(m.filosofo_slug);
  const rosto = no("span", { className: "mf-rosto" }, no("img", { src: imagemLente(lente.slug), alt: "" }));
  rosto.style.setProperty("--rosto", rostoDe(lente.slug).map((n) => `${n}%`).join(" "));
  const tocar = no("button", { type: "button", className: "an-btn-2 mf-tocar", textContent: "Ouvir de novo" });
  const aviso = no("p", { className: "mf-aviso" });
  aviso.setAttribute("role", "status");
  const meme = no("button", { type: "button", className: "an-btn-2", textContent: "Virar Meme pro Stories" });
  const caixa = no(
    "div",
    { className: "mf-balao" },
    no("div", { className: "mf-fala" }, rosto, no("p", {}, no("strong", { textContent: lente.nome }), no("span", { textContent: m.fala_audio }))),
    no("div", { className: "mf-acoes" }, m.audio_url ? tocar : null, meme),
    aviso
  );
  let tocando = false;
  const falar = async () => {
    aviso.textContent = "";
    if (!m.audio_url) return;
    if (!somLigado()) return void (aviso.textContent = "O som está desligado. Ligue no botão Som para ouvir.");
    let ok = false;
    try {
      ok = await tocarFala(m.audio_url, [caixa, figura], (on) => {
        tocando = on;
        tocar.textContent = on ? "Pausar" : "Ouvir de novo";
      });
    } catch (_) {}
    if (!ok && !tocando) tocar.textContent = "Ouvir"; // o aparelho pediu um toque
  };
  tocar.addEventListener("click", () => (tocando ? calarFilosofo() : (destravar(), falar())));
  meme.addEventListener("click", async () => {
    calarFilosofo();
    const { abrirCardMeme } = await import("./card-meme.js");
    abrirCardMeme(m, { curva: arquivos.get(m.audio_url)?.curva, origem });
  });
  return { caixa, falar };
}

/**
 * Botão de um momento, com o balão que ele abre.
 * @param {object} op
 * @param {string} op.rotulo
 * @param {() => object} op.pedido  { gatilho, referencia?, tipo?, foco?, pergunta? }
 * @param {string} [op.nota]  aviso fixo junto ao botão
 * @param {() => Element|null} [op.figura]
 */
export function botaoMomento({ rotulo, pedido, nota = "", figura = () => null }) {
  const bt = no("button", { type: "button", className: "mf-bt", textContent: rotulo });
  const msg = no("p", { className: "mf-aviso" });
  msg.setAttribute("role", "status");
  const lugar = no("div");
  const caixa = no("div", { className: "mf" }, bt, nota ? no("p", { className: "mf-nota", textContent: nota }) : null, msg, lugar);
  bt.addEventListener("click", async () => {
    calarFilosofo();
    destravar(); // ainda dentro do toque
    bt.disabled = true;
    caixa.classList.add("esperando");
    msg.textContent = "O filósofo está pensando…";
    try {
      const corpo = pedido();
      const m = await pedirMomento(corpo);
      if (!caixa.isConnected) return;
      const b = balaoMomento(m, { figura: figura(), origem: corpo.gatilho });
      msg.textContent = "";
      lugar.replaceChildren(b.caixa);
      bt.hidden = true;
      await b.falar();
    } catch (e) {
      msg.textContent = mensagemDeErro(e?.codigo);
    } finally {
      bt.disabled = false;
      caixa.classList.remove("esperando");
    }
  });
  return caixa;
}

/** "Apagar tudo": áudios e textos dos momentos. A contagem do mês fica no banco. Devolve o erro, se houver. */
export async function apagarMomentos(uid) {
  calarFilosofo();
  const client = getClient();
  if (!client?.functions) return null;
  const balde = client.storage.from("momentos-audio");
  for (const pasta of [uid, `${uid}/teste`]) {
    const { data } = await balde.list(pasta, { limit: 100 });
    const nomes = (data || []).filter((x) => x.id).map((x) => `${pasta}/${x.name}`);
    if (nomes.length) {
      const { error } = await balde.remove(nomes);
      if (error) return error;
    }
  }
  const { error } = await client.rpc("momentos_apagar");
  return error || null;
}
