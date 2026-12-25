// Comunidade (só admin): pedidos de entrada e todas as contas, por turma.
// A proteção REAL é a RLS (profiles e turma_membros) e o cc_eh_admin() dentro das RPCs; aqui só se organiza a tela.
// Tudo que vem do banco entra por textContent (evita XSS).
import { getClient, getState, traduzirErro } from "./auth.js";
import { ehTabelaAusente, nomeDaTurma } from "./acesso-turma.js";
import { somConquista } from "./ui-sons.js";

const PAGINA = 1000; // teto de linhas por resposta do Supabase
const SITUACOES = [
  ["todas", "Todas"],
  ["aprovada", "Na turma"],
  ["pendente", "Pendentes"],
  ["recusada", "Recusados"],
  ["sem", "Sem pedido"],
];
const ROTULO = { pendente: "Pendente", aprovada: "Na turma", recusada: "Recusada" };

function el(tag, attrs = {}, ...filhos) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
    else node.setAttribute(k, String(v));
  }
  node.append(...filhos.filter((f) => f !== null && f !== undefined && f !== false));
  return node;
}
const vazio = (texto) => el("p", { class: "vazio", text: texto });
const semAcento = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const data = (v) => (v ? new Date(v).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }) : "");

/** Número de pedidos pendentes, ou null quando não é admin ou o banco não respondeu. Avisa o menu da conta (navegacao.js). */
export async function contarPedidos() {
  if (getState().role !== "admin") return null;
  const { data: linhas, error } = await getClient().from("turma_membros").select("id").eq("status", "pendente");
  const n = error ? null : (linhas || []).length;
  avisar(n);
  return n;
}
function avisar(n) {
  dispatchEvent(new CustomEvent("cc-comunidade", { detail: { admin: true, pedidos: n || 0 } }));
}

async function lerTudo(tabela, colunas) {
  const tudo = [];
  for (let de = 0; ; de += PAGINA) {
    const { data: parte, error } = await getClient().from(tabela).select(colunas).order("id").range(de, de + PAGINA - 1);
    if (error) throw error;
    tudo.push(...(parte || []));
    if ((parte || []).length < PAGINA) return tudo;
  }
}

// Uma entrada por conta, com os vínculos de turma dentro.
async function carregarPessoas() {
  const [perfis, vinculos, turmas] = await Promise.all([
    lerTudo("profiles", "id, nome, email, whatsapp, role, created_at"),
    lerTudo("turma_membros", "id, user_id, turma_id, status, nome, email, whatsapp, created_at"),
    lerTudo("turmas", "id, nome, ativa"),
  ]);
  const pessoas = new Map(perfis.map((p) => [p.id, { ...p, vinculos: [] }]));
  for (const v of vinculos) {
    if (!pessoas.has(v.user_id)) pessoas.set(v.user_id, { id: v.user_id, vinculos: [] });
    const p = pessoas.get(v.user_id);
    p.vinculos.push(v);
    p.nome ||= v.nome;
    p.email ||= v.email;
    p.whatsapp ||= v.whatsapp;
  }
  return { pessoas: [...pessoas.values()], turmas };
}

function linkWhatsapp(numero) {
  let d = String(numero || "").replace(/\D/g, "");
  if (!d) return document.createTextNode("Não informado");
  if (d.length === 10 || d.length === 11) d = "55" + d; // número brasileiro sem o código do país
  return el("a", { href: `https://wa.me/${d}`, target: "_blank", rel: "noopener noreferrer", text: String(numero) });
}

