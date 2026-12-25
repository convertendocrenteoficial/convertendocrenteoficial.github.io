// Anamnese Interativa · Ciclo 1 (4 etapas, 16 itens). Especificação: docs/spec-anamnese-perfil.md
// Uma pergunta por tela, na mesma ordem de sempre; visual em css/anamnese.css, sons em js/anamnese-sons.js.
// Grava em perfis_membros, anamnese_ciclos e (só com consentimento LGPD) anamnese_dados_sensiveis.
// "?ciclo=novo" (PR C): reavaliação no fim dos 90 dias. Grava um ciclo NOVO (anamnese_ciclos N +
// ciclos_historico N) e nunca regrava a linha de base do Ciclo 1 nem os dados sensíveis.
// "?refazer=1" regrava o Ciclo 1 e é só para admin (modo de teste).
// Todo texto vindo do usuário é renderizado com textContent. Proteção real: RLS no Supabase.

import { initAuth, getClient, getState, getDisplayName, traduzirErro } from "./auth.js";
import {
  CICLO_DIAS, diaDoCiclo,
  TEMPOS, OBJETIVOS, POSICOES, INFANCIA, INFLUENCIAS, BLOCO_B, ESCALA_B, CENARIO_13, ALCANCES, FRASES_13,
  ARGUMENTO_14, CCMET, ESCALA_CCMET, HABILIDADES, CHAVE_ADIADA, avatarDe, buscarTurma, calmo, guardarLocal,
  alternarObjetivo, calcularLenteDoCiclo, habilidadeDe, objetivoDe, objetivosDoPerfil, textoRico,
} from "./perfil-dados.js";
import { tocar, somLigado, ligarSom } from "./sons.js";
import {
  iniciarTrilha, pararTrilha, etapaTrilha,
  somInicioRitual, somOpcao, somEscala, somAvancar, somVoltar, somEtapaConcluida, somPassagemDeBloco, somTravaPrivada, somRevelacaoDossie,
} from "./anamnese-sons.js";
import { registrarEvento } from "./telemetria.js";

const raiz = document.querySelector("[data-anamnese]");
const ETAPAS = ["Convite", "Ritmo", "Hábitos", "Calibração", "Compromisso"]; // 0 = abertura
const FEEDBACK = [
  "Ritmo registrado — vamos ajustar suas recomendações a isso.",
  "Hábitos anotados — eles viram o seu ponto de partida, não uma nota.",
  "Calibração registrada — o espelho vai cruzar isso com o que você marcou antes.",
];

// Respostas em memória até "Gerar meu perfil".
const r = {
  tempo: "", objetivo: "", objetivo2: "", // principal e complementar (opcional)
  consentimento: false, posicao: "", infancia: "", influencias: [],
  b: {}, alcance: {}, alcanceJust: "", ccmet: {}, confianca: 75,
  habilidade: "", conviccao: "", desfecho: "",
};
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
const TEXTO_CONSENTIMENTO = "Autorizo salvar minhas respostas abaixo apenas para personalizar meu percurso privado (LGPD). Posso apagar com 1 clique quando quiser.";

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

// Bússola/lente da tela inicial.
function emblema() {
  const s = el("div", { class: "an-emblema", "aria-hidden": "true" });
  s.innerHTML = `<svg viewBox="0 0 96 96" focusable="false">
    <defs>
      <linearGradient id="an-aro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FEF3C7"/><stop offset=".35" stop-color="#FBBF24"/><stop offset=".7" stop-color="#B45309"/><stop offset="1" stop-color="#FCD34D"/></linearGradient>
      <radialGradient id="an-vidro" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="#3B4C7A"/><stop offset=".5" stop-color="#17223E"/><stop offset="1" stop-color="#0A1122"/></radialGradient>
      <linearGradient id="an-norte" x1="0" y1="0" x2="1" y2="0"><stop offset=".5" stop-color="#FDE68A"/><stop offset=".5" stop-color="#F59E0B"/></linearGradient>
      <linearGradient id="an-sul" x1="0" y1="0" x2="1" y2="0"><stop offset=".5" stop-color="#A5B4FC"/><stop offset=".5" stop-color="#6366F1"/></linearGradient>
    </defs>
    <circle cx="48" cy="48" r="43" fill="url(#an-aro)"/>
    <circle cx="48" cy="48" r="36" fill="url(#an-vidro)" stroke="#78350F" stroke-width="1.5"/>
    <g stroke="#FCD34D" stroke-width="2" stroke-linecap="round" opacity=".8"><path d="M48 17v5M48 74v5M17 48h5M74 48h5"/></g>
    <g class="an-agulha"><path d="M48 23l7 25H41z" fill="url(#an-norte)"/><path d="M48 73l7-25H41z" fill="url(#an-sul)"/></g>
    <circle cx="48" cy="48" r="4.5" fill="#FEF3C7" stroke="#B45309" stroke-width="1.5"/>
    <path d="M22 37a29 29 0 0 1 24-17" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".3"/>
  </svg>`;
  return s;
}

