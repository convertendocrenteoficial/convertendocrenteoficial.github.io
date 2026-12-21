// Anamnese Interativa · Ciclo 1 (4 etapas, 16 itens). Especificação: docs/spec-anamnese-perfil.md
// Grava em perfis_membros, anamnese_ciclos e (só com consentimento LGPD) anamnese_dados_sensiveis.
// "?ciclo=novo" (PR C): reavaliação no fim dos 90 dias. Grava um ciclo NOVO (anamnese_ciclos N +
// ciclos_historico N) e nunca regrava a linha de base do Ciclo 1 nem os dados sensíveis.
// "?refazer=1" regrava o Ciclo 1 e é só para admin (modo de teste).
// Todo texto vindo do usuário é renderizado com textContent. Proteção real: RLS no Supabase.

import { initAuth, getClient, getState, getDisplayName, traduzirErro } from "./auth.js";
import {
  TEMPOS, OBJETIVOS, POSICOES, INFANCIA, INFLUENCIAS, BLOCO_B, ESCALA_B, CENARIO_13, ALCANCES, FRASES_13,
  ARGUMENTO_14, CCMET, ESCALA_CCMET, HABILIDADES, CHAVE_ADIADA, avatarDe, buscarTurma, calmo, guardarLocal,
  calcularLenteDoCiclo,
} from "./perfil-dados.js";
import { tocar, botaoSom, iniciarFundo, etapaFundo, pararFundo } from "./sons.js";
import { registrarEvento } from "./telemetria.js";

const raiz = document.querySelector("[data-anamnese]");
const ETAPAS = 4;
const FEEDBACK = [
  "Ritmo registrado — vamos ajustar suas recomendações a isso.",
  "Hábitos anotados — eles viram o seu ponto de partida, não uma nota.",
  "Calibração registrada — o espelho vai cruzar isso com o que você marcou antes.",
];

// Respostas em memória até "Gerar meu perfil".
const r = {
  tempo: "", objetivo: "",
  consentimento: false, posicao: "", infancia: "", influencias: [],
  b: {}, alcance: {}, alcanceJust: "", ccmet: {}, confianca: 75,
  habilidade: "", conviccao: "", desfecho: "",
};
let etapa = 0; // 0 = abertura
let usuario = null;
let perfilBase = null;
// Reavaliação de ciclo (?ciclo=novo): número do ciclo que vai abrir e se há convicção no Cofre.
let cicloNovo = 0;
let temConviccao = false;
const DESFECHOS = [
  { v: "manteve", t: "Manteve" },
  { v: "restringiu", t: "Restringiu" },
  { v: "mudou", t: "Mudou" },
];

/* ---------- utilitários de DOM ---------- */
function el(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) n.setAttribute(k, "");
    else n.setAttribute(k, String(v));
  }
  for (const f of filhos) if (f !== null && f !== undefined && f !== false) n.append(typeof f === "string" ? document.createTextNode(f) : f);
  return n;
}

const SVG_CADEADO = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
function cadeado() {
  const s = el("span", { class: "cadeado", "aria-hidden": "true" });
  s.innerHTML = SVG_CADEADO;
  return s;
}

let uid = 0;
// Grupo de cartões clicáveis (rádio ou múltipla escolha).
function cartoes({ nome, opcoes, valor, multi = false, classe = "", onMudar, desabilitado = false }) {
  const grupo = el("div", { class: `an-cards ${classe}`.trim() });
  for (const o of opcoes) {
    const input = el("input", { type: multi ? "checkbox" : "radio", name: nome, value: o.v });
    input.checked = multi ? (valor || []).includes(o.v) : valor === o.v;
    input.disabled = desabilitado;
    input.addEventListener("change", () => {
      tocar("toque");
      if (multi) onMudar([...grupo.querySelectorAll("input:checked")].map((i) => i.value));
      else onMudar(o.v);
    });
    grupo.append(el("label", { class: `an-card${multi ? " multi" : ""}` }, input, el("span", { text: o.t })));
  }
  return grupo;
}

function pergunta(texto, conteudo, dica = "") {
  return el("fieldset", { class: "an-pergunta" }, el("legend", { text: texto }), dica ? el("p", { class: "an-dica", text: dica }) : null, conteudo);
}

function pilulas({ nome, escala, valor, onMudar, rotulo }) {
  const g = el("div", { class: `an-pilulas${escala.length === 5 ? " cinco" : ""}`, role: "radiogroup", "aria-label": rotulo });
  for (const n of escala) {
    const input = el("input", { type: "radio", name: nome, value: String(n), "aria-label": `${n}` });
    input.checked = Number(valor) === n;
    input.addEventListener("change", () => (tocar("toque"), onMudar(n)));
    g.append(el("label", { class: "an-pilula" }, input, el("span", { text: String(n), "aria-hidden": "true" })));
  }
  return g;
}

