// Desafios de Pensamento Crítico (aba da Biblioteca). Nenhuma IA roda aqui: tudo vem do acervo aprovado.
import { getClient, getState, traduzirErro } from "./auth.js";
import { CATEGORIAS, el, hojeBrasilia, linkHttps, semanaRef } from "./desafios-comum.js";
import { abrirCardDesafio } from "./card-desafio.js";
import { abrirCamada } from "./camadas.js";
import { registrarEvento } from "./telemetria.js";

let caixa = null;
let modo = "hoje";
let dados = null; // { acervo, atribuicoes, respostas }
let vez = 0; // descarta carregamentos atrasados

async function ler() {
  const c = getClient();
  const uid = getState().user?.id;
  const [a, t, r] = await Promise.all([
    c.from("desafios_acervo").select("*").eq("status", "aprovado"),
    c.from("desafios_atribuicoes").select("*").eq("user_id", uid),
    c.from("desafios_respostas").select("*").eq("user_id", uid),
  ]);
  const erro = a.error || t.error || r.error;
  if (erro) throw erro;
  return { uid, acervo: a.data || [], atribuicoes: t.data || [], respostas: r.data || [] };
}

export async function montarDesafios(container) {
  caixa = container;
  const minha = ++vez;
  if (!dados) caixa.replaceChildren(el("p", { class: "ds-nota", text: "Carregando os desafios…" }));
  try {
    const lidos = await ler();
    if (minha !== vez) return;
    dados = lidos;
    desenhar();
  } catch (e) {
    if (minha !== vez) return;
    dados = null;
    caixa.replaceChildren(el("p", { class: "ds-nota", text: traduzirErro(e) }), el("button", { type: "button", class: "ds-bt", text: "Tentar de novo", onclick: () => montarDesafios(caixa) }));
  }
}

function desenhar() {
  const aba = (id, rotulo) => el("button", { type: "button", class: "ds-aba", "aria-pressed": String(modo === id), text: rotulo, onclick: () => ((modo = id), desenhar()) });
  const palco = el("div", { class: "ds-palco" });
  const admin = getState().role === "admin";
  caixa.replaceChildren(
    admin ? el("button", { type: "button", class: "ds-bt ds-bt-admin", text: "Fábrica de Conteúdo", onclick: () => abrirFabrica() }) : "",
    el("div", { class: "ds-abas", role: "group", "aria-label": "Qual desafio" }, aba("hoje", "Desafio de Hoje"), aba("semana", "Desafio da Semana")),
    palco
  );
  if (modo === "semana") return mostrar(palco, daSemana(), "Ainda não há Desafio da Semana publicado.");
  palco.replaceChildren(el("p", { class: "ds-nota", text: "Sorteando o seu desafio…" }));
  doDia().then(
    (d) => palco.isConnected && mostrar(palco, d, "Você concluiu todos os desafios disponíveis. Em breve chega uma nova leva."),
    (e) => palco.replaceChildren(el("p", { class: "ds-nota", text: traduzirErro(e) }))
  );
}

export async function abrirFabrica(aoFechar = () => caixa && montarDesafios(caixa)) {
  const m = await import("./desafios-fabrica.js");
  m.abrirFabrica(aoFechar);
}

/** Meu Perfil: em que pé está o desafio de hoje, sem sortear ainda ("lacrado", "aberto", "feito" ou "vazio"). */
export async function estadoDoDia() {
  dados = await ler();
  const atual = dados.atribuicoes.find((a) => a.data_ref === hojeBrasilia());
  if (!atual) return { estado: livresDoDia().length ? "lacrado" : "vazio" };
  const d = dados.acervo.find((x) => x.id === atual.desafio_id);
  if (!d) return { estado: "vazio" };
  return { estado: dados.respostas.some((r) => r.desafio_id === d.id) ? "feito" : "aberto", titulo: d.titulo_curto };
}

/** Meu Perfil: sorteia (só agora, no toque) e mostra o desafio de hoje. */
export async function abrirDoDia(palco) {
  try {
    dados ||= await ler();
    mostrar(palco, await doDia(), "O desafio de hoje não está mais disponível. Amanhã tem outro.");
  } catch (e) {
    palco.replaceChildren(el("p", { class: "ds-nota", text: traduzirErro(e) }), el("button", { type: "button", class: "ds-bt", text: "Tentar de novo", onclick: () => abrirDoDia(palco) }));
  }
}