/* ---------- peças: chips das etapas, balão-guia, palco ---------- */
function chip(n, texto = ETAPAS[n]) {
  return el("span", { class: "an-chip", "data-etapa": n, style: `--i:${n}` }, el("b", { text: `${n}.` }), ` ${texto}`);
}
function balao(texto, classe = "") {
  return el("p", { class: `an-balao ${classe}`.trim() }, el("span", { text: texto }));
}
const palco = (...filhos) => el("div", { class: "an-palco" }, ...filhos);

// Alternativas em blocos 3D (rádio ou múltipla escolha).
function cartoes({ nome, opcoes, valor, multi = false, classe = "", onMudar, desabilitado = false }) {
  const grupo = el("div", { class: `an-cards ${classe}`.trim() });
  opcoes.forEach((o, i) => {
    const input = el("input", { type: multi ? "checkbox" : "radio", name: nome, value: o.v });
    input.checked = multi ? (valor || []).includes(o.v) : valor === o.v;
    input.disabled = desabilitado;
    input.addEventListener("change", () => {
      somOpcao(i);
      if (multi) onMudar([...grupo.querySelectorAll("input:checked")].map((x) => x.value));
      else onMudar(o.v);
    });
    const titulo = o.t.split("/").flatMap((parte, k) => (k ? ["/", el("wbr"), parte] : [parte]));
    const texto = o.d ? el("span", { class: "an-card-txt" }, el("b", {}, ...titulo), el("small", { text: o.d })) : el("span", {}, ...titulo);
    grupo.append(el("label", { class: `an-card${multi ? " multi" : ""}` }, input, texto));
  });
  return grupo;
}

// Objetivo: até 2 escolhas. A regra dos toques está em alternarObjetivo (js/perfil-dados.js).
function cartoesObjetivo() {
  const aviso = el("p", { class: "so-leitor", role: "status" });
  const botoes = OBJETIVOS.map((o, i) => {
    const selo = el("span", { class: "an-card-selo" });
    const bt = el("button", { type: "button", class: "an-card an-card-bt", onClick: () => {
      somOpcao(i);
      [r.objetivo, r.objetivo2] = alternarObjetivo([r.objetivo, r.objetivo2], o.v);
      pintar();
      aviso.textContent = [["Principal", r.objetivo], ["Também quero", r.objetivo2]].map(([t, v]) => v && `${t}: ${objetivoDe(v).t}.`).filter(Boolean).join(" ") || "Nenhuma opção escolhida.";
      sincronizar();
    } }, el("span", { text: o.t }), selo);
    return { v: o.v, bt, selo };
  });
  const pintar = () => {
    for (const { v, bt, selo } of botoes) {
      const papel = v === r.objetivo ? "Principal" : v === r.objetivo2 ? "Também quero" : "";
      bt.setAttribute("aria-pressed", String(Boolean(papel)));
      bt.classList.toggle("segundo", v === r.objetivo2);
      selo.textContent = papel;
      selo.hidden = !papel;
    }
  };
  pintar();
  return el("div", { class: "an-cards" }, ...botoes.map((b) => b.bt), aviso);
}

function pergunta(texto, conteudo, dica = "") {
  return el("fieldset", { class: "an-pergunta" }, el("legend", { text: texto }), dica ? el("p", { class: "an-dica", text: dica }) : null, conteudo);
}

function pilulas({ nome, escala, valor, onMudar, rotulo }) {
  const g = el("div", { class: `an-pilulas${escala.length === 5 ? " cinco" : ""}`, role: "radiogroup", "aria-label": rotulo });
  escala.forEach((n, i) => {
    const input = el("input", { type: "radio", name: nome, value: String(n), "aria-label": `${n}` });
    input.checked = Number(valor) === n;
    input.addEventListener("change", () => (somOpcao(i), onMudar(n)));
    g.append(el("label", { class: "an-pilula" }, input, el("span", { text: String(n), "aria-hidden": "true" })));
  });
  return g;
}
const polos = (a, b) => el("div", { class: "an-polos", "aria-hidden": "true" }, el("span", { text: a }), el("span", { text: b }));