/* ---------- barra de progresso + micro-feedback ---------- */
let barra, feedback, rotuloEtapa, corpo, timerFeedback;
function montarCasca() {
  document.body.classList.add("anamnese-viva");
  if (!document.querySelector(".an-aura")) document.body.prepend(el("div", { class: "an-aura", "aria-hidden": "true" }, el("i"), el("i"), el("i")));
  rotuloEtapa = el("span", { text: "" });
  const pct = el("b", { text: "" });
  barra = el("i");
  feedback = el("p", { class: "an-feedback", role: "status", "aria-live": "polite" });
  const prog = el(
    "div",
    { class: "an-progresso" },
    el("div", { class: "an-progresso-topo" }, rotuloEtapa, el("span", { class: "an-progresso-dir" }, pct, botaoSom())),
    el("div", { class: "an-trilha", role: "progressbar", "aria-label": "Progresso da anamnese", "aria-valuemin": "0", "aria-valuemax": "100" }, barra),
    feedback
  );
  prog.pct = pct;
  corpo = el("div");
  raiz.replaceChildren(prog, corpo);
  return prog;
}
let casca;
function atualizarProgresso() {
  if (!casca) return;
  // Contínua: avança dentro da etapa conforme os itens obrigatórios são respondidos.
  const parcial = etapa >= 1 && etapa <= ETAPAS ? fracaoEtapa(etapa) : 0;
  const total = etapa === 0 ? 0 : Math.min(100, ((etapa - 1 + parcial) / ETAPAS) * 100);
  barra.style.width = `${total.toFixed(1)}%`;
  barra.parentElement.setAttribute("aria-valuenow", String(Math.round(total)));
  rotuloEtapa.textContent = etapa === 0 ? "Seu dossiê de estudo" : `Etapa ${etapa} de ${ETAPAS}`;
  casca.pct.textContent = etapa === 0 ? "~3 min" : `${Math.round(total)}%`;
}
function mostrarFeedback(texto) {
  clearTimeout(timerFeedback);
  feedback.textContent = texto;
  feedback.classList.add("on");
  timerFeedback = setTimeout(() => feedback.classList.remove("on"), 3200);
}

function fracaoEtapa(n) {
  const itens = {
    1: [r.tempo, r.objetivo],
    2: BLOCO_B.map((i) => r.b[i.k]),
    3: [...FRASES_13.map((f) => r.alcance[f.k]), ...CCMET.map((c) => r.ccmet[c.k]), true],
    4: [r.habilidade],
  }[n];
  return itens.filter(Boolean).length / itens.length;
}
const etapaCompleta = (n) => fracaoEtapa(n) >= 1;

/* ---------- clima de cada etapa ---------- */
const CLIMAS = ["Convite", "Acolhimento", "Espelho", "Desafio", "Compromisso"];
function numeral(n) {
  return el("span", { class: "an-numeral", "aria-hidden": "true", text: `0${n}` });
}
function clima(n) {
  return el("span", { class: "an-clima", text: CLIMAS[n] });
}

/* ---------- etapas ---------- */
function navegacao({ podeVoltar = true, textoAvancar = "Continuar", onAvancar, extra = null }) {
  const erro = el("p", { class: "an-erro", role: "alert" });
  const avancar = el("button", { type: "button", class: "an-btn", text: textoAvancar });
  const sincronizar = () => {
    avancar.disabled = etapa >= 1 && !etapaCompleta(etapa);
    atualizarProgresso();
  };
  avancar.addEventListener("click", () => {
    if (etapa >= 1 && !etapaCompleta(etapa)) {
      erro.textContent = "Responda os itens desta etapa para continuar.";
      tocar("erro");
      return;
    }
    erro.textContent = "";
    onAvancar(avancar, erro);
  });
  const nav = el(
    "div",
    { class: "an-nav" },
    podeVoltar ? el("button", { type: "button", class: "an-link", text: "Voltar", onClick: () => (tocar("voltar"), ir(etapa - 1, true)) }) : el("span"),
    extra,
    avancar
  );
  return { nav, erro, sincronizar };
}

