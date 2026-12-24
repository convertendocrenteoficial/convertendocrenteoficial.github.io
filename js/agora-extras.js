// Ágora · aba Lentes: Pares da Semana, quórum da cidade, "lendo o mesmo que você" e recém-chegados.
// Cada faixa se esconde sozinha se não houver o que mostrar; nenhuma delas trava a página.

import { lenteDe } from "./perfil-dados.js";
import { AREAS, api, avatar, el, local } from "./agora-dados.js";
import { abrirCard, abrirFolha, definirLeituras } from "./agora-card.js";
import { comNivel2, nivel } from "./agora-entrada.js";
import { somDesfazer, somEnvio, somErro } from "./agora-sons.js";

const SELOS = { espelho: "Espelho", ponte_pratica: "Ponte Prática", contraste: "Contraste" };
function motivo(p, eu) {
  if (p.tipo === "espelho") return p.lente === eu.lente ? "Mesma lente que você" : p.area && p.area === eu.card?.area ? `Também em ${AREAS[p.area]}` : "Repertório próximo do seu";
  if (p.tipo === "ponte_pratica") return p.cidade && local(p) === local(eu.card) ? "Na mesma cidade que você" : p.area && p.area === eu.card?.area ? `Também em ${AREAS[p.area]}` : "Buscas e ofertas que se cruzam";
  return `Olha por outra lente: ${lenteDe(p.lente)?.nome || ""}`;
}

export function criarExtras(aoNovidade = () => {}) {
  const pares = el("section", { class: "ag-pares", hidden: true });
  const quorum = el("section", { class: "ag-quorum", hidden: true });
  const lendo = el("div", { class: "ag-lendo", hidden: true });
  const recentes = el("section", { class: "ag-recentes", hidden: true });
  const vazio = el("p", { class: "ag-proposito", hidden: true, text: "Quando houver pares, quórum ou gente nova, aparece aqui." });
  let vez = 0;

  function faixaPares(titulo, filhos) {
    pares.replaceChildren(el("h2", { class: "ag-pares-titulo", text: titulo }), el("div", { class: "ag-pares-corpo" }, ...filhos));
    pares.hidden = false;
  }
  // O que faz o pontinho âmbar aparecer: pares novos na semana ou quórum quase completo.
  let idsPares = "";
  let quaseQuorum = "";
  const contar = () => aoNovidade([idsPares, quaseQuorum].filter(Boolean).join("|"));
  async function desenharPares(eu, minha) {
    pares.hidden = true;
    idsPares = "";
    if (!eu.card?.is_visible) return;
    if (nivel(eu) === 1) {
      faixaPares("Pares da Semana", [el("div", { class: "ag-convite" }, el("p", { text: "Complete o seu card para entrar na curadoria semanal." }),
        el("button", { type: "button", class: "ag-bt-2", text: "Completar", onClick: () => comNivel2(() => dispatchEvent(new CustomEvent("cc-agora-mudou"))) }))]);
      return;
    }
    const lista = await api.pares();
    if (minha !== vez || !lista.length) return;
    idsPares = lista.map((p) => p.card_id).sort().join(",");
    faixaPares("Pares da Semana", [el("div", { class: "ag-trilho-h" }, lista.map((p) =>
      el("button", { type: "button", class: "ag-mini", onClick: () => abrirCard(p.card_id) },
        el("span", { class: "ag-mini-selo", text: SELOS[p.tipo] }),
        el("span", { class: "ag-mini-quem" }, avatar(p.nome, p.avatar), el("span", {}, el("strong", { text: p.nome }), el("small", { text: lenteDe(p.lente)?.nome || "" }))),
        el("span", { class: "ag-mini-linha", text: motivo(p, eu) }))))]);
  }

  async function desenharQuorum(minha) {
    const q = await api.quorum();
    if (minha !== vez) return;
    quorum.hidden = !q?.city_display;
    quaseQuorum = q?.city_display && !q.quorum_reached && q.quorum_target - q.count_opt_in <= 2 ? `quorum ${q.count_opt_in}` : "";
    contar();
    if (quorum.hidden) return;
    quorum.classList.toggle("aceso", q.quorum_reached);
    const texto = q.quorum_reached
      ? `✦ Quórum atingido em ${q.city_display} (${q.count_opt_in} membros) · Encontro em radar`
      : `📍 ${q.city_display} · ${q.count_opt_in} de ${q.quorum_target} topam encontro presencial`;
    const bt = el("button", { type: "button", class: "ag-topo-quorum", "aria-pressed": String(q.user_opted_in), text: q.user_opted_in ? "Tô dentro ✓" : "Topo", onClick: async () => {
      bt.disabled = true;
      try {
        await api.preferencias({ encontro: !q.user_opted_in });
        (q.user_opted_in ? somDesfazer : somEnvio)();
        await desenharQuorum(vez);
      } catch (_) {
        bt.disabled = false;
        bt.textContent = "Tentar de novo";
        somErro();
      }
    } });
    quorum.replaceChildren(el("p", { text: texto }), bt);
  }

  async function desenharLendo(minha) {
    const todos = await api.leituras();
    if (minha !== vez) return false;
    const antes = definirLeituras(todos);
    const mesmos = todos.filter((x) => x.mesmo);
    lendo.hidden = !mesmos.length;
    lendo.replaceChildren(el("button", { type: "button", class: "ag-chip", text: "📖 Lendo o mesmo que você", onClick: () =>
      abrirFolha("Lendo o mesmo que você", el("ul", { class: "ag-sinais" }, mesmos.map((x) =>
        el("li", {}, el("button", { type: "button", class: "ag-sinal-quem", onClick: () => abrirCard(x.card_id) }, avatar(x.nome, x.avatar),
          el("span", {}, el("strong", { text: x.nome }), el("small", { text: `📖 ${x.titulo}` }))))))) }));
    return antes;
  }

  async function desenharRecentes(minha) {
    const cards = (await api.listar({}, 0)).filter((c) => !c.e_meu).slice(0, 6);
    if (minha !== vez) return;
    recentes.hidden = !cards.length;
    recentes.replaceChildren(el("h2", { class: "ag-h2", text: "Recém-chegados na Ágora" }), el("div", { class: "ag-trilho-h" }, cards.map((c) =>
      el("button", { type: "button", class: "ag-mini", onClick: () => abrirCard(c.card_id) },
        el("span", { class: "ag-mini-quem" }, avatar(c.nome, c.avatar), el("span", {}, el("strong", { text: c.nome }), el("small", { text: lenteDe(c.lente)?.nome || "" }))),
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
    if (minha === vez) {
      vazio.hidden = [pares, quorum, lendo, recentes].some((n) => !n.hidden);
      contar();
    }
    return mudouLeitura;
  }
  return { pares, quorum, lendo, recentes, vazio, carregar };
}
