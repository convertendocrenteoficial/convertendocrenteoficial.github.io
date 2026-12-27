// Memória da leitura neste aparelho: ponto de cada conteúdo, rascunhos não salvos e o convite "Continuar de onde parei".
// - Tudo é da conta logada: outra conta não lê nada daqui, e "Sair" apaga (chaves com prefixo cc-membros, js/auth.js).
// - Rascunho é o que a pessoa digitou e ainda não salvou. Fica só aqui: nunca vai ao banco, à telemetria ou ao endereço.
// - Nada aqui abre o leitor sozinho: quem decide continuar é a pessoa.
import { getState } from "./auth.js";

const CHAVE = "cc-membros-leitura"; // {uid, posicoes:{slug:{aba, topos, papel, y, hash, video}}, rascunhos:{slug:{caixa:texto}}, convite}
const CHAVE_ORIGEM = "cc-membros-origem"; // sala de onde a pessoa abriu o leitor
const CHAVE_VOLTA = "cc-membros-volta"; // rolagem a devolver na sala de origem
const CHAVE_SUBABA = "cc-membros-bib-aba"; // última sub-aba da Biblioteca nesta sessão

const conta = () => getState().user?.id || null;
let memoria = null;
let pendente = 0;

function ler() {
  const uid = conta();
  if (memoria?.uid === uid) return memoria;
  let v = null;
  try {
    v = JSON.parse(localStorage.getItem(CHAVE) || "null");
  } catch (_) {}
  memoria = { posicoes: {}, rascunhos: {}, convite: null, ...(uid && v?.uid === uid ? v : null), uid };
  return memoria;
}
/** Grava já o que estiver esperando. Chamar antes de trocar de página. */
export function gravarMemoria() {
  clearTimeout(pendente);
  if (!pendente) return;
  pendente = 0;
  if (!memoria?.uid || memoria.uid !== conta()) return; // saiu da conta: não regrava o que foi apagado
  try {
    localStorage.setItem(CHAVE, JSON.stringify(memoria));
  } catch (_) {}
}
function mudar(fazer) {
  if (!conta()) return;
  fazer(ler());
  clearTimeout(pendente);
  pendente = setTimeout(gravarMemoria, 200);
}
addEventListener("pagehide", gravarMemoria);
document.addEventListener("visibilitychange", () => document.hidden && gravarMemoria());
// Outra aba do navegador mudou a memória, ou a página voltou congelada: lê de novo.
addEventListener("storage", (e) => (!e.key || e.key === CHAVE) && !pendente && (memoria = null));
addEventListener("pageshow", (e) => e.persisted && (memoria = null));

export function esquecerLeitura() {
  clearTimeout(pendente);
  pendente = 0;
  memoria = null;
  try {
    localStorage.removeItem(CHAVE);
  } catch (_) {}
}

/* ---------- ponto da leitura ---------- */
export const posicaoDe = (slug) => ler().posicoes[slug] || {};
export const guardarPosicao = (slug, parte) => mudar((m) => (m.posicoes[slug] = { ...m.posicoes[slug], ...parte }));

/* ---------- rascunhos ---------- */
export const rascunhoDe = (slug, caixa) => ler().rascunhos[slug]?.[caixa] ?? null;
export function guardarRascunho(slug, caixa, texto) {
  mudar((m) => {
    const { [caixa]: _, ...outras } = m.rascunhos[slug] || {};
    if (texto.trim()) m.rascunhos[slug] = { ...outras, [caixa]: texto.slice(0, 20000) };
    else if (Object.keys(outras).length) m.rascunhos[slug] = outras;
    else delete m.rascunhos[slug];
  });
}
export const descartarRascunho = (slug, caixa) => rascunhoDe(slug, caixa) !== null && guardarRascunho(slug, caixa, "");