function abertura() {
  const nome = getDisplayName(usuario, getState().profile).split(/\s+/)[0];
  return el(
    "section",
    { class: "an-etapa", "aria-labelledby": "an-t0" },
    el(
      "div",
      { class: "an-cabeca" },
      clima(0),
      el("p", { class: "dossie-kicker", text: cicloNovo ? `Ciclo ${cicloNovo} · Reavaliação${nome ? ` de ${nome}` : ""}` : `Ciclo 1 · Anamnese${nome ? ` de ${nome}` : ""}` }),
      el("h1", { id: "an-t0", text: cicloNovo ? "Hora de medir o caminho do seu ciclo." : "Vamos montar o seu dossiê de estudo." }),
      el("p", { class: "dossie-lead" }, "Não medimos fé nem inteligência, e ninguém aqui é ranqueado contra ninguém — ", el("em", { text: "a única régua é a sua própria evolução." }))
    ),
    cicloNovo
      ? el(
          "div",
          { class: "pf-card" },
          el("p", { class: "pf-rotulo", text: "Como funciona" }),
          el("p", { text: "As mesmas 4 etapas curtas da entrada. Responda pensando em hoje, não no que respondeu antes." }),
          el("p", { text: `Sua entrada do Ciclo 1 fica guardada como está. As respostas de agora viram o retrato do Ciclo ${cicloNovo}, lado a lado com ela no seu perfil.` })
        )
      : el(
          "div",
          { class: "pf-card" },
          el("p", { class: "pf-rotulo", text: "Como funciona" }),
          el("p", { text: "São 4 etapas curtas, uns 3 minutos: seu ritmo, seus hábitos de raciocínio, um desafio prático de calibração e o seu compromisso para os próximos 90 dias." }),
          el("p", { text: "O que for pessoal (religião, trajetória, a convicção que você quiser examinar) é opcional, privado e só fica salvo se você autorizar." })
        ),
    el(
      "div",
      { class: "an-nav" },
      el("button", { type: "button", class: "an-link", text: "Fazer depois", onClick: cicloNovo ? () => location.replace("meu-perfil.html#conta") : adiar }),
      el("button", { type: "button", class: "an-btn", text: "Começar", onClick: () => ir(1) })
    )
  );
}

function etapa1() {
  const { nav, erro, sincronizar } = navegacao({ podeVoltar: true, onAvancar: () => (mostrarFeedback(FEEDBACK[0]), ir(2)) });

  // Bloco opcional e trancado (LGPD).
  const trancado = el("div", { class: "an-trancado an-privado-itens", "aria-disabled": String(!r.consentimento) });
  const desenharSensiveis = () => {
    const off = !r.consentimento;
    trancado.setAttribute("aria-disabled", String(off));
    trancado.replaceChildren(
      pergunta("1. Hoje você se descreve como:", cartoes({ nome: "posicao", opcoes: POSICOES, valor: r.posicao, classe: "duas", desabilitado: off, onMudar: (v) => (r.posicao = v) })),
      pergunta("2. Essa posição é a mesma da sua infância?", cartoes({ nome: "infancia", opcoes: INFANCIA, valor: r.infancia, classe: "duas", desabilitado: off, onMudar: (v) => (r.infancia = v) })),
      pergunta(
        "3. O que mais influenciou sua posição atual?",
        cartoes({ nome: "influencias", opcoes: INFLUENCIAS, valor: r.influencias, multi: true, classe: "duas", desabilitado: off, onMudar: (v) => (r.influencias = v) }),
        "Pode marcar mais de uma."
      )
    );
  };
  const consent = el("input", { type: "checkbox", name: "consentimento" });
  consent.checked = r.consentimento;
  consent.addEventListener("change", () => {
    tocar("trava");
    r.consentimento = consent.checked;
    if (!r.consentimento) limparSensiveis();
    desenharSensiveis();
  });
  desenharSensiveis();

  const detalhes = el(
    "details",
    { class: "an-privado" },
    el("summary", {}, cadeado(), el("span", { text: "Trajetória pessoal (100% opcional e privado)" })),
    el(
      "div",
      { class: "an-privado-corpo" },
      el("label", { class: "an-consent" }, consent, el("span", { text: "Autorizo salvar minhas respostas abaixo apenas para personalizar meu percurso privado (LGPD). Posso apagar com 1 clique quando quiser." })),
      trancado
    )
  );
  if (r.consentimento) detalhes.open = true;

  const pular = el("button", {
    type: "button",
    class: "an-btn-2",
    text: "Pular bloco opcional e continuar",
    onClick: () => {
      r.consentimento = false;
      limparSensiveis();
      nav.querySelector(".an-btn").click();
    },
  });

  const sec = el(
    "section",
    { class: "an-etapa", "aria-labelledby": "an-t1" },
    el("div", { class: "an-cabeca" }, numeral(1), clima(1), el("p", { class: "dossie-kicker", text: "Etapa 1 · Bloco A" }), el("h2", { id: "an-t1", text: "Seu Ritmo e Contexto" })),
    pergunta("Quanto tempo real por semana você consegue dedicar sem se frustrar?", cartoes({ nome: "tempo", opcoes: TEMPOS, valor: r.tempo, classe: "duas", onMudar: (v) => ((r.tempo = v), sincronizar()) })),
    pergunta("O que você mais busca aqui dentro?", cartoes({ nome: "objetivo", opcoes: OBJETIVOS, valor: r.objetivo, onMudar: (v) => ((r.objetivo = v), sincronizar()) })),
    cicloNovo ? null : detalhes,
    cicloNovo ? null : pular,
    erro,
    nav
  );
  sincronizar();
  return sec;
}

