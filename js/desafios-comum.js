// Peças usadas pelos Desafios e pela Fábrica.
export const CATEGORIAS = {
  mesma_regua: "Mesma Régua",
  caca_falacia: "Caça à Falácia",
  armadilhas_intuicao: "Armadilhas da Intuição",
  calibracao_certeza: "Calibração de Certeza",
  dilemas_experimentos: "Dilemas & Experimentos",
  fonte_checagem: "De Onde Você Tirou Isso?",
};
export const FACTUAIS = ["calibracao_certeza", "fonte_checagem"];

export function el(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : String(v));
  }
  n.append(...filhos.filter((f) => f !== null && f !== undefined && f !== false));
  return n;
}

const FUSO = "America/Sao_Paulo";
/** Data de hoje em Brasília, AAAA-MM-DD (a mesma conta do banco). */
export const hojeBrasilia = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(d);

/** Semana ISO (AAAA-Wnn) da data de Brasília. */
export function semanaRef(data = hojeBrasilia()) {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7)); // quinta-feira da semana
  const inicio = Date.UTC(d.getUTCFullYear(), 0, 1);
  return `${d.getUTCFullYear()}-W${String(Math.ceil(((d - inicio) / 864e5 + 1) / 7)).padStart(2, "0")}`;
}

export const linkHttps = (u) => (/^https:\/\//i.test(String(u || "").trim()) ? String(u).trim() : null);

// Um emoji inteiro (com cor de pele, junções e variações), contado como 1.
const EMOJI = /\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3|(?![©®™])\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]*(?:\u200D\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]*)*/gu;

/** Regra do vivek para o card: exatamente 1 emoji colorido, no começo ou no fim do texto. */
export function umEmoji(texto) {
  const t = String(texto).trim();
  const achados = t.match(EMOJI) || [];
  const [e] = achados;
  return achados.length === 1 && /\p{Emoji_Presentation}|\uFE0F|\p{Regional_Indicator}/u.test(e) && (t.startsWith(e) || t.endsWith(e));
}