function campoConsentimento(nome, aoMudar) {
  const consent = el("input", { type: "checkbox", name: nome });
  consent.checked = r.consentimento;
  consent.addEventListener("change", () => {
    somTravaPrivada();
    r.consentimento = consent.checked;
    if (!r.consentimento) limparSensiveis();
    aoMudar();
  });
  return el("label", { class: "an-consent" }, consent, el("span", { text: TEXTO_CONSENTIMENTO }));
}

function limparSensiveis() {
  r.posicao = "";
  r.infancia = "";
  r.influencias = [];
  r.conviccao = "";
}

/* ---------- telas ---------- */
function abertura() {
  const nome = getDisplayName(usuario, getState().profile).split(/\s+/)[0];
  const deQuem = `${cicloNovo ? "Reavaliação" : "Anamnese"}${nome ? ` de ${nome}` : ""}`;
  const chips = el("div", { class: "an-chips" }, chip(1), chip(2), chip(3), chip(4, "Compromisso 90d"));
  return [
    balao("Dá para voltar e mudar qualquer resposta.", "an-balao-convite"),
    palco(
      el("div", { class: "an-convite" },
        emblema(),
        el("p", { class: "an-selo", text: `Convite · Ciclo ${cicloNovo || 1}` }),
        el("p", { class: "dossie-kicker", text: deQuem }),
        el("h1", { "data-foco": true, text: cicloNovo ? "Hora de medir o caminho do seu ciclo." : "Vamos montar o seu dossiê de estudo." }),
        el("p", { class: "dossie-lead" }, "Não medimos fé nem inteligência, e ninguém aqui é ranqueado contra ninguém — ", el("em", { text: "a única régua é a sua própria evolução." }))
      ),
      el("div", { class: "an-como" },
        el("p", { class: "an-como-rotulo", text: "Como funciona" }),
        chips,
        ...(cicloNovo
          ? [
              el("p", { text: "As mesmas 4 etapas curtas da entrada. Responda pensando em hoje, não no que respondeu antes." }),
              el("p", { text: `Sua entrada do Ciclo 1 fica guardada como está. As respostas de agora viram o retrato do Ciclo ${cicloNovo}, lado a lado com ela no seu perfil.` }),
            ]
          : [
              el("p", { text: "São 4 etapas curtas, uns 3 minutos: seu ritmo, seus hábitos de raciocínio, um desafio prático de calibração e o seu compromisso para os próximos 90 dias." }),
              el("div", { class: "an-sigilo" }, cadeado(), el("p", { text: "O que for pessoal (religião, trajetória, a convicção que você quiser examinar) é opcional, privado e só fica salvo se você autorizar." })),
            ])
      )
    ),
  ];
}

const telaTempo = () => [
  palco(pergunta("Quanto tempo real por semana você consegue dedicar sem se frustrar?", cartoes({ nome: "tempo", opcoes: TEMPOS, valor: r.tempo, classe: "duas", onMudar: (v) => ((r.tempo = v), sincronizar()) }))),
];
const telaObjetivo = () => [
  palco(pergunta("O que você busca aqui dentro?", cartoesObjetivo(), "Escolha até 2 — a primeira será seu ponto de partida.")),
];