function limparSensiveis() {
  r.posicao = "";
  r.infancia = "";
  r.influencias = [];
  r.conviccao = "";
}

function etapa2() {
  const { nav, erro, sincronizar } = navegacao({ onAvancar: () => (mostrarFeedback(FEEDBACK[1]), ir(3)) });
  const itens = BLOCO_B.map((it) =>
    el(
      "div",
      { class: "an-escala" },
      el("p", { class: "an-escala-frase" }, el("b", { text: `${it.n}.` }), it.t),
      pilulas({ nome: it.k, escala: ESCALA_B, valor: r.b[it.k], rotulo: `Item ${it.n}: de 1 (discordo totalmente) a 6 (concordo totalmente)`, onMudar: (n) => ((r.b[it.k] = n), sincronizar()) }),
      el("div", { class: "an-polos", "aria-hidden": "true" }, el("span", { text: "Discordo totalmente" }), el("span", { text: "Concordo totalmente" }))
    )
  );
  const sec = el(
    "section",
    { class: "an-etapa", "aria-labelledby": "an-t2" },
    el(
      "div",
      { class: "an-cabeca" },
      numeral(2), clima(2), el("p", { class: "dossie-kicker", text: "Etapa 2 · Bloco B" }),
      el("h2", { id: "an-t2", text: "Seus Hábitos de Raciocínio" }),
      el("p", { class: "dossie-lead", text: "De 1 (discordo totalmente) a 6 (concordo totalmente). Não existe meio-termo de propósito: escolha o lado para onde você pende." })
    ),
    ...itens,
    erro,
    nav
  );
  sincronizar();
  return sec;
}

function etapa3() {
  const { nav, erro, sincronizar } = navegacao({ onAvancar: () => (mostrarFeedback(FEEDBACK[2]), ir(4)) });

  const frases = FRASES_13.map((f) => {
    const seg = el("div", { class: "an-seg", role: "radiogroup", "aria-label": `Frase ${f.rotulo}` });
    for (const a of ALCANCES) {
      const input = el("input", { type: "radio", name: `alc-${f.k}`, value: a.v });
      input.checked = r.alcance[f.k] === a.v;
      input.addEventListener("change", () => (tocar("toque"), (r.alcance[f.k] = a.v), sincronizar()));
      seg.append(el("label", {}, input, el("span", { text: a.t })));
    }
    return el("div", { class: "an-escala" }, el("p", { class: "an-escala-frase" }, el("b", { text: `${f.rotulo})` }), f.t), seg);
  });
  const just = el("input", { type: "text", maxlength: "200", autocomplete: "off", value: r.alcanceJust });
  just.addEventListener("input", () => (r.alcanceJust = just.value));

  const criterios = CCMET.map((c) =>
    el(
      "div",
      { class: "an-escala" },
      el("p", { class: "an-escala-frase" }, el("b", { text: c.t }), el("span", { class: "an-dica", text: ` · ${c.avalia}` })),
      pilulas({ nome: `cc-${c.k}`, escala: ESCALA_CCMET, valor: r.ccmet[c.k], rotulo: `${c.t}: de 1 (fraco) a 5 (forte)`, onMudar: (n) => ((r.ccmet[c.k] = n), sincronizar()) }),
      el("div", { class: "an-polos", "aria-hidden": "true" }, el("span", { text: "1 · fraco" }), el("span", { text: "5 · forte" }))
    )
  );

  const out = el("output", { text: `${r.confianca}%` });
  const range = el("input", { type: "range", min: "50", max: "100", step: "5", value: String(r.confianca), "aria-label": "Confiança de 50% a 100%" });
  range.addEventListener("input", () => {
    if (Number(range.value) !== r.confianca) tocar("toque");
    r.confianca = Number(range.value);
    out.textContent = `${r.confianca}%`;
  });

  const sec = el(
    "section",
    { class: "an-etapa", "aria-labelledby": "an-t3" },
    el(
      "div",
      { class: "an-cabeca" },
      numeral(3), clima(3), el("p", { class: "dossie-kicker", text: "Etapa 3 · Bloco C" }),
      el("h2", { id: "an-t3", text: "Desafio Prático de Calibração" }),
      el("p", { class: "dossie-lead", text: "Aqui não é opinião: é prática. Leia com calma." })
    ),
    el("p", { class: "an-rotulo", text: "13. Leia o cenário e diga o alcance de cada frase." }),
    el("blockquote", { class: "an-cenario", text: CENARIO_13 }),
    ...frases,
    el("label", { class: "an-campo" }, el("span", { text: "Em uma frase, onde a opção C passa do ponto? (opcional)" }), just),
    el("p", { class: "an-rotulo", text: "14. Calibre este argumento na Régua CC-MET, critério por critério (sem somar):" }),
    el("blockquote", { class: "an-cenario", text: ARGUMENTO_14 }),
    ...criterios,
    el(
      "div",
      { class: "an-confianca" },
      el("p", { class: "an-rotulo", text: "15. De 50% (chute) a 100% (certeza absoluta), qual sua confiança de que suas calibrações nos itens 13 e 14 acertaram o alvo?" }),
      out,
      range,
      el("div", { class: "an-polos", "aria-hidden": "true" }, el("span", { text: "50% · chute" }), el("span", { text: "100% · certeza" }))
    ),
    erro,
    nav
  );
  sincronizar();
  return sec;
}