let proximoExemplo = 0;
/** Só admin (Meu Perfil): um desafio aprovado por vez, na mesma tela do membro. Nada é gravado. */
export async function mostrarExemplo(palco) {
  const { data, error } = await getClient().from("desafios_acervo").select("*").eq("status", "aprovado").order("created_at", { ascending: false });
  if (error) return palco.replaceChildren(el("p", { class: "ds-nota", text: traduzirErro(error) }));
  const lista = data || [];
  mostrar(palco, lista[proximoExemplo++ % (lista.length || 1)], "Ainda não há desafio aprovado.", true);
}

function daSemana() {
  const agora = semanaRef();
  return dados.acervo
    .filter((d) => d.modo_entrega === "semanal" && (!d.semana_ref || d.semana_ref <= agora))
    .sort((a, b) => String(b.semana_ref || "").localeCompare(String(a.semana_ref || "")) || String(b.created_at).localeCompare(String(a.created_at)))[0];
}

function livresDoDia() {
  const usados = new Set([...dados.atribuicoes, ...dados.respostas].map((x) => x.desafio_id));
  return dados.acervo.filter((d) => d.modo_entrega === "diario" && !usados.has(d.id));
}

let sorteio = null; // evita dois sorteios ao mesmo tempo
function doDia() {
  sorteio ||= sortear().finally(() => (sorteio = null));
  return sorteio;
}

async function sortear() {
  const hoje = hojeBrasilia();
  const porId = new Map(dados.acervo.map((d) => [d.id, d]));
  const atual = dados.atribuicoes.find((a) => a.data_ref === hoje);
  if (atual && porId.has(atual.desafio_id)) return porId.get(atual.desafio_id);
  if (atual) return null; // o desafio de hoje foi arquivado: não troca no mesmo dia
  const livres = livresDoDia();
  if (!livres.length) return null;
  const ultimo = [...dados.atribuicoes].sort((a, b) => b.data_ref.localeCompare(a.data_ref))[0];
  const categoria = porId.get(ultimo?.desafio_id)?.categoria;
  const outras = livres.filter((d) => d.categoria !== categoria);
  const lista = outras.length ? outras : livres;
  const escolhido = lista[Math.floor(Math.random() * lista.length)];
  const linha = { user_id: dados.uid, data_ref: hoje, desafio_id: escolhido.id };
  const { error } = await getClient().from("desafios_atribuicoes").insert(linha);
  if (error) {
    if (error.code !== "23505") throw error;
    // Já sorteado em outro aparelho: vale o que está gravado.
    const { data, error: e2 } = await getClient().from("desafios_atribuicoes").select("*").eq("user_id", dados.uid);
    if (e2) throw e2;
    dados.atribuicoes = data || [];
    return porId.get(dados.atribuicoes.find((a) => a.data_ref === hoje)?.desafio_id) || null;
  }
  dados.atribuicoes.push(linha);
  return escolhido;
}

const opcoesDe = (d, i = 0) => (Array.isArray(d.etapas?.[i]?.opcoes) ? d.etapas[i].opcoes : []);
const textoOpcao = (d, id, i = 0) => opcoesDe(d, i).find((o) => o.id === id)?.texto || "—";

/** Guias: abre em uma janela um desafio aprovado do acervo. No ensaio, nada é gravado. `guia` é o slug de onde veio. */
export async function abrirRelacionado(slug, ensaio = false, guia = null, aoResponder = null) {
  const palco = el("div", { class: "ds-palco" }, el("p", { class: "ds-nota", text: "Carregando o desafio…" }));
  const dlg = el("dialog", { class: "ds-fabrica", "aria-label": "Desafio relacionado" }, palco, el("button", { type: "button", class: "ds-bt", text: "Voltar ao guia", onclick: () => dlg.close() }));
  document.body.append(dlg);
  dlg.showModal();
  const sairDaCamada = abrirCamada(() => dlg.close());
  dlg.addEventListener("close", () => (sairDaCamada(), dlg.remove()));
  try {
    dados = await ler();
    mostrar(palco, dados.acervo.find((d) => d.slug === slug), "Este desafio não está mais disponível.", ensaio, guia, aoResponder);
  } catch (e) {
    palco.replaceChildren(el("p", { class: "ds-nota", text: traduzirErro(e) }));
  }
}

