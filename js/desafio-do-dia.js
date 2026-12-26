// Desafio do Dia no Meu Perfil: card lacrado que a pessoa toca para desbloquear.
// O sorteio, a pergunta e a revelação são os mesmos da Biblioteca (js/desafios.js). Nenhuma IA roda aqui.
import { el, hojeBrasilia } from "./desafios-comum.js";
import { abrirDoDia, estadoDoDia, mostrarExemplo } from "./desafios.js";
import { tocar } from "./sons.js";
import { somAcao, somConquista } from "./ui-sons.js";
import { audioPronto, prepararSomDesafio, somDaAbertura } from "./som-desafio.js";

const calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));

// Cadeado em relevo na cor da lente. O arco é um grupo à parte: ele sobe na hora de abrir.
let n = 0;
function cadeado() {
  const id = `ddc${++n}`;
  const s = el("span", { class: "dd-cadeado", "aria-hidden": "true" });
  s.innerHTML =
    '<svg viewBox="0 0 64 72" fill="none" focusable="false"><defs>' +
    `<linearGradient id="${id}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#B9C3D6"/><stop offset="1" stop-color="#5D6A85"/></linearGradient>` +
    `<radialGradient id="${id}c" cx=".32" cy=".2" r="1"><stop offset="0" style="stop-color:var(--pf-accent-soft)"/><stop offset=".45" style="stop-color:var(--pf-accent)"/><stop offset="1" style="stop-color:var(--pf-accent-forte)"/></radialGradient></defs>` +
    `<path class="dd-arco" d="M18 36V22a14 14 0 0 1 28 0v14" stroke="url(#${id}a)" stroke-width="7" stroke-linecap="round"/>` +
    `<rect x="8" y="31" width="48" height="37" rx="11" fill="url(#${id}c)"/>` +
    '<rect x="9" y="32" width="46" height="35" rx="10" stroke="#fff" stroke-opacity=".35" stroke-width="1.5"/>' +
    '<path d="M16 37.500h20" stroke="#fff" stroke-opacity=".6" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M32 45a5 5 0 0 1 2.600 9.200V59a2.600 2.600 0 0 1-5.200 0v-4.800A5 5 0 0 1 32 45z" fill="#0B101C" fill-opacity=".78"/></svg>';
  return s;
}
function feito() {
  const s = el("span", { class: "dd-cadeado dd-feito", "aria-hidden": "true" });
  s.innerHTML = '<svg viewBox="0 0 48 48" fill="none" focusable="false"><circle cx="24" cy="24" r="20"/><path d="M15 24.500l6.200 6.200L33.500 18"/></svg>';
  return s;
}

const TEXTOS = {
  lacrado: ["Seu desafio de hoje está lacrado", "Um por dia. Toque para abrir.", "Desbloquear"],
  aberto: ["Você já abriu o de hoje", "Falta a sua resposta.", "Responder"],
  feito: [null, "Feito. Amanhã tem outro.", "Rever"],
};

/** `ensaio` (bloco do admin): sempre lacrado, com um exemplo do acervo a cada abertura e sem gravar nada. */
export function cardDesafioDoDia({ ensaio = false } = {}) {
  const c = el("button", { type: "button", class: "dd-card", hidden: !ensaio });
  let atual = "lacrado";
  const pintar = (estado, titulo) => {
    atual = estado;
    if (estado === "lacrado" && !calmo()) prepararSomDesafio();
    const [t, d, cta] = TEXTOS[estado];
    c.dataset.estado = estado;
    c.replaceChildren(
      el("span", { class: "dd-selo" }, estado === "feito" ? feito() : cadeado()),
      el("span", { class: "dd-txt" }, el("small", { text: ensaio ? "Desafio do Dia · teste" : "Desafio do Dia" }), el("strong", { text: t || titulo }), el("span", { text: d })),
      el("span", { class: "dd-cta", text: cta })
    );
  };
  // Sem acervo, sem conexão ou com todos já respondidos: o card não aparece.
  const atualizar = async () => {
    if (ensaio) return pintar("lacrado");
    try {
      const e = await estadoDoDia();
      c.hidden = e.estado === "vazio";
      if (!c.hidden) pintar(e.estado, e.titulo);
    } catch (_) {
      c.hidden = true;
    }
  };
  if (ensaio) pintar("lacrado");
  else atualizar();
  c.addEventListener("click", () => abrirFolha({ lacrado: atual === "lacrado", ensaio, aoFechar: async () => (await atualizar(), c.focus({ preventScroll: true })) }));
  return c;
}

async function abrirFolha({ lacrado, ensaio, aoFechar }) {
  if (document.querySelector("dialog.dd-folha")) return;
  const palco = el("div", { class: "ds-palco dd-palco" });
  const fechar = el("button", { type: "button", class: "dd-fechar", "aria-label": "Fechar", text: "✕", onclick: () => dlg.close() });
  const [ano, mes, dia] = hojeBrasilia().split("-").map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia)).toLocaleDateString("pt-BR", { day: "numeric", month: "long", timeZone: "UTC" });
  const dlg = el(
    "dialog",
    { class: "pf-dialog dd-folha", "aria-labelledby": "dd-t" },
    el("div", { class: "dd-topo" }, el("h2", { id: "dd-t" }, "Desafio do Dia", el("small", { text: ensaio ? "Teste: nada é gravado" : data })), fechar),
    palco
  );
  dlg.addEventListener("close", () => (dlg.remove(), aoFechar?.()));
  dlg.addEventListener("click", (e) => e.target === dlg && dlg.close());
  document.body.append(dlg);

  const animar = lacrado && !calmo();
  const pronto = ensaio ? mostrarExemplo : abrirDoDia;
  if (!animar) {
    dlg.showModal();
    somAcao();
    return pronto(palco);
  }
  // Abertura: o cadeado treme, o arco sobe, a luz abre e o desafio sai de dentro. O sorteio roda ao mesmo tempo.
  // Cada movimento tem a sua faixa de som (js/som-desafio.js), disparada no mesmo instante.
  const som = somDaAbertura();
  dlg.addEventListener("close", som.parar);
  await audioPronto();
  const cena = el("div", { class: "dd-cena", "aria-hidden": "true" }, el("i", { class: "dd-luz" }), cadeado());
  palco.hidden = true;
  dlg.append(cena);
  dlg.showModal();
  som.tocar("treme", () => tocar("trava"));
  const carga = pronto(palco);
  await pausa(560);
  if (!dlg.open) return;
  cena.classList.add("abriu");
  som.tocar("abre", somConquista);
  await Promise.all([carga, pausa(520)]);
  if (!dlg.open) return;
  cena.remove();
  palco.hidden = false;
  palco.classList.add("dd-sai");
  som.tocar("sai");
  som.terminar();
}