function etapa4() {
  const { nav, erro, sincronizar } = navegacao({ textoAvancar: "Gerar meu perfil", onAvancar: gerar });

  const area = el("textarea", { rows: "3", maxlength: "600", name: "conviccao", placeholder: "Ex.: \"Toda crença herdada da família merece ser revista.\"" });
  area.value = r.conviccao;
  area.disabled = !r.consentimento;
  area.addEventListener("input", () => (r.conviccao = area.value));

  const consent = el("input", { type: "checkbox", name: "consentimento-cofre" });
  consent.checked = r.consentimento;
  consent.addEventListener("change", () => {
    tocar("trava");
    r.consentimento = consent.checked;
    if (!r.consentimento) {
      limparSensiveis();
      area.value = "";
    }
    area.disabled = !r.consentimento;
  });

  const sec = el(
    "section",
    { class: "an-etapa", "aria-labelledby": "an-t4" },
    el(
      "div",
      { class: "an-cabeca" },
      numeral(4), clima(4), el("p", { class: "dossie-kicker", text: "Etapa 4 · Bloco D" }),
      el("h2", { id: "an-t4", text: "Seu Compromisso de 90 Dias" })
    ),
    pergunta(
      cicloNovo ? "16a. Qual habilidade você quer afiar neste novo ciclo de 90 dias?" : "16a. Qual habilidade você quer afiar neste primeiro ciclo de 90 dias?",
      cartoes({ nome: "habilidade", opcoes: HABILIDADES, valor: r.habilidade, onMudar: (v) => ((r.habilidade = v), sincronizar()) })
    ),
    cicloNovo ? desfechoCofre() : el(
      "div",
      { class: "an-privado" },
      el(
        "div",
        { class: "an-privado-corpo an-cofre-corpo" },
        el("div", { class: "an-cofre-titulo" }, cadeado(), el("strong", { text: "16b. Cofre da Convicção (privado e opcional)" })),
        el("label", { class: "an-consent an-consent-justo" }, consent, el("span", { text: "Autorizo salvar minhas respostas abaixo apenas para personalizar meu percurso privado (LGPD). Posso apagar com 1 clique quando quiser." })),
        el(
          "label",
          { class: "an-campo" },
          el("span", { text: "Escolha 1 convicção sua que você aceita colocar na mesa nos próximos 90 dias (só você enxerga isso):" }),
          area
        ),
        el("p", { class: "an-dica", text: "Ela fica trancada no seu Cofre, aparece borrada por padrão e pode ser apagada quando você quiser. Pode deixar em branco." })
      )
    ),
    erro,
    nav
  );
  sincronizar();
  return sec;
}

// Reavaliação: desfecho da convicção do Cofre (opcional). As três saídas têm o mesmo peso visual.
// Só grava a escolha (nunca o texto da convicção) no retrato do ciclo novo.
function desfechoCofre() {
  if (!temConviccao) return null;
  return pergunta(
    "16b. Depois destes 90 dias, a convicção que você trancou no Cofre:",
    cartoes({ nome: "desfecho", opcoes: DESFECHOS, valor: r.desfecho, classe: "tres", onMudar: (v) => (r.desfecho = v) }),
    "Opcional. As três saídas valem o mesmo. Fica só no seu histórico."
  );
}

