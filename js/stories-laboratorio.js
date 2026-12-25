// Laboratório de Stories: simulador do Card para Stories, só para admin, em meu-perfil.html?teste_stories=1.
// Usa apenas dados simulados: não lê as respostas de ninguém, não fala com o banco e não grava eventos.

import { BLOCO_B, CCMET, HABILIDADES, LENTES, imagemLente, lenteDe } from "./perfil-dados.js";
import { abrirCardStories, carregarImagem, gerarCanvasStories, MAX_LINHAS, MIN_Y } from "./card-stories.js";
import { CARDS_POR_DEBATE, ESPELHO_POOL, FOCO_MATRIZ, SEMANA_POOL, TENSAO_HABITOS, montarWhitelistStories, resolverCardStories } from "./espelho-stories-dados.js";

const MIN_CARACTERES = 85;
const MAX_CARACTERES = 150;
const DEBATE = Object.keys(CARDS_POR_DEBATE)[0];
const HABITOS = BLOCO_B.map((b) => [b.k, `${b.k} · ${b.habito}`]);
const TIPOS = [["frente", "frente"], ["rigor", "rigor"], ["alinhada", "alinhada"]];
const SEMANAS = [
  ["concluiu_analise", "1 · Concluiu análise (genérico)"],
  ["debate", "1 · Concluiu o Debate 03"],
  ["concluiu_expedicao", "2 · Concluiu Expedição"],
  ["micro_frente", "3a · Microcalibração: frente"],
  ["micro_rigor", "3b · Microcalibração: rigor"],
  ["micro_alinhada", "3c · Microcalibração: alinhada"],
  ["participou_mural", "4 · Participou do Mural"],
  ["respondeu_contraponto", "5 · Respondeu o Contraponto"],
  ["registrou_atrito", "6 · Registrou Atrito do dia"],
  ["avancou_analise", "7 · Avançou na análise"],
  ["constancia", "8 · Constância"],
  ["vazia", "9 · Semana vazia"],
];

/** Sinais simulados para cair em um estado da fila semanal. */
function semanaDe(estado) {
  if (estado === "vazia") return {};
  if (estado === "debate") return { concluiu_analise: true, debate_slug: DEBATE };
  if (estado.startsWith("micro_")) return { fez_microcalibracao: true, direcao_micro: estado.slice(6) };
  if (estado === "constancia") return { pratica_sem_cofre: true };
  return { [estado]: true };
}

const INICIAL = {
  lente: "socrates", tipo: "frente", errouGarantia: true, perto: "3", alc: "3", foco: "forca_inferencial", habilidade: "argumentar",
  modoTensao: "par", forte: "i7", fraco: "i10", semana: "debate",
};

function whitelistDe(e) {
  const lente = lenteDe(e.lente);
  return montarWhitelistStories({
    cicloNum: 1,
    lente,
    contraponto: lenteDe(lente.contraponto_slug),
    habilidadeFoco: e.habilidade,
    espelho: { tipo: e.tipo, foco: e.foco, errouGarantia: e.errouGarantia, perto: Number(e.perto), alc: Number(e.alc) },
    tensao: e.modoTensao === "par" ? { modo: "par", forte: e.forte, fraco: e.fraco } : { modo: e.modoTensao },
    semanaResumo: semanaDe(e.semana),
    seed: 0,
  });
}

/* ---------- auditoria ---------- */

/** Todos os estados do catálogo: [estado simulado, modo]. Passa pelo mesmo seletor que o membro usa. */
function estadosDoCatalogo() {
  const lista = LENTES.map((l) => [{ lente: l.slug }, "lente"]);
  for (const chave of Object.keys(ESPELHO_POOL)) {
    if (chave === "frente_garantia") lista.push([{ tipo: "frente", errouGarantia: true }, "espelho"]);
    else if (chave === "rigor_ajuste") lista.push([{ tipo: "rigor", errouGarantia: false, perto: 0, alc: 3 }, "espelho"]);
    else {
      const corte = chave.indexOf("_");
      lista.push([{ tipo: chave.slice(0, corte), foco: chave.slice(corte + 1), errouGarantia: false, perto: 5 }, "espelho"]);
    }
  }
  for (const chave of Object.keys(TENSAO_HABITOS)) {
    const [forte, fraco] = chave.split("_");
    lista.push([chave.startsWith("uniforme") ? { modoTensao: chave } : { modoTensao: "par", forte, fraco }, "tensao"]);
  }
  for (const [habilidade, focos] of Object.entries(FOCO_MATRIZ)) for (const foco of Object.keys(focos)) lista.push([{ habilidade, foco }, "foco"]);
  for (const [semana] of SEMANAS) if (semana !== "vazia") lista.push([{ semana }, "semana"]);
  return lista;
}