// Bloco opcional e trancado (LGPD).
function telaTrajetoria() {
  const trancado = el("div", { class: "an-trancado" });
  const pular = el("button", {
    type: "button",
    class: "an-btn-2 an-pular",
    text: "Pular bloco opcional e continuar",
    onClick: () => {
      r.consentimento = false;
      limparSensiveis();
      avancar();
    },
  });
  const desenhar = () => {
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
  desenhar();
  const detalhes = el(
    "details",
    { class: "an-privado", open: r.consentimento },
    el("summary", { "data-foco": true }, cadeado(), el("span", { text: "Trajetória pessoal (100% opcional e privado)" })),
    el("div", { class: "an-privado-corpo" }, campoConsentimento("consentimento", desenhar), trancado)
  );
  return [palco(detalhes, pular)];
}

const telaHabito = (it) => () => [
  palco(
    el("p", { class: "an-frase", "data-foco": true }, el("b", { text: `${it.n}.` }), ` ${it.t}`),
    pilulas({ nome: it.k, escala: ESCALA_B, valor: r.b[it.k], rotulo: `Item ${it.n}: de 1 (discordo totalmente) a 6 (concordo totalmente)`, onMudar: (n) => ((r.b[it.k] = n), sincronizar()) }),
    polos("Discordo totalmente", "Concordo totalmente")
  ),
];

function telaAlcance() {
  const frases = FRASES_13.map((f) => {
    const seg = el("div", { class: "an-seg", role: "radiogroup", "aria-label": `Frase ${f.rotulo}` });
    ALCANCES.forEach((a, i) => {
      const input = el("input", { type: "radio", name: `alc-${f.k}`, value: a.v });
      input.checked = r.alcance[f.k] === a.v;
      input.addEventListener("change", () => (somOpcao(i), (r.alcance[f.k] = a.v), sincronizar()));
      seg.append(el("label", {}, input, el("span", { text: a.t })));
    });
    return el("div", { class: "an-escala" }, el("p", { class: "an-escala-frase" }, el("b", { text: `${f.rotulo})` }), ` ${f.t}`), seg);
  });
  const just = el("input", { type: "text", maxlength: "200", autocomplete: "off", value: r.alcanceJust });
  just.addEventListener("input", () => (r.alcanceJust = just.value));
  return [
    palco(
      el("p", { class: "an-rotulo", "data-foco": true, text: "13. Leia o cenário e diga o alcance de cada frase." }),
      el("blockquote", { class: "an-cenario", text: CENARIO_13 }),
      ...frases,
      el("label", { class: "an-campo an-escala" }, el("span", { text: "Em uma frase, onde a opção C passa do ponto? (opcional)" }), just)
    ),
  ];
}

const telaRegua = () => [
  palco(
    el("p", { class: "an-rotulo", "data-foco": true, text: "14. Calibre este argumento na Régua CC-MET, critério por critério (sem somar):" }),
    el("blockquote", { class: "an-cenario", text: ARGUMENTO_14 }),
    ...CCMET.map((c) =>
      el(
        "div",
        { class: "an-escala" },
        el("p", { class: "an-escala-frase" }, el("b", { text: c.t }), el("span", { class: "an-dica", text: ` · ${c.avalia}` })),
        pilulas({ nome: `cc-${c.k}`, escala: ESCALA_CCMET, valor: r.ccmet[c.k], rotulo: `${c.t}: de 1 (fraco) a 5 (forte)`, onMudar: (n) => ((r.ccmet[c.k] = n), sincronizar()) }),
        polos("1 · fraco", "5 · forte")
      )
    )
  ),
];

function telaConfianca() {
  const out = el("output", { class: "an-valor" });
  const range = el("input", { type: "range", min: "50", max: "100", step: "5", value: String(r.confianca), "aria-label": "Confiança de 50% a 100%" });
  const caixa = el("div", { class: "an-deslize" }, out, range);
  const pintar = () => {
    out.textContent = `${r.confianca}%`;
    range.setAttribute("aria-valuetext", `${r.confianca}%`);
    caixa.style.setProperty("--p", String((r.confianca - 50) / 50));
  };
  range.addEventListener("input", () => {
    if (Number(range.value) === r.confianca) return;
    r.confianca = Number(range.value);
    somEscala((r.confianca - 50) * 2);
    pintar();
  });
  pintar();
  return [
    palco(
      el("p", { class: "an-rotulo", "data-foco": true, text: "15. De 50% (chute) a 100% (certeza absoluta), qual sua confiança de que suas calibrações nos itens 13 e 14 acertaram o alvo?" }),
      caixa,
      polos("50% · chute", "100% · certeza")
    ),
  ];
}

const telaHabilidade = () => [
  palco(
    pergunta(
      cicloNovo ? "16a. Qual habilidade você quer afiar neste novo ciclo de 90 dias?" : "16a. Qual habilidade você quer afiar neste primeiro ciclo de 90 dias?",
      cartoes({ nome: "habilidade", opcoes: HABILIDADES, valor: r.habilidade, onMudar: (v) => ((r.habilidade = v), sincronizar()) })
    )
  ),
];

function telaCofre() {
  const area = el("textarea", { rows: "4", maxlength: "600", name: "conviccao", placeholder: "Ex.: \"Toda crença herdada da família merece ser revista.\"" });
  area.value = r.conviccao;
  area.disabled = !r.consentimento;
  area.addEventListener("input", () => (r.conviccao = area.value));
  area.addEventListener("change", () => area.value.trim() && somTravaPrivada());
  return [
    balao("Só você enxerga isso. Pode deixar em branco.", "an-balao-cofre"),
    palco(
      el("div", { class: "an-cofre-topo" }, cadeado(), el("span", { class: "an-selo an-selo-cofre", text: "Privado · Cofre" })),
      el("p", { class: "an-rotulo", "data-foco": true, text: "16b. Cofre da Convicção (privado e opcional)" }),
      campoConsentimento("consentimento-cofre", () => {
        area.value = r.conviccao;
        area.disabled = !r.consentimento;
      }),
      el("label", { class: "an-campo" }, el("span", { text: "Escolha 1 convicção sua que você aceita colocar na mesa nos próximos 90 dias (só você enxerga isso):" }), area),
      el("p", { class: "an-dica", text: "Ela fica trancada no seu Cofre, aparece borrada por padrão e pode ser apagada quando você quiser. Pode deixar em branco." })
    ),
  ];
}

// Reavaliação: desfecho da convicção do Cofre (opcional). As três saídas têm o mesmo peso visual.
// Só grava a escolha (nunca o texto da convicção) no retrato do ciclo novo.
const telaDesfecho = () => [
  palco(
    pergunta(
      "16b. Depois destes 90 dias, a convicção que você trancou no Cofre:",
      cartoes({ nome: "desfecho", opcoes: DESFECHOS, valor: r.desfecho, classe: "tres", onMudar: (v) => (r.desfecho = v) }),
      "Opcional. As três saídas valem o mesmo. Fica só no seu histórico."
    )
  ),
];

// Título de cada etapa: aparece só na primeira tela dela.
const CABECAS = {
  1: { titulo: "Seu Ritmo e Contexto" },
  2: { titulo: "Seus Hábitos de Raciocínio", lead: "De 1 (discordo totalmente) a 6 (concordo totalmente). Não existe meio-termo de propósito: escolha o lado para onde você pende." },
  3: { titulo: "Desafio Prático de Calibração", balao: "Aqui não é opinião: é prática. Leia com calma." },
  4: { titulo: "Seu Compromisso de 90 Dias" },
};

// A ordem das perguntas. `ok` = item obrigatório respondido; sem `ok`, a tela é opcional.
let TELAS = [];
function montarTelas() {
  TELAS = [
    { e: 0, fazer: abertura },
    { e: 1, fazer: telaTempo, ok: () => r.tempo },
    { e: 1, fazer: telaObjetivo, ok: () => r.objetivo },
    !cicloNovo && { e: 1, fazer: telaTrajetoria },
    ...BLOCO_B.map((it) => ({ e: 2, fazer: telaHabito(it), ok: () => r.b[it.k] })),
    { e: 3, fazer: telaAlcance, ok: () => FRASES_13.every((f) => r.alcance[f.k]) },
    { e: 3, fazer: telaRegua, ok: () => CCMET.every((c) => r.ccmet[c.k]) },
    { e: 3, fazer: telaConfianca },
    { e: 4, fazer: telaHabilidade, ok: () => r.habilidade },
    cicloNovo ? temConviccao && { e: 4, fazer: telaDesfecho } : { e: 4, fazer: telaCofre },
  ].filter(Boolean);
}
let pos = 0;
const tela = () => TELAS[pos];
const liberada = () => !tela().ok || Boolean(tela().ok());

/* ---------- casca: cabeçalho fixo com stepper e som ---------- */
let corpo, eyebrow, rotuloEtapa, barra, segmentos, botaoAvancar;

function botaoSom() {
  const b = el("button", { type: "button", class: "an-som" }, el("span", { class: "an-eq", "aria-hidden": "true" }, el("i"), el("i"), el("i")), el("span", { text: "Som" }));
  const pintar = () => {
    const on = somLigado();
    b.setAttribute("aria-pressed", String(on));
    b.setAttribute("aria-label", on ? "Som ligado. Toque para desligar" : "Som desligado. Toque para ligar");
  };
  b.addEventListener("click", () => (ligarSom(!somLigado()), pintar()));
  pintar();
  return b;
}

function montarCasca() {
  document.body.classList.add("anamnese-viva");
  document.body.prepend(el("div", { class: "an-orbes", "aria-hidden": "true" }, el("i"), el("i"), el("i")));
  eyebrow = el("span", { class: "an-topo-eyebrow", text: "Seu dossiê de estudo" });
  rotuloEtapa = el("strong", {});
  segmentos = [1, 2, 3, 4].map((n) =>
    el(
      "li",
      { style: `--i:${n}` },
      el("span", { class: "an-seg-trilha" }, el("i")),
      el("span", { class: "an-seg-nome" }, `${n}. ${ETAPAS[n]}`),
      el("span", { class: "an-seg-check" }),
      el("span", { class: "an-faiscas" }, ...Array.from({ length: 6 }, () => el("i")))
    )
  );
  barra = el("div", { class: "an-stepper", role: "progressbar", "aria-label": "Progresso da anamnese", "aria-valuemin": "0", "aria-valuemax": "100" }, el("ol", { "aria-hidden": "true" }, ...segmentos));
  const topo = el(
    "div",
    { class: "an-topo" },
    el("div", { class: "an-topo-linha" }, el("div", { class: "an-topo-txt" }, eyebrow, rotuloEtapa), el("span", { class: "an-tempo", text: "~3 min" }), botaoSom()),
    barra
  );
  corpo = el("div", { class: "an-corpo" });
  // A faixa "Modo membro novo" (só admin) sai do rodapé e entra no fluxo, logo abaixo do cabeçalho.
  raiz.replaceChildren(topo, ...[document.querySelector(".modo-novo")].filter(Boolean), corpo);
}

function fracaoEtapa(n) {
  if (n !== tela().e) return n < tela().e ? 1 : 0;
  const daEtapa = TELAS.filter((t) => t.e === n);
  return (daEtapa.indexOf(tela()) + (tela().ok && liberada() ? 1 : 0)) / daEtapa.length;
}

// Liga o botão conforme a resposta e atualiza o stepper.
function sincronizar() {
  const { e } = tela();
  if (botaoAvancar) botaoAvancar.disabled = !liberada();
  rotuloEtapa.textContent = e ? `Etapa ${e} de 4 · ${ETAPAS[e]}` : ETAPAS[0];
  let total = 0;
  segmentos.forEach((s, i) => {
    const f = fracaoEtapa(i + 1);
    total += f / 4;
    s.style.setProperty("--f", f.toFixed(3));
    s.classList.toggle("atual", e === i + 1);
    s.classList.toggle("feita", e > i + 1);
  });
  barra.setAttribute("aria-valuenow", String(Math.round(total * 100)));
  barra.setAttribute("aria-valuetext", rotuloEtapa.textContent);
}

/* ---------- navegação ---------- */
let aviso = ""; // frase curta da etapa que acabou de fechar

function fecharEtapa(n) {
  somEtapaConcluida(n);
  aviso = FEEDBACK[n - 1] || "";
  const s = segmentos[n - 1];
  s.classList.remove("celebra");
  void s.offsetWidth; // reinicia a animação se a pessoa voltou e fechou a etapa de novo
  s.classList.add("celebra");
}

let trocando = false;
function avancar() {
  if (trocando || !liberada()) return;
  const { e } = tela();
  if (e === 0) somInicioRitual();
  else if (TELAS[pos + 1].e !== e) fecharEtapa(e);
  else somAvancar();
  ir(pos + 1);
}
function voltar() {
  if (trocando) return;
  somVoltar();
  aviso = "";
  ir(pos - 1, true);
}

// Transição direcional: a tela atual sai para o lado do movimento antes de a próxima entrar.
function ir(n, voltando = false) {
  const atual = corpo.firstElementChild;
  const novoBloco = !voltando && atual && TELAS[n].e !== tela().e;
  if (novoBloco) somPassagemDeBloco();
  if (!atual || calmo()) return desenhar(n, voltando);
  trocando = true;
  if (novoBloco) return passarDeBloco(n, atual);
  atual.classList.add(voltando ? "sai-volta" : "sai");
  atual.inert = true;
  setTimeout(() => ((trocando = false), desenhar(n, voltando)), 150);
}

// Entre blocos: a cortina sobe, o anel fecha em volta do número do bloco e ela se abre com a tela nova pronta.
function passarDeBloco(n, atual) {
  const { e } = TELAS[n];
  const cortina = el(
    "div",
    { class: "an-passagem", "aria-hidden": "true" },
    el("div", { class: "an-passagem-anel" }, el("i"), el("b", { text: String(e) }), el("span", { class: "an-faiscas" }, ...Array.from({ length: 6 }, () => el("i")))),
    el("strong", { text: ETAPAS[e] })
  );
  cortina.dataset.fase = String(e);
  atual.classList.add("sai");
  atual.inert = true;
  document.body.append(cortina);
  setTimeout(() => desenhar(n, false), 420);
  setTimeout(() => cortina.classList.add("abre"), 1050);
  setTimeout(() => ((trocando = false), cortina.remove()), 1450);
}

function desenhar(n, voltando) {
  pos = n;
  const { e, fazer } = tela();
  const ultima = pos === TELAS.length - 1;
  const primeiraDaEtapa = e > 0 && TELAS[pos - 1].e !== e;
  const cab = CABECAS[e];

  const erro = el("p", { class: "an-erro", role: "alert" });
  botaoAvancar = el("button", { type: "button", class: "an-btn", text: e === 0 ? "Começar" : ultima ? "Gerar meu perfil" : "Continuar" });
  botaoAvancar.addEventListener("click", () => (ultima ? gerar(botaoAvancar, erro) : avancar()));
  const sair = e === 0
    ? el("button", { type: "button", class: "an-link", text: "Fazer depois", onClick: adiar })
    : el("button", { type: "button", class: "an-link", text: "Voltar", onClick: voltar });

  const sec = el(
    "section",
    { class: `an-tela${voltando ? " volta" : ""}` },
    primeiraDaEtapa &&
      el(
        "div",
        { class: "an-cabeca" },
        aviso && el("p", { class: "an-aviso", role: "status", text: aviso }),
        chip(e),
        el("h2", { "data-foco": true, text: cab.titulo }),
        cab.lead && el("p", { class: "dossie-lead", text: cab.lead })
      ),
    primeiraDaEtapa && cab.balao && balao(cab.balao, "an-balao-foco"),
    ...fazer(),
    erro,
    el("div", { class: `an-nav${e === 0 ? " an-nav-convite" : ""}` }, sair, botaoAvancar)
  );
  aviso = "";
  document.body.dataset.fase = String(e);
  corpo.replaceChildren(sec);
  sincronizar();
  etapaTrilha(e);
  scrollTo({ top: 0, behavior: "instant" });
  const foco = sec.querySelector("[data-foco], legend");
  if (foco) {
    if (foco.tagName !== "SUMMARY") foco.setAttribute("tabindex", "-1");
    foco.focus({ preventScroll: true });
  }
}

// Sai depois do fade da trilha, para o som não cortar seco.
function adiar() {
  pararTrilha();
  if (!cicloNovo) {
    try {
      sessionStorage.setItem(CHAVE_ADIADA, "1");
    } catch (_) {}
  }
  setTimeout(() => (cicloNovo ? location.replace("meu-perfil.html#conta") : (location.href = "conteudos.html#analises")), somLigado() ? 400 : 0);
}

/* ---------- Cerimônia final + gravação ---------- */
const PASSO_CERIMONIA = 500;
function cerimonia() {
  const frases = ["Calibrando sua Lente…", "Cruzando seu Espelho…", "Destravando Selo de Verificado…"].map((t) => el("p", { text: t }));
  const selo = el("div", { class: "an-aro", "aria-hidden": "true" }, el("i"), el("span", { class: "an-aro-check" }), el("span", { class: "an-faiscas" }, ...Array.from({ length: 6 }, () => el("i"))));
  const fundo = el("div", { class: "an-cerimonia", role: "status", "aria-live": "polite" }, el("div", { class: "an-cerimonia-caixa" }, selo, el("div", { class: "an-frases" }, ...frases)));
  document.body.append(fundo);
  frases[0].classList.add("on");
  for (const i of [1, 2]) setTimeout(() => (frases[i - 1].classList.remove("on"), frases[i].classList.add("on")), PASSO_CERIMONIA * i);
  return { fundo, minimo: new Promise((ok) => setTimeout(ok, PASSO_CERIMONIA * 3)) };
}

// Dossiê pronto: por onde começar na comunidade. A revelação da Lente continua guardada para a próxima visita ao Meu Perfil.
function mostrarPartida(fundo) {
  const { partida, atalho } = objetivoDe(r.objetivo);
  const segundo = objetivoDe(r.objetivo2)?.segundo;
  // A tela escurece antes de a próxima página abrir.
  const seguir = (href) => (ev) => {
    ev.preventDefault();
    somAvancar();
    fundo.classList.add("fim");
    setTimeout(() => location.replace(href), 450);
  };
  const titulo = el("h2", { id: "an-partida-t", tabindex: "-1", text: "Seu ponto de partida na comunidade" });
  const bloco = el(
    "section",
    { class: "an-palco an-partida", "aria-labelledby": "an-partida-t" },
    titulo,
    el("p", {}, ...textoRico(partida)),
    el("a", { class: "an-btn", href: atalho.href, text: atalho.cta, onClick: seguir(atalho.href) }),
    segundo && el("p", { class: "an-partida-2" }, ...textoRico(segundo)),
    el("a", { class: "an-link", href: "meu-perfil.html", text: "Ver minha Lente", onClick: seguir("meu-perfil.html") })
  );
  for (const n of document.body.children) n.inert = n !== fundo;
  fundo.removeAttribute("role");
  fundo.removeAttribute("aria-live");
  fundo.classList.add("com-partida");
  fundo.querySelector(".an-frases").replaceWith(bloco);
  titulo.focus({ preventScroll: true });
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
    objetivo_secundario: r.objetivo2 || null,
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
          objetivo_secundario: perfilBase?.objetivo_secundario || null,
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
    regua_snapshot: { bloco_b: blocoB, bloco_c: blocoC, habilidade_foco: r.habilidade, tempo_semanal: r.tempo, objetivo_comunidade: r.objetivo, objetivo_secundario: r.objetivo2 || null, desfecho_anterior: r.desfecho || null },
  });
  if (res.error && res.error.code !== "23505") throw res.error;

  // 3) Respostas completas do ciclo novo numa linha NOVA de anamnese_ciclos (a do Ciclo 1 fica como está).
  res = await client.from("anamnese_ciclos").upsert({ user_id: uidAtual, ciclo_num: n, bloco_b: blocoB, bloco_c: blocoC, lente_slug: lente.slug }, { onConflict: "user_id,ciclo_num" });
  if (res.error) throw res.error;

  // 4) Perfil aponta para o ciclo novo. anamnese_concluida_em (data da entrada) não muda.
  res = await client
    .from("perfis_membros")
    .update({ tempo_semanal: r.tempo, objetivo_comunidade: r.objetivo, objetivo_secundario: r.objetivo2 || null, habilidade_foco: r.habilidade, anamnese_ciclo_atual: n, lente_atual: lente.slug })
    .eq("user_id", uidAtual);
  if (res.error) throw res.error;

  await registrarEvento("ciclo_reavaliado", `ciclo-${n}`);
  guardarLocal({ ciclo: n, turma: perfilBase?.turma || "" });
}