const RENDER = [abertura, etapa1, etapa2, etapa3, etapa4];

// Transição direcional: a etapa atual sai para o lado do movimento antes de a próxima entrar.
let trocaEtapa = 0;
function ir(n, voltando = false) {
  const atual = corpo?.firstElementChild;
  if (!atual || calmo()) return irJa(n, voltando);
  const vez = ++trocaEtapa;
  atual.classList.add(voltando ? "sai-volta" : "sai");
  atual.inert = true;
  setTimeout(() => vez === trocaEtapa && irJa(n, voltando), 170);
}
function irJa(n, voltando = false) {
  if (!voltando && n > etapa) tocar("avancar");
  etapa = Math.max(0, Math.min(ETAPAS, n));
  if (etapa >= 1) iniciarFundo(etapa);
  etapaFundo(etapa);
  const sec = RENDER[etapa]();
  if (voltando) sec.classList.add("volta");
  [...sec.children].forEach((c, i) => c.style.setProperty("--n", String(Math.min(i, 12))));
  document.body.dataset.fase = String(etapa);
  corpo.replaceChildren(sec);
  atualizarProgresso();
  scrollTo({ top: 0, behavior: calmo() ? "auto" : "smooth" });
  const titulo = sec.querySelector("h1, h2");
  if (titulo) {
    titulo.setAttribute("tabindex", "-1");
    titulo.focus({ preventScroll: true });
  }
}

function adiar() {
  pararFundo(0.3);
  try {
    sessionStorage.setItem(CHAVE_ADIADA, "1");
  } catch (_) {}
  location.href = "conteudos.html#analises";
}

/* ---------- Labor Illusion + gravação ---------- */
function montagem() {
  const frases = ["Organizando seu ritmo de estudo…", "Calibrando sua régua CC-MET…", `Montando seu dossiê exclusivo do Ciclo ${cicloNovo || 1}…`].map((t) => el("p", { text: t }));
  const tela = el(
    "div",
    { class: "an-montagem", role: "status", "aria-live": "polite" },
    el("div", { class: "an-montagem-caixa" }, el("div", { class: "an-selo-anim", "aria-hidden": "true" }), el("div", { class: "an-frases" }, ...frases), el("div", { class: "an-montagem-trilha", "aria-hidden": "true" }, el("i")))
  );
  document.body.dataset.fase = "4";
  document.body.append(tela);
  frases[0].classList.add("on");
  pararFundo(1.6);
  tocar("frase1");
  const passo = 600;
  setTimeout(() => (frases[0].classList.remove("on"), frases[1].classList.add("on"), tocar("frase2")), passo);
  setTimeout(() => (frases[1].classList.remove("on"), frases[2].classList.add("on"), tocar("frase3")), passo * 2);
  return { tela, minimo: new Promise((ok) => setTimeout(ok, 1800)) };
}