/** Quantas frases existem no catálogo, contadas direto dos dados. */
const totalDoCatalogo = () =>
  LENTES.length +
  Object.values(ESPELHO_POOL).reduce((s, x) => s + x.f.length, 0) +
  Object.values(TENSAO_HABITOS).flat().length +
  Object.values(FOCO_MATRIZ).reduce((s, x) => s + Object.keys(x).length, 0) +
  Object.values(SEMANA_POOL).reduce((s, x) => s + x.f.length, 0) +
  Object.values(CARDS_POR_DEBATE).flat().length;

export async function auditarFrases(aoAvancar = () => {}) {
  const cv = document.createElement("canvas"); // uma tela só: o iPhone tem limite de memória para canvas
  const imagens = {};
  const vistas = new Set();
  const erros = [];
  const avisos = [];
  let maxLinhas = 0;
  let menorY = Infinity;
  for (const [estado, modo] of estadosDoCatalogo()) {
    const w = whitelistDe({ ...INICIAL, ...estado });
    const total = resolverCardStories(w, modo).totalVariacoes || 0;
    for (let i = 0; i < total; i++) {
      const card = resolverCardStories(w, modo, i);
      imagens[w.lente.slug] ||= await carregarImagem(imagemLente(w.lente.slug));
      const { medidas } = await gerarCanvasStories(w.lente, card, { cv, img: imagens[w.lente.slug] });
      vistas.add(card.frase);
      maxLinhas = Math.max(maxLinhas, medidas.linhas);
      menorY = Math.min(menorY, medidas.y);
      const onde = `${card.chave} (${card.indiceAtual + 1}/${total})`;
      if (!medidas.cabe || /undefined|[{}]/.test(card.frase)) erros.push(`${onde}: ${medidas.linhas} linhas, y ${medidas.y}, largura ${medidas.largura}. ${card.frase}`);
      // As frases das lentes são anteriores à matriz e não seguem a faixa de caracteres.
      if (modo !== "lente" && (medidas.caracteres < MIN_CARACTERES || medidas.caracteres > MAX_CARACTERES)) avisos.push(`${onde}: ${medidas.caracteres} caracteres. ${card.frase}`);
      if (vistas.size % 8 === 0) {
        aoAvancar(vistas.size);
        await new Promise((ok) => setTimeout(ok)); // deixa a tela respirar
      }
    }
  }
  cv.width = cv.height = 0;
  const total = totalDoCatalogo();
  if (vistas.size !== total) erros.push(`O seletor alcançou ${vistas.size} de ${total} frases do catálogo.`);
  return { total, vistas: vistas.size, erros, avisos, maxLinhas, menorY };
}

/* ---------- painel ---------- */
function no(tag, props = {}, ...filhos) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...filhos.filter(Boolean));
  return n;
}
const sorteia = (lista) => lista[Math.floor(Math.random() * lista.length)];

