// Ágora · aba Guias: conversas recentes do Mural sobre os guias. Quem decide o que aparece é o banco
// (agora_debates_guias): só as turmas de que a pessoa participa. Ordem de chegada, sem contagem e sem ranking.

import { MURAL_TAGS, lenteDe } from "./perfil-dados.js";
import { api, avatar, el, modoTeste } from "./agora-dados.js";
import { selo } from "./agora-card.js";
import { somFiltro } from "./agora-sons.js";

const quando = (v) => new Date(v).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
// Só para o admin em modo de teste: mostra como o membro vê, sem link de verdade.
const exemplo = () => ({ exemplo: true, turma_id: 0, turma: "Turma de exemplo", titulo: "Guia de exemplo", tag: MURAL_TAGS[0].v, trecho: "É assim que uma pergunta feita no Mural de um guia aparece aqui para a turma.", nome: "Membro de exemplo", avatar: null, lente: null, quando: new Date().toISOString() });

export function criarGuias() {
  let itens = [];
  let turma = "";
  const chips = el("div", { class: "ag-mesa-filtros", role: "group", "aria-label": "Turma", hidden: true });
  const lista = el("div", { class: "ag-mesa-lista" });
  const no = el("section", { class: "ag-guias", "aria-label": "Conversas sobre os guias", hidden: true }, el("p", { class: "ag-nota", text: "Conversas recentes sobre os guias, só da sua turma." }), chips, lista);

  const vazio = (t) => el("div", { class: "ag-vazio" }, el("p", { text: t }));
  function desenhar() {
    const turmas = new Map(itens.map((x) => [String(x.turma_id), x.turma]));
    if (!turmas.has(turma)) turma = "";
    chips.hidden = turmas.size < 2;
    chips.replaceChildren(...[["", "Todas"], ...turmas].map(([id, t]) => el("button", { type: "button", class: "ag-chip", "aria-pressed": String(id === turma), text: t, onClick: () => ((turma = id), somFiltro(), desenhar()) })));
    const vistos = itens.filter((x) => !turma || String(x.turma_id) === turma);
    lista.replaceChildren(...(vistos.length ? vistos.map((x) => cartao(x, turmas.size > 1)) : [vazio("Ainda não há conversas sobre os guias na sua turma.")]));
  }
  function cartao(x, comTurma) {
    return el("article", { class: "ag-aviso-mesa" },
      el("header", {},
        el("span", { class: "ag-autor" }, avatar(x.nome, x.avatar), el("span", { text: x.nome })),
        lenteDe(x.lente) ? el("span", { class: "ag-pilula", text: lenteDe(x.lente).nome }) : null, x.exemplo ? selo() : null,
        el("span", { class: "ag-categoria", text: MURAL_TAGS.find((t) => t.v === x.tag)?.t || "Mural" })),
      el("p", { class: "ag-guia-livro", text: x.titulo }),
      el("p", { class: "ag-mesa-texto", text: x.trecho.length >= 220 ? `${x.trecho}…` : x.trecho }),
      el("footer", {}, el("small", { text: [quando(x.quando), comTurma ? x.turma : ""].filter(Boolean).join(" · ") }),
        x.exemplo ? null : el("a", { class: "ag-bt-2", href: `conteudos.html#ler=${encodeURIComponent(x.slug)}&mural=${x.turma_id}`, text: "Abrir no guia" })));
  }
  async function carregar() {
    if (!itens.length) lista.replaceChildren(vazio("Carregando…"));
    try {
      itens = (await api.guias()) || [];
    } catch (_) {
      return lista.replaceChildren(vazio("Não deu para abrir as conversas agora. Tente de novo em instantes."));
    }
    if (modoTeste()) itens = [...itens, exemplo()];
    desenhar();
  }
  return { no, carregar };
}