async function salvar() {
  if (cicloNovo) return salvarCicloNovo();
  const client = getClient();
  const uidAtual = usuario.id;
  const turma = await buscarTurma(usuario, getState().profile);
  const nome = getDisplayName(usuario, getState().profile).slice(0, 120);
  const avatar = avatarDe(usuario) || null;

  const base = {
    user_id: uidAtual,
    nome,
    avatar_url: avatar,
    turma: turma || null,
    tempo_semanal: r.tempo,
    objetivo_comunidade: r.objetivo,
    habilidade_foco: r.habilidade,
  };
  let res = await client.from("perfis_membros").upsert(base, { onConflict: "user_id" });
  if (res.error) throw res.error;

  // Dados sensíveis: só com consentimento. Sem consentimento, nada fica guardado.
  const temSensivel = r.posicao || r.infancia || r.influencias.length || r.conviccao.trim();
  if (r.consentimento && temSensivel) {
    res = await client.from("anamnese_dados_sensiveis").upsert(
      {
        user_id: uidAtual,
        consentimento_lgpd: true,
        consentimento_em: new Date().toISOString(),
        posicao_atual: r.posicao || null,
        mudou_infancia: r.infancia || null,
        influencias: r.influencias,
        conviccao_em_exame: r.conviccao.trim().slice(0, 600) || null,
      },
      { onConflict: "user_id" }
    );
    if (res.error) throw res.error;
  } else if (!r.consentimento) {
    await client.from("anamnese_dados_sensiveis").delete().eq("user_id", uidAtual);
  }

  const blocoB = Object.fromEntries(BLOCO_B.map((i) => [i.k, Number(r.b[i.k])]));
  const blocoC = {
    alcance: { ...r.alcance },
    alcance_justificativa: r.alcanceJust.trim().slice(0, 200),
    ccmet: Object.fromEntries(CCMET.map((c) => [c.k, Number(r.ccmet[c.k])])),
    confianca_pct: Number(r.confianca),
  };
  res = await client.from("anamnese_ciclos").upsert({ user_id: uidAtual, ciclo_num: 1, bloco_b: blocoB, bloco_c: blocoC }, { onConflict: "user_id,ciclo_num" });
  if (res.error) throw res.error;

  const concluida = perfilBase?.anamnese_concluida_em && perfilBase?.anamnese_ciclo_atual >= 1 ? perfilBase.anamnese_concluida_em : new Date().toISOString();
  res = await client.from("perfis_membros").update({ anamnese_ciclo_atual: 1, anamnese_concluida_em: concluida }).eq("user_id", uidAtual);
  if (res.error) throw res.error;

  // Lente do Ciclo: só Bloco B, Bloco C e Bloco D (habilidade-foco). Nunca dados sensíveis.
  // Gravada à parte: se falhar, a anamnese continua valendo e o perfil grava depois.
  try {
    const { lente } = calcularLenteDoCiclo({ habilidade_foco: r.habilidade }, { bloco_b: blocoB, bloco_c: blocoC }, []);
    await Promise.all([
      client.from("anamnese_ciclos").update({ lente_slug: lente.slug }).eq("user_id", uidAtual).eq("ciclo_num", 1),
      client.from("perfis_membros").update({ lente_atual: lente.slug }).eq("user_id", uidAtual),
    ]);
  } catch (_) {}

  guardarLocal({ ciclo: 1, turma: turma || "" });
}

// Reavaliação de 90 dias: grava o Ciclo N sem tocar na linha de base (anamnese_ciclos ciclo 1) nem no Cofre.
async function salvarCicloNovo() {
  const client = getClient();
  const uidAtual = usuario.id;
  const n = cicloNovo;
  const blocoB = Object.fromEntries(BLOCO_B.map((i) => [i.k, Number(r.b[i.k])]));
  const blocoC = {
    alcance: { ...r.alcance },
    alcance_justificativa: r.alcanceJust.trim().slice(0, 200),
    ccmet: Object.fromEntries(CCMET.map((c) => [c.k, Number(r.ccmet[c.k])])),
    confianca_pct: Number(r.confianca),
  };
  const { lente } = calcularLenteDoCiclo({ habilidade_foco: r.habilidade }, { bloco_b: blocoB, bloco_c: blocoC }, []);

  // 1) Retrato da entrada (cópia do Ciclo 1 + o ritmo e a habilidade de antes), só se ainda não existir.
  const c1 = await client.from("anamnese_ciclos").select("bloco_b,bloco_c,lente_slug").eq("user_id", uidAtual).eq("ciclo_num", 1).maybeSingle();
  if (c1.data) {
    await client.from("ciclos_historico").upsert(
      {
        user_id: uidAtual,
        numero_ciclo: 1,
        lente_slug: c1.data.lente_slug || null,
        regua_snapshot: {
          origem: "linha_de_base",
          bloco_b: c1.data.bloco_b,
          bloco_c: c1.data.bloco_c,
          habilidade_foco: perfilBase?.habilidade_foco || null,
          tempo_semanal: perfilBase?.tempo_semanal || null,
          objetivo_comunidade: perfilBase?.objetivo_comunidade || null,
        },
      },
      { onConflict: "user_id,numero_ciclo", ignoreDuplicates: true }
    );
  }

  // 2) Retrato do ciclo novo (o banco confere os 90 dias e a sequência dos ciclos).
  let res = await client.from("ciclos_historico").insert({
    user_id: uidAtual,
    numero_ciclo: n,
    lente_slug: lente.slug,
    regua_snapshot: { bloco_b: blocoB, bloco_c: blocoC, habilidade_foco: r.habilidade, tempo_semanal: r.tempo, objetivo_comunidade: r.objetivo, desfecho_anterior: r.desfecho || null },
  });
  if (res.error && res.error.code !== "23505") throw res.error;

  // 3) Respostas completas do ciclo novo numa linha NOVA de anamnese_ciclos (a do Ciclo 1 fica como está).
  res = await client.from("anamnese_ciclos").upsert({ user_id: uidAtual, ciclo_num: n, bloco_b: blocoB, bloco_c: blocoC, lente_slug: lente.slug }, { onConflict: "user_id,ciclo_num" });
  if (res.error) throw res.error;

  // 4) Perfil aponta para o ciclo novo. anamnese_concluida_em (data da entrada) não muda.
  res = await client
    .from("perfis_membros")
    .update({ tempo_semanal: r.tempo, objetivo_comunidade: r.objetivo, habilidade_foco: r.habilidade, anamnese_ciclo_atual: n, lente_atual: lente.slug })
    .eq("user_id", uidAtual);
  if (res.error) throw res.error;

  await registrarEvento("ciclo_reavaliado", `ciclo-${n}`);
  guardarLocal({ ciclo: n, turma: perfilBase?.turma || "" });
}