export function abrirLaboratorio() {
  const estado = { ...INICIAL };
  const campos = {};
  let janela = null;

  // Mexer num controle leva à aba que ele afeta.
  const mudou = (modo) => {
    if (estado.forte === estado.fraco) estado.fraco = HABITOS.find(([k]) => k !== estado.forte)[0];
    for (const [k, c] of Object.entries(campos)) c.type === "checkbox" ? (c.checked = estado[k]) : (c.value = estado[k]);
    campos.forte.disabled = campos.fraco.disabled = estado.modoTensao !== "par";
    janela.trocar(whitelistDe(estado), modo);
  };
  const seletor = (k, rotulo, opcoes, modo, larga = false) => {
    campos[k] = no("select", {}, ...opcoes.map(([v, t]) => no("option", { value: v, textContent: t })));
    campos[k].value = estado[k];
    campos[k].addEventListener("change", () => ((estado[k] = campos[k].value), mudou(modo)));
    return no("label", { className: larga ? "larga" : "" }, rotulo, campos[k]);
  };
  const numeros = (n) => Array.from({ length: n + 1 }, (_, i) => [String(i), String(i)]);
  campos.errouGarantia = no("input", { type: "checkbox", checked: estado.errouGarantia });
  campos.errouGarantia.addEventListener("change", () => ((estado.errouGarantia = campos.errouGarantia.checked), mudou("espelho")));

  const criterios = CCMET.map((c) => [c.k, c.t]);
  const grade = no(
    "div",
    { className: "lab-grade" },
    seletor("lente", "Lente (o Contraponto acompanha)", LENTES.map((l) => [l.slug, `${l.nome} × ${lenteDe(l.contraponto_slug).nome}`]), undefined, true),
    seletor("tipo", "Espelho: tipo", TIPOS, "espelho"),
    seletor("foco", "Critério em foco", criterios, "espelho"),
    seletor("perto", "Critérios perto (0 a 5)", numeros(5), "espelho"),
    seletor("alc", "Alcances certos (0 a 3)", numeros(3), "espelho"),
    no("label", { className: "caixa larga" }, campos.errouGarantia, "errouGarantia"),
    seletor("habilidade", "Habilidade-foco", HABILIDADES.map((h) => [h.v, h.t]), "foco", true),
    seletor("modoTensao", "Tensão: modo", [["par", "Par"], ["uniforme_alta", "Uniforme alta"], ["uniforme_equilibrada", "Uniforme equilibrada"]], "tensao", true),
    seletor("forte", "Hábito forte", HABITOS, "tensao"),
    seletor("fraco", "Hábito fraco", HABITOS, "tensao"),
    seletor("semana", "Evento da Semana", SEMANAS, "semana", true)
  );

  const medidasEl = no("p", { className: "lab-medidas" });
  medidasEl.setAttribute("role", "status");
  const json = no("pre");
  const resultado = no("div", { className: "lab-auditoria", hidden: true });
  resultado.setAttribute("role", "status");

  const sortear = no("button", { type: "button", className: "an-btn-2", textContent: "Sortear perfil aleatório" });
  sortear.addEventListener("click", () => {
    for (const [k, c] of Object.entries(campos)) estado[k] = c.type === "checkbox" ? Math.random() < 0.5 : sorteia([...c.options]).value;
    mudou();
  });

  const auditar = no("button", { type: "button", className: "an-btn-2", textContent: `Auditar todas as frases (${totalDoCatalogo()})` });
  auditar.addEventListener("click", async () => {
    auditar.disabled = true;
    resultado.hidden = false;
    resultado.className = "lab-auditoria";
    try {
      const r = await auditarFrases((n) => (resultado.textContent = `Auditando… ${n} de ${totalDoCatalogo()}`));
      const lista = (itens) => (itens.length ? no("ul", {}, ...itens.map((t) => no("li", { textContent: t }))) : null);
      resultado.className = `lab-auditoria ${r.erros.length ? "ruim" : "ok"}`;
      resultado.replaceChildren(
        ...[
          no("strong", { textContent: r.erros.length ? `Reprovado: ${r.erros.length} ${r.erros.length === 1 ? "problema" : "problemas"}` : `Aprovado: ${r.vistas} de ${r.total} frases couberam sem overflow` }),
          no("div", { textContent: `Máximo de ${r.maxLinhas} linhas · texto mais alto em y ${r.menorY} (limite ${MIN_Y})` }),
          lista(r.erros),
          r.avisos.length ? no("div", { textContent: `Aviso: fora da faixa de ${MIN_CARACTERES} a ${MAX_CARACTERES} caracteres` }) : null,
          lista(r.avisos),
        ].filter(Boolean)
      );
    } catch (_) {
      resultado.className = "lab-auditoria ruim";
      resultado.textContent = "A auditoria parou no meio. Recarregue a página e tente de novo.";
    }
    auditar.disabled = false;
  });

  const painel = no(
    "details",
    { className: "lab-stories", open: true },
    no("summary", { textContent: "Laboratório de Stories · simulação" }),
    medidasEl,
    grade,
    no("div", { className: "lab-botoes" }, sortear, auditar),
    resultado,
    no("details", {}, no("summary", { textContent: "Inspetor de Whitelist" }), json)
  );

  janela = abrirCardStories(whitelistDe(estado), {
    painel,
    aoDesenhar({ whitelist, card, medidas: m }) {
      json.textContent = JSON.stringify(whitelist, null, 2);
      medidasEl.className = `lab-medidas ${!m ? "" : m.cabe ? "ok" : "ruim"}`;
      if (!m) return (medidasEl.textContent = `${card.chave || "sem card"}: sem imagem, só a mensagem.`);
      const alertas = [m.linhas > MAX_LINHAS && `passou de ${MAX_LINHAS} linhas`, m.y < MIN_Y && `subiu acima de y ${MIN_Y}`].filter(Boolean);
      if (!m.cabe && !alertas.length) alertas.push("passou da largura");
      medidasEl.textContent = `${card.chave} · ${m.caracteres} caracteres · ${m.linhas} linhas · y inicial ${m.y}${alertas.length ? ` · ALERTA: ${alertas.join(" e ")}` : ""}`;
    },
  });
}

/** Botão no topo do Meu Perfil. Quem decide se este arquivo é carregado é js/meu-perfil.js (admin + ?teste_stories=1). */
export function iniciarLaboratorio() {
  const bt = no("button", { type: "button", className: "an-btn", textContent: "Abrir Laboratório de Stories" });
  bt.addEventListener("click", abrirLaboratorio);
  document.querySelector("main")?.prepend(no("div", { className: "lab-abrir" }, bt));
}