async function gerar(botao, erro) {
  if (trocando) return;
  botao.disabled = true;
  erro.textContent = "";
  fecharEtapa(4);
  pararTrilha(1.4);
  const { fundo, minimo } = cerimonia();
  try {
    await Promise.all([salvar(), minimo]);
    try {
      sessionStorage.setItem("cc-membros-perfil-novo", "1");
    } catch (_) {}
    // Dossiê pronto: o acorde toca aqui (a próxima página ainda não teve toque para liberar áudio).
    fundo.classList.add("pronta");
    somRevelacaoDossie();
    setTimeout(() => mostrarPartida(fundo), 900);
  } catch (err) {
    tocar("erro");
    iniciarTrilha(4);
    fundo.remove();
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
    [r.objetivo, r.objetivo2] = objetivosDoPerfil(perfilBase);
    r.habilidade = habilidadeDe(perfilBase.habilidade_foco)?.v || "";
  }
  montarTelas();
  montarCasca();
  desenhar(0, false);
  iniciarTrilha(0); // começa a soar no primeiro toque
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
  if (diaDoCiclo(inicio) < CICLO_DIAS && st.role !== "admin") return false;
  const sonda = await client.from("ciclos_historico").select("id").eq("user_id", usuario.id).limit(1);
  if (sonda.error) return false;
  const sens = await client.from("anamnese_dados_sensiveis").select("conviccao_em_exame").eq("user_id", usuario.id).maybeSingle();
  temConviccao = Boolean(sens.data?.conviccao_em_exame?.trim());
  cicloNovo = atual + 1;
  return true;
}