/** Monta o painel em `caixa`. `aoContar(n)` recebe o número de pedidos pendentes a cada carga. */
export function montarComunidade(caixa, { aoContar = () => {} } = {}) {
  let vista = "pedidos";
  let situacao = "todas";
  let turma = "todas";
  let busca = "";
  let dados = { pessoas: [], turmas: [] };
  let carga = 0;

  const aviso = el("p", { class: "auth-status", role: "status", "aria-live": "polite" });
  const abas = el("div", { class: "bib-linha", role: "group", "aria-label": "Escolher lista" });
  const filtros = el("div", { class: "com-filtros" });
  const lista = el("div", { class: "com-lista" });
  const nomeTurma = (id) => nomeDaTurma(dados.turmas, id) || `Turma ${id}`;
  const pendentes = () =>
    dados.pessoas
      .flatMap((p) => p.vinculos.filter((v) => v.status === "pendente").map((v) => ({ p, v })))
      .sort((a, b) => String(a.v.created_at).localeCompare(String(b.v.created_at)));

  const pilula = (texto, ativa, aoTocar) => el("button", { type: "button", class: "bib-pilula", "aria-pressed": String(ativa), text: texto, onClick: aoTocar });

  function dizer(texto, tipo = "ok") {
    aviso.textContent = texto;
    aviso.dataset.tipo = tipo;
  }

  async function agir(card, chamada, feito, { festa = false } = {}) {
    const controles = [...card.querySelectorAll("button, select")];
    controles.forEach((c) => (c.disabled = true));
    dizer("");
    let error;
    try {
      ({ error } = await chamada());
    } catch (err) {
      error = err;
    }
    if (error) {
      controles.forEach((c) => (c.disabled = false));
      const semFuncao = error.code === "PGRST202";
      const msg = card.querySelector("[data-erro]");
      msg.dataset.tipo = "erro";
      msg.textContent = semFuncao ? "Falta rodar o SQL do menu Comunidade no Supabase." : error.code === "P0001" ? error.message : traduzirErro(error);
      return;
    }
    if (festa) somConquista();
    if (await carregar()) dizer(feito);
  }

  const decidir = (card, p, v, decisao, feito) =>
    agir(card, () => getClient().rpc("cc_decidir_turma", { p_membro_id: v.id, p_decisao: decisao }), feito, { festa: decisao === "aprovada" });

  // Seletor de turma + botão. Sem outra turma ativa para oferecer, não aparece.
  function escolherTurma(card, p, rotulo, botao, de = null) {
    const ocupadas = new Set(p.vinculos.filter((v) => de === null || v.status === "aprovada" || v.turma_id === de).map((v) => String(v.turma_id)));
    const opcoes = dados.turmas.filter((t) => t.ativa && !ocupadas.has(String(t.id)));
    if (!opcoes.length) return null;
    const sel = el("select", { class: "bib-busca", "aria-label": `${rotulo}: ${p.nome || p.email || "pessoa"}` }, ...opcoes.map((t) => el("option", { value: t.id, text: nomeTurma(t.id) })));
    const bt = el("button", {
      type: "button",
      class: "btn-admin btn-secundario",
      text: botao,
      onClick: () =>
        agir(
          card,
          () => getClient().rpc("cc_admin_definir_turma", { p_user_id: p.id, p_para: Number(sel.value), p_de: de }),
          `${p.nome || p.email || "A pessoa"} agora está na ${nomeTurma(sel.value)}.`,
          { festa: true }
        ),
    });
    return el("div", { class: "com-turma" }, el("span", { class: "com-rotulo", text: rotulo }), el("div", { class: "com-turma-linha" }, sel, bt));
  }

  function blocoVinculo(card, p, v) {
    const quem = p.nome || p.email || "A pessoa";
    const bt = (texto, classe, decisao, feito) => el("button", { type: "button", class: `btn-admin ${classe}`, text: texto, onClick: () => decidir(card, p, v, decisao, feito) });
    const aprovar = () => bt("Aprovar", "btn-aprovar", "aprovada", `${quem} entrou na ${nomeTurma(v.turma_id)}.`);
    const acoes = {
      pendente: () => [aprovar(), bt("Recusar", "btn-recusar", "recusada", `Pedido de ${quem} recusado.`)],
      aprovada: () => [bt("Revogar acesso", "btn-recusar", "recusada", `Acesso de ${quem} revogado.`)],
      recusada: () => [aprovar()],
    }[v.status]?.();
    return el(
      "div",
      { class: "com-vinculo" },
      el("div", { class: "admin-card-head" }, el("strong", { text: nomeTurma(v.turma_id) }), el("span", { class: `status-pill status-${v.status}`, text: ROTULO[v.status] || v.status })),
      el("p", { class: "com-data", text: `Pedido em ${data(v.created_at)}` }),
      el("div", { class: "admin-acoes" }, ...(acoes || [])),
      v.status === "recusada" ? null : escolherTurma(card, p, v.status === "pendente" ? "Aprovar em outra turma" : "Trocar de turma", v.status === "pendente" ? "Aprovar nela" : "Trocar", v.turma_id)
    );
  }

  function cardPessoa(p, vinculos) {
    const card = el("article", { class: "bib-card admin-card" });
    const admin = String(p.role || "").toLowerCase() === "admin";
    const pilulaTopo = admin ? el("span", { class: "status-pill", text: "Admin" }) : vinculos.length ? null : el("span", { class: "status-pill", text: "Sem pedido" });
    const linha = (rotulo, valor) => el("div", {}, el("dt", { text: rotulo }), el("dd", {}, valor));
    card.append(
      el("div", { class: "admin-card-head" }, el("h3", { text: p.nome || "Sem nome informado" }), ...(pilulaTopo ? [pilulaTopo] : [])),
      el("dl", { class: "admin-dados" }, linha("E-mail", p.email || "Não informado"), linha("WhatsApp", linkWhatsapp(p.whatsapp)), ...(p.created_at ? [linha("Conta criada em", data(p.created_at))] : [])),
      ...vinculos.map((v) => blocoVinculo(card, p, v))
    );
    if (!admin && !p.vinculos.some((v) => v.status !== "recusada")) {
      const colocar = escolherTurma(card, p, "Colocar em uma turma", "Colocar");
      if (colocar) card.append(colocar);
    }
    card.append(el("p", { class: "auth-status", role: "alert", "data-erro": "" }));
    return card;
  }

  function filtradas() {
    const termo = semAcento(busca.trim());
    const numero = /^[\d\s()+-]+$/.test(busca) ? busca.replace(/\D/g, "") : "";
    return dados.pessoas
      .filter((p) => {
        if (termo && !semAcento(`${p.nome || ""} ${p.email || ""}`).includes(termo) && !(numero && String(p.whatsapp || "").replace(/\D/g, "").includes(numero))) return false;
        const vs = turma === "todas" ? p.vinculos : p.vinculos.filter((v) => String(v.turma_id) === turma);
        if (situacao === "sem") return !p.vinculos.length && String(p.role || "").toLowerCase() !== "admin";
        if (situacao !== "todas") return vs.some((v) => v.status === situacao);
        return turma === "todas" || vs.length > 0;
      })
      .sort((a, b) => semAcento(a.nome || a.email).localeCompare(semAcento(b.nome || b.email)));
  }

  function pintarLista() {
    if (vista === "pedidos") {
      const ps = pendentes();
      lista.replaceChildren(...(ps.length ? ps.map(({ p, v }) => cardPessoa(p, [v])) : [vazio("Nenhum pedido esperando resposta.")]));
      return;
    }
    const ps = filtradas();
    lista.replaceChildren(
      el("p", { class: "admin-contagem", text: `${ps.length} ${ps.length === 1 ? "pessoa" : "pessoas"}` }),
      ...(ps.length ? ps.map((p) => cardPessoa(p, p.vinculos)) : [vazio("Ninguém com esse filtro.")])
    );
  }

  function pintarFiltros() {
    filtros.hidden = vista !== "todos";
    if (filtros.hidden) return;
    const campo = el("input", { type: "search", class: "bib-busca", placeholder: "Buscar por nome, e-mail ou WhatsApp", "aria-label": "Buscar pessoa", autocomplete: "off" });
    campo.value = busca;
    campo.addEventListener("input", () => ((busca = campo.value), pintarLista()));
    const sel = el("select", { class: "bib-busca", "aria-label": "Filtrar por turma" }, el("option", { value: "todas", text: "Todas as turmas" }), ...dados.turmas.map((t) => el("option", { value: t.id, text: nomeTurma(t.id) })));
    sel.value = turma;
    sel.addEventListener("change", () => ((turma = sel.value), pintarLista()));
    const linha = el("div", { class: "bib-linha", role: "group", "aria-label": "Filtrar por situação" });
    const botoes = SITUACOES.map(([id, texto]) =>
      pilula(texto, situacao === id, () => {
        situacao = id;
        botoes.forEach((b, i) => b.setAttribute("aria-pressed", String(SITUACOES[i][0] === id)));
        sel.disabled = id === "sem"; // quem não pediu não tem turma
        pintarLista();
      })
    );
    sel.disabled = situacao === "sem";
    linha.append(...botoes);
    filtros.replaceChildren(campo, sel, linha);
  }

  function pintarAbas() {
    const trocar = (v) => () => {
      vista = v;
      dizer("");
      pintarAbas();
      pintarFiltros();
      pintarLista();
      abas.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
    };
    abas.replaceChildren(
      pilula(`Pedidos (${pendentes().length})`, vista === "pedidos", trocar("pedidos")),
      pilula(`Todos (${dados.pessoas.length})`, vista === "todos", trocar("todos"))
    );
  }

  async function carregar() {
    const minha = ++carga;
    try {
      const novos = await carregarPessoas();
      if (minha !== carga) return false;
      dados = novos;
    } catch (err) {
      if (minha === carga) lista.replaceChildren(vazio(ehTabelaAusente(err) ? "Rode o SQL da Área de Membros no Supabase para ativar as aprovações por turma." : traduzirErro(err)));
      return false;
    }
    const n = pendentes().length;
    aoContar(n);
    avisar(n);
    pintarAbas();
    pintarFiltros();
    pintarLista();
    return true;
  }

  const atualizar = el("button", { type: "button", class: "btn-secundario", text: "Atualizar", onClick: () => (dizer(""), carregar()) });
  lista.append(vazio("Carregando a comunidade…"));
  caixa.replaceChildren(el("div", { class: "admin-topo" }, abas, atualizar), aviso, filtros, lista);
  filtros.hidden = true;
  return { carregar };
}