// ensaio: mostra e revela igual ao membro, sem ler nem gravar resposta.
function mostrar(palco, d, vazio, ensaio = false, guia = null, aoResponder = null) {
  if (!d) return palco.replaceChildren(el("p", { class: "ds-vazio", text: vazio }));
  const feita = !ensaio && dados.respostas.find((r) => r.desafio_id === d.id);
  const corpo = el("div", { class: "ds-corpo" });
  palco.replaceChildren(
    el("article", { class: "ds-desafio" }, el("p", { class: "ds-kicker", text: CATEGORIAS[d.categoria] || "" }), el("h3", { text: d.titulo_curto }), el("p", { class: "ds-enunciado", text: d.enunciado }), corpo)
  );
  if (feita) revelar(corpo, d, feita.resposta);
  else perguntar(corpo, d, ensaio, guia, aoResponder);
}

function perguntar(corpo, d, ensaio, guia, aoResponder) {
  const aviso = el("p", { class: "ds-nota", role: "status" });
  let enviando = false;
  const enviar = async (resposta) => {
    if (ensaio) return revelar(corpo, d, resposta, true);
    if (enviando) return;
    enviando = true;
    corpo.setAttribute("aria-busy", "true");
    aviso.textContent = "Guardando a sua resposta…";
    const { error } = await getClient().from("desafios_respostas").insert({ user_id: dados.uid, desafio_id: d.id, resposta });
    corpo.removeAttribute("aria-busy");
    enviando = false;
    if (error && error.code !== "23505") return void (aviso.textContent = `Não deu para guardar. ${traduzirErro(error)}`);
    if (error) {
      // Respondido em outro aparelho: vale a resposta que está gravada.
      const palco = corpo.closest(".ds-palco");
      dados = await ler().catch(() => dados);
      return void (palco && mostrar(palco, d, ""));
    }
    dados.respostas.push({ user_id: dados.uid, desafio_id: d.id, resposta });
    if (guia) registrarEvento("desafio_respondido", d.slug, { guia }); // só de onde veio, nunca a resposta
    aoResponder?.();
    revelar(corpo, d, resposta);
  };
  const botoes = (i, ao) => el("div", { class: "ds-opcoes" }, ...opcoesDe(d, i).map((o) => el("button", { type: "button", class: "ds-opcao", text: o.texto, onclick: () => ao(o.id) })));

  if (d.tipo === "estimativa") {
    const c = d.config_estimativa;
    const meio = Number(c.min) + Math.round((c.max - c.min) / 2 / c.passo) * c.passo;
    const saida = el("output", { class: "ds-valor", text: `${meio} ${c.unidade || ""}` });
    const range = el("input", { type: "range", class: "ds-range", min: c.min, max: c.max, step: c.passo, value: meio, "aria-label": "Sua estimativa" });
    range.addEventListener("input", () => (saida.textContent = `${range.value} ${c.unidade || ""}`));
    corpo.replaceChildren(saida, range, el("button", { type: "button", class: "ds-bt ds-bt-forte", text: "Confirmar", onclick: () => enviar({ valor: Number(range.value) }) }), aviso);
  } else if (d.tipo === "duplo_padrao") {
    const escolhas = [];
    const cena = (i) => {
      const bloco = el("div", { class: "ds-cena" }, el("p", { class: "ds-kicker", text: d.etapas[i].rotulo || `Cena ${i + 1}` }), el("p", { class: "ds-enunciado", text: d.etapas[i].texto }), botoes(i, (id) => {
        escolhas[i] = id;
        if (i === 0) cena(1);
        else enviar({ escolhas: [...escolhas] });
      }));
      corpo.replaceChildren(bloco, aviso);
    };
    cena(0);
  } else corpo.replaceChildren(botoes(0, (id) => enviar({ escolha: id })), aviso);
}