async function gerar(botao, erro) {
  botao.disabled = true;
  const { tela, minimo } = montagem();
  try {
    await Promise.all([salvar(), minimo]);
    try {
      sessionStorage.setItem("cc-membros-perfil-novo", "1");
    } catch (_) {}
    // Dossiê pronto: o acorde toca aqui (a próxima página ainda não teve toque para liberar áudio).
    tocar("revelar");
    // Crossfade: a montagem escurece no mesmo fundo da revelação da Lente, que abre no Meu Perfil.
    tela.classList.add("an-montagem-fim");
    setTimeout(() => location.replace("meu-perfil.html"), calmo() ? 120 : 520);
  } catch (err) {
    tocar("erro");
    iniciarFundo(etapa);
    tela.remove();
    botao.disabled = false;
    const m = String(err?.message || "").toLowerCase();
    erro.textContent =
      err?.code === "42P01" || err?.code === "PGRST205" || m.includes("could not find the table")
        ? "O dossiê ainda não está ativo no servidor. Suas respostas continuam aqui; tente de novo em instantes."
        : `${traduzirErro(err)} Suas respostas continuam aqui; tente de novo.`;
  }
}

/* ---------- início ---------- */
function estado(texto, tipo = "") {
  const p = el("p", { class: "dossie-msg", text: texto });
  if (tipo) p.dataset.tipo = tipo;
  raiz.replaceChildren(p);
}

(async () => {
  await initAuth();
  const st = getState();
  if (!st.configured) return estado(st.configError || "Área de Membros indisponível no momento.", "erro");
  if (!st.user) {
    location.replace("conteudos.html#entrar");
    return;
  }
  usuario = st.user;
  const params = new URLSearchParams(location.search);
  // Regravar o Ciclo 1 (linha de base) é só modo de teste do admin.
  const refazer = params.has("refazer") && st.role === "admin";
  try {
    const { data } = await getClient().from("perfis_membros").select("*").eq("user_id", usuario.id).maybeSingle();
    perfilBase = data || null;
  } catch (_) {}
  if (params.get("ciclo") === "novo" && perfilBase?.anamnese_ciclo_atual >= 1 && !refazer) {
    if (!(await prepararCicloNovo(st))) {
      location.replace("meu-perfil.html#conta");
      return;
    }
  } else if (perfilBase?.anamnese_ciclo_atual >= 1 && !refazer) {
    location.replace("meu-perfil.html");
    return;
  }
  if (perfilBase) {
    r.tempo = perfilBase.tempo_semanal || "";
    r.objetivo = perfilBase.objetivo_comunidade || "";
    r.habilidade = perfilBase.habilidade_foco || "";
  }
  casca = montarCasca();
  ir(0);
})();

// Reavaliação liberada? Fim dos 90 dias do ciclo em curso (admin pode testar antes) e camada de banco da PR C ativa.
async function prepararCicloNovo(st) {
  const client = getClient();
  const atual = Number(perfilBase.anamnese_ciclo_atual) || 1;
  let inicio = perfilBase.anamnese_concluida_em;
  if (atual > 1) {
    const { data } = await client.from("anamnese_ciclos").select("created_at").eq("user_id", usuario.id).eq("ciclo_num", atual).maybeSingle();
    inicio = data?.created_at || inicio;
  }
  const dias = Math.floor((Date.now() - new Date(inicio || Date.now()).getTime()) / 86400000);
  if (dias < 89 && st.role !== "admin") return false;
  const sonda = await client.from("ciclos_historico").select("id").eq("user_id", usuario.id).limit(1);
  if (sonda.error) return false;
  const sens = await client.from("anamnese_dados_sensiveis").select("conviccao_em_exame").eq("user_id", usuario.id).maybeSingle();
  temConviccao = Boolean(sens.data?.conviccao_em_exame?.trim());
  cicloNovo = atual + 1;
  return true;
}
