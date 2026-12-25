// Ágora · aba Lentes: Pares da Semana, quórum da cidade, "lendo o mesmo que você" e recém-chegados.
// Cada faixa se esconde sozinha se não houver o que mostrar; nenhuma delas trava a página.

import { lenteDe } from "./perfil-dados.js";
import { AREAS, api, avatar, el, local, lugarDoBanco, modoTeste } from "./agora-dados.js";
import { abrirCard, abrirFolha, definirLeituras, selo } from "./agora-card.js";
import { comNivel2, nivel } from "./agora-entrada.js";
import { exemplos, leiturasExemplo, paresExemplo } from "./agora-exemplos.js";
import { somEnvio } from "./agora-sons.js";

const CHAVE_PARES = "cc-agora-pares";
const SELOS = { espelho: "Espelho", ponte_pratica: "Ponte Prática", contraste: "Contraste" };
const guardado = () => {
  try {
    return localStorage.getItem(CHAVE_PARES) === "fechado";
  } catch (_) {
    return false;
  }
};

function motivo(p, eu) {
  if (p.tipo === "espelho") return p.lente === eu.lente ? "Mesma lente que você" : p.area && p.area === eu.card?.area ? `Também em ${AREAS[p.area]}` : "Repertório próximo do seu";
  if (p.tipo === "ponte_pratica") return p.cidade && local(p) === local(eu.card) ? "Na mesma cidade que você" : p.area && p.area === eu.card?.area ? `Também em ${AREAS[p.area]}` : "Buscas e ofertas que se cruzam";
  return `Olha por outra lente: ${lenteDe(p.lente)?.nome || ""}`;
}