/* ---------- convite na Biblioteca: {slug, titulo, modo:"ler"|"ouvir", onde} ---------- */
export const conviteDe = () => ler().convite;
export const guardarConvite = (convite) => mudar((m) => (m.convite = convite));
/** Fecha o convite: sem slug, sempre; com slug, só se ele for deste conteúdo. */
export const fecharConvite = (slug = null) => ler().convite && (!slug || ler().convite.slug === slug) && mudar((m) => (m.convite = null));

/* ---------- de onde a pessoa veio (só nesta aba do navegador; só endereço do site e rolagem) ---------- */
const lerSessao = (chave) => {
  try {
    return JSON.parse(sessionStorage.getItem(chave) || "null");
  } catch (_) {
    return null;
  }
};
const guardarSessao = (chave, v) => {
  try {
    if (v === null) sessionStorage.removeItem(chave);
    else sessionStorage.setItem(chave, JSON.stringify(v));
  } catch (_) {}
};
const SALAS = { agora: "Voltar para a Ágora", regua: "Voltar para a Régua", caderno: "Voltar para o Caderno", perfil: "Voltar para o Perfil" };
export const rotuloVoltar = (origem) => SALAS[origem?.sala] || "Voltar para a Biblioteca";

/** `extra` guarda o que a sala precisa para se remontar igual (a aba da Ágora, por exemplo). */
export const marcarOrigem = (sala, extra = null) => guardarSessao(CHAVE_ORIGEM, { sala, url: location.pathname + location.search + location.hash, y: Math.round(scrollY), extra });
/** Todo link que abre o leitor, tocado nesta página, leva a origem junto. */
export function ligarOrigem(salaDe, extraDe = () => null) {
  document.addEventListener("click", (e) => {
    const a = e.target.closest?.('a[href*="conteudos.html#ler="]');
    if (a) marcarOrigem(salaDe(a), extraDe());
  }, true);
}
/** Origem do conteúdo que vai abrir. A volta do Cofre para o mesmo guia mantém a origem de antes. */
export function origemPara(slug) {
  const o = lerSessao(CHAVE_ORIGEM);
  if (!o || !SALAS[o.sala] || (o.slug && o.slug !== slug)) return esquecerOrigem();
  guardarSessao(CHAVE_ORIGEM, { ...o, slug });
  return { ...o, nova: !o.slug };
}
export const esquecerOrigem = () => (guardarSessao(CHAVE_ORIGEM, null), null);

/** Volta para a sala de origem, no mesmo ponto. `passos`: entradas do histórico até ela, quando dá para saber. */
export function irParaOrigem(origem, passos = 0) {
  esquecerOrigem();
  guardarSessao(CHAVE_VOLTA, origem);
  gravarMemoria();
  if (passos) history.go(-passos);
  else location.href = origem.url;
}
/** Na sala: devolve {sala, y, extra} uma vez só, se a pessoa acabou de voltar do leitor. */
export function voltaDoLeitor() {
  const v = lerSessao(CHAVE_VOLTA);
  guardarSessao(CHAVE_VOLTA, null);
  return v && String(v.url || "").startsWith(location.pathname) ? v : null;
}
addEventListener("pageshow", (e) => e.persisted && guardarSessao(CHAVE_VOLTA, null)); // voltou congelada: já está no ponto certo
/** Rola até o ponto guardado assim que a página tiver altura para isso. Um toque da pessoa cancela. */
export function devolverRolagem(y) {
  if (!(y > 0)) return;
  let fim = Date.now() + 4000;
  const parar = () => (fim = 0);
  for (const ev of ["pointerdown", "wheel", "keydown", "touchstart"]) addEventListener(ev, parar, { once: true, passive: true });
  const tentar = () => {
    if (Date.now() > fim) return;
    if (document.documentElement.scrollHeight - innerHeight < y) return void setTimeout(tentar, 120);
    scrollTo({ top: y, behavior: "instant" });
  };
  tentar();
}

export const subAbaUsada = () => lerSessao(CHAVE_SUBABA);
export const guardarSubAba = (aba) => guardarSessao(CHAVE_SUBABA, aba);