function revelar(corpo, d, resposta, ensaio = false) {
  const r = d.revelacao || {};
  const itens = [];
  if (d.tipo === "pegadinha") {
    const certa = resposta.escolha === r.correta;
    itens.push(el("p", { class: `ds-veredito ${certa ? "certo" : "errado"}`, text: certa ? "Acertou" : "Não era essa" }), el("p", {}, "Você marcou: ", el("strong", { text: textoOpcao(d, resposta.escolha) })));
    if (!certa) itens.push(el("p", {}, "Resposta: ", el("strong", { text: textoOpcao(d, r.correta) })));
  } else if (d.tipo === "dilema") {
    itens.push(el("p", {}, "Você escolheu: ", el("strong", { text: textoOpcao(d, resposta.escolha) })));
    if (r.por_escolha?.[resposta.escolha]) itens.push(el("p", { text: r.por_escolha[resposta.escolha] }));
  } else if (d.tipo === "estimativa") {
    const c = d.config_estimativa;
    const perto = Math.abs(resposta.valor - c.valor_real) <= c.tolerancia;
    itens.push(el("p", { class: `ds-veredito ${perto ? "certo" : "errado"}`, text: perto ? "Chegou perto" : "Ficou longe" }), el("p", { text: `Você: ${resposta.valor} ${c.unidade || ""} · Referência: ${String(c.valor_real).replace(".", ",")} ${c.unidade || ""}` }));
  } else {
    const [a, b] = resposta.escolhas || [];
    itens.push(
      el("p", { class: `ds-veredito ${a === b ? "certo" : "errado"}`, text: a === b ? "Mesma régua nas duas cenas" : "A régua mudou" }),
      el("div", { class: "ds-lado" }, ...[a, b].map((id, i) => el("div", {}, el("p", { class: "ds-kicker", text: d.etapas[i]?.rotulo || `Cena ${i + 1}` }), el("p", { text: d.etapas[i]?.texto }), el("strong", { text: textoOpcao(d, id, i) }))))
    );
  }
  const fonte = linkHttps(r.fonte_url);
  const turma = el("div", { class: "ds-turma" });
  corpo.replaceChildren(
    ...itens,
    el("p", { class: "ds-kicker", text: r.conceito || d.conceito_chave }),
    el("p", { text: r.explicacao || "" }),
    r.autor_ref || fonte ? el("p", { class: "ds-nota" }, r.autor_ref || "", fonte && r.autor_ref ? " · " : "", fonte ? el("a", { href: fonte, target: "_blank", rel: "noopener noreferrer", text: "Ver a fonte" }) : "") : "",
    turma,
    el("button", {
      type: "button",
      class: "ds-bt ds-bt-forte",
      text: "Gerar Card para Stories",
      onclick: () => abrirCardDesafio(d.card_texto, (acao) => !ensaio && registrarEvento("stories_gerado", null, { modo: "desafio", acao })),
    })
  );
  estatisticas(turma, d);
}

// Só aparece a partir de 5 respostas (o banco decide); antes disso, nada.
async function estatisticas(caixaTurma, d) {
  const { data, error } = await getClient().rpc("obter_estatisticas_desafio", { p_desafio: d.id });
  if (error || !data?.disponivel) return;
  const barra = (rotulo, pct) => el("div", { class: "ds-barra" }, el("span", { text: rotulo }), el("b", { text: `${pct}%` }), el("i", { style: `width:${Math.min(100, pct)}%` }));
  let barras;
  if (d.tipo === "estimativa") barras = [el("p", { text: `Média das respostas: ${String(data.media).replace(".", ",")} ${d.config_estimativa.unidade || ""}` }), barra("Chegaram perto", data.pct_perto)];
  else if (d.tipo === "duplo_padrao") barras = [barra("Mantiveram a mesma régua", data.pct_mesma_regua)];
  else barras = opcoesDe(d).map((o) => barra(o.texto, data.escolhas?.[o.id] || 0));
  caixaTurma.replaceChildren(el("p", { class: "ds-kicker", text: "A comunidade" }), ...barras);
}