export function criarExtras() {
  const pares = el("section", { class: "ag-pares", hidden: true });
  const quorum = el("section", { class: "ag-quorum", hidden: true });
  const lendo = el("div", { class: "ag-lendo", hidden: true });
  const recentes = el("section", { class: "ag-recentes", hidden: true });
  let vez = 0;

  function faixaPares(titulo, filhos) {
    const corpo = el("div", { class: "ag-pares-corpo" }, ...filhos);
    corpo.hidden = guardado();
    const bt = el("button", { type: "button", class: "ag-pares-topo", "aria-expanded": String(!corpo.hidden), onClick: () => {
      corpo.hidden = !corpo.hidden;
      bt.setAttribute("aria-expanded", String(!corpo.hidden));
      try {
        localStorage.setItem(CHAVE_PARES, corpo.hidden ? "fechado" : "aberto");
      } catch (_) {}
    } }, el("span", { text: titulo }), el("span", { class: "ag-seta-faixa", "aria-hidden": "true", text: "⌄" }));
    pares.replaceChildren(bt, corpo);
    pares.hidden = false;
  }
  async function desenharPares(eu, minha) {
    pares.hidden = true;
    if (!eu.card?.is_visible) return;
    if (nivel(eu) === 1) {
      faixaPares("Pares da Semana", [el("div", { class: "ag-convite" }, el("p", { text: "Complete o seu card para entrar na curadoria semanal." }),
        el("button", { type: "button", class: "ag-bt-2", text: "Completar", onClick: () => comNivel2(() => dispatchEvent(new CustomEvent("cc-agora-mudou"))) }))]);
      return;
    }
    const lista = [...(await api.pares()), ...(modoTeste() ? paresExemplo(eu.lente, lenteDe(eu.lente)?.contraponto_slug) : [])];
    if (minha !== vez || !lista.length) return;
    faixaPares("Pares da Semana", [el("div", { class: "ag-trilho-h" }, lista.map((p) =>
      el("button", { type: "button", class: "ag-mini", onClick: () => abrirCard(p.card_id) },
        el("span", { class: "ag-mini-selo", text: SELOS[p.tipo] }), p.exemplo ? selo() : null,
        el("span", { class: "ag-mini-quem" }, avatar(p.nome, p.avatar), el("span", {}, el("strong", { text: p.nome }), el("small", { text: lenteDe(p.lente)?.nome || "" }))),
        el("span", { class: "ag-mini-linha", text: motivo(p, eu) }))))]);
  }

  async function desenharQuorum(minha) {
    const q = await api.quorum();
    if (minha !== vez) return;
    quorum.hidden = !q?.city_display;
    if (quorum.hidden) return;
    quorum.classList.toggle("aceso", q.quorum_reached);
    const texto = q.quorum_reached
      ? `✦ Quórum atingido em ${lugarDoBanco(q.city_display)} (${q.count_opt_in} membros) · Encontro em radar`
      : `📍 ${lugarDoBanco(q.city_display)} · ${q.count_opt_in} de ${q.quorum_target} topam encontro presencial`;
    const bt = el("button", { type: "button", class: "ag-topo-quorum", "aria-pressed": String(q.user_opted_in), text: q.user_opted_in ? "Tô dentro ✓" : "Topo", onClick: async () => {
      bt.disabled = true;
      try {
        await api.preferencias({ encontro: !q.user_opted_in });
        somEnvio();
        await desenharQuorum(vez);
      } catch (_) {
        bt.disabled = false;
        bt.textContent = "Tentar de novo";
      }
    } });
    quorum.replaceChildren(el("p", { text: texto }), bt);
  }

  async function desenharLendo(minha) {
    const todos = [...(await api.leituras()), ...(modoTeste() ? leiturasExemplo() : [])];
    if (minha !== vez) return false;
    const antes = definirLeituras(todos);
    const mesmos = todos.filter((x) => x.mesmo);
    lendo.hidden = !mesmos.length;
    lendo.replaceChildren(el("button", { type: "button", class: "ag-chip", text: "📖 Lendo o mesmo que você", onClick: () =>
      abrirFolha("Lendo o mesmo que você", el("ul", { class: "ag-sinais" }, mesmos.map((x) =>
        el("li", {}, el("button", { type: "button", class: "ag-sinal-quem", onClick: () => abrirCard(x.card_id) }, avatar(x.nome, x.avatar),
          el("span", {}, el("strong", { text: x.nome }), el("small", { text: `📖 ${x.titulo}` })), x.exemplo ? selo() : null))))) }));
    return antes;
  }

  async function desenharRecentes(minha) {
    const cards = [...(await api.listar({}, 0)).filter((c) => !c.e_meu), ...(modoTeste() ? exemplos(true) : [])].slice(0, 6);
    if (minha !== vez) return;
    recentes.hidden = !cards.length;
    recentes.replaceChildren(el("h2", { class: "ag-h2", text: "Recém-chegados na Ágora" }), el("div", { class: "ag-trilho-h" }, cards.map((c) =>
      el("button", { type: "button", class: "ag-mini", onClick: () => abrirCard(c.card_id) },
        el("span", { class: "ag-mini-quem" }, avatar(c.nome, c.avatar), el("span", {}, el("strong", { text: c.nome }), el("small", { text: lenteDe(c.lente)?.nome || "" }))), c.exemplo ? selo() : null,
        el("span", { class: "ag-mini-linha", text: c.profissao || AREAS[c.area] || local(c) })))));
  }

  /** Devolve true se as leituras mudaram (os cards já desenhados precisam do selo). */
  async function carregar(mapaEu) {
    const minha = ++vez;
    let mudouLeitura = false;
    const eu = await api.meuCard().catch(() => null);
    await Promise.all([
      desenharPares({ ...(eu || {}), lente: mapaEu?.lente }, minha).catch(() => (pares.hidden = true)),
      desenharQuorum(minha).catch(() => (quorum.hidden = true)),
      desenharLendo(minha).then((m) => (mudouLeitura = m), () => (lendo.hidden = true)),
      desenharRecentes(minha).catch(() => (recentes.hidden = true)),
    ]);
    return mudouLeitura;
  }
  return { pares, quorum, lendo, recentes, carregar };
}
