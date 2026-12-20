// Página "Meu Perfil" (Meu Dossiê) · Ciclo 1. Especificação: docs/spec-anamnese-perfil.md
// Tudo aqui é montado a partir das respostas do próprio membro (RLS: auth.uid() = user_id).
// Regras: nenhuma nota única, soma ou ranking; os 5 critérios CC-MET sempre separados;
// manter, restringir ou mudar uma convicção com o mesmo peso visual.

import { initAuth, getClient, getState, getDisplayName, traduzirErro } from "./auth.js";
import {
  CCMET, CICLO_DIAS, HABILIDADES, LEITURAS_ESPELHO, PROTOCOLO, SELOS, SLUG_COFRE, CHAVE_ADIADA,
  achar, avatarDe, buscarTurma, calmo, diaDoCiclo, espelho, fraseTrilha, guardarLocal, iniciais, proximoPasso,
  LEITURAS_MICRO, microDe, direcaoCalibracao, MURAL_TAGS,
  lenteDe, calcularLenteDoCiclo, contrapontoDe, imagemLente, SLUG_CONTRAPONTO, LENTES,
} from "./perfil-dados.js";
import { tocar, botaoSom } from "./sons.js";
import { criarBoneco, abrirRevelacao, abrirVideoFrase, vozDaLente } from "./boneco-nietzsche.js";
import { abrirCardStories, iniciaisLente } from "./card-stories.js";

const raiz = document.querySelector("[data-perfil]");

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
function comIcone(classe, html) {
  const s = el("span", { class: classe, "aria-hidden": "true" });
  s.innerHTML = html;
  return s;
}
const IC = {
  cadeado: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  aberto: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/></svg>',
  olho: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  olhoFechado: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 3l18 18M10.6 5.6A10 10 0 0 1 12 5.5C18.4 5.5 22 12 22 12a17 17 0 0 1-3.2 4M6.2 7.4A17 17 0 0 0 2 12s3.6 6.5 10 6.5a10 10 0 0 0 4.2-.9"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12.5l4.2 4.2L19 7"/></svg>',
  selo: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="10" r="6"/><path d="M8.5 15l-1.5 6 5-2.5 5 2.5-1.5-6"/></svg>',
};

let usuario, perfil, ciclo, sensiveis, progresso;
let caderno = []; // linhas de caderno_friccao (só do próprio membro)
let calibracao = null; // microcalibração semanal mais recente (calibracoes)
let meusPosts = []; // minhas contribuições no Mural (mural_posts, só as minhas)
let titulos = new Map(); // slug -> título do conteúdo
let cardIdx = 0;
let cadernoCard = null; // para redesenhar o Caderno quando o Contraponto é respondido
const CHAVE_PREVIA_LENTE = "cc-lente-previa"; // prévia de lente do admin (só nesta aba)
let revelarLente = false; // true logo após concluir a anamnese
function card(classe, ...filhos) {
  const c = el("section", { class: `pf-card ${classe || ""}`.trim() }, ...filhos);
  if (!calmo()) {
    c.classList.add("pf-entra");
    c.style.setProperty("--i", String(cardIdx++));
  }
  return c;
}

/* ---------- 1. Hero ---------- */
function hero(turma) {
  const nome = perfil?.nome || getDisplayName(usuario, getState().profile);
  const avatar = el("div", { class: "pf-avatar" });
  const foto = perfil?.avatar_url || avatarDe(usuario);
  if (foto) {
    const img = el("img", { src: foto, alt: "", referrerpolicy: "no-referrer", width: "76", height: "76" });
    img.addEventListener("error", () => avatar.replaceChildren(document.createTextNode(iniciais(nome))));
    avatar.append(img);
  } else avatar.textContent = iniciais(nome);

  const dia = diaDoCiclo(perfil?.anamnese_concluida_em);
  const trilhaFill = el("i");
  const hab = achar(HABILIDADES, perfil?.habilidade_foco);
  const som = botaoSom();
  som.classList.add("pf-som");
  const sec = el(
    "section",
    { class: `pf-hero${calmo() ? "" : " pf-entra"}`, "aria-labelledby": "pf-nome", style: "--i:0" },
    som,
    el(
      "div",
      { class: "pf-id" },
      avatar,
      el(
        "div",
        {},
        el("p", { class: "dossie-kicker", text: "Meu Dossiê" }),
        el("h1", { class: "pf-nome", id: "pf-nome", text: nome }),
        el(
          "div",
          { class: "pf-selos-id" },
          turma ? el("span", { class: "pf-chip vermelho", text: turma }) : null,
          el("span", { class: "pf-chip", text: (perfil?.estagio || "semente").replace(/^./, (c) => c.toUpperCase()) })
        )
      )
    ),
    el(
      "div",
      { class: "pf-ciclo" },
      el("div", { class: "pf-ciclo-topo" }, el("b", { text: `Ciclo 1 · Dia ${dia} de ${CICLO_DIAS}` }), el("span", { text: `${CICLO_DIAS - dia} dias pela frente` })),
      el("div", { class: "an-trilha", role: "progressbar", "aria-label": "Dias do ciclo", "aria-valuemin": "1", "aria-valuemax": String(CICLO_DIAS), "aria-valuenow": String(dia) }, trilhaFill)
    ),
    hab
      ? el(
          "div",
          { class: "pf-trilha-selo" },
          el("span", { text: "Trilha do Ciclo" }),
          el("strong", { text: hab.trilha }),
          el("p", { text: fraseTrilha(perfil?.objetivo_comunidade, hab.v) })
        )
      : null
  );
  cardIdx = 1;
  animarLargura(trilhaFill, (dia / CICLO_DIAS) * 100);
  return sec;
}

function animarLargura(elemento, pct) {
  const fazer = () => (elemento.style.width = `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`);
  if (calmo()) fazer();
  else requestAnimationFrame(() => setTimeout(fazer, 350));
}

/* ---------- 1b. Companheiro de Mesa · Lente do Ciclo ---------- */
// Só usa Bloco B (hábitos), Bloco C (prática), Bloco D (habilidade-foco) e calibracoes.
// Nada do Bloco A (dados sensíveis). Não é rótulo de personalidade nem nota.
// Quadro vivo (teste no Popper): o filósofo de corpo inteiro, animado, saindo do quadradinho.
// Para outro filósofo: camadas corpo/cabeca/palpebras/fundo.webp em assets/<slug>/ e quadro_vivo na lente.
function quadroVivo(lente) {
  const b = lente.quadro_vivo;
  const camada = (nome) => el("img", { class: `pq-${nome}`, src: `${b}${nome}.webp`, alt: "", "aria-hidden": "true", decoding: "async", draggable: "false" });
  // Tamanho e pontos de giro vêm de lente.quadro (proporção da figura, altura dos olhos e do pescoço em %).
  const q = lente.quadro || { ar: 0.465, olho: 21.5, pescoco: 38.2 };
  const alt = Math.min(206, 150 / q.ar);
  const estilo = `--pq-alt:${alt.toFixed(0)}px;--pq-larg:${(alt * q.ar).toFixed(0)}px;--pq-olho:${(q.olho - 2.5).toFixed(1)}%;--pq-pesc:${q.pescoco}%`;
  return el(
    "div",
    { class: "pf-lente-retrato pq", role: "img", "aria-label": `${lente.nome}, de corpo inteiro`, style: estilo },
    el("div", { class: "pq-moldura" }, camada("fundo")),
    el("div", { class: "pq-sombra", "aria-hidden": "true" }),
    el(
      "div",
      { class: "pq-rig" },
      el("div", { class: "pq-respira" }, camada("corpo"), el("div", { class: "pq-cabeca-g" }, camada("cabeca"), camada("palpebras")))
    )
  );
}

// Quadro vivo que reage ao toque: estremece, fecha os olhos e chama a voz (gemido + frase).
function quadroTocavel(lente, voz) {
  const q = quadroVivo(lente);
  q.classList.add("pq-toca");
  q.setAttribute("role", "button");
  q.setAttribute("tabindex", "0");
  q.setAttribute("aria-label", `Tocar em ${lente.nome}`);
  const ai = () => {
    if (!calmo()) {
      q.classList.remove("pq-ai");
      void q.offsetWidth;
      q.classList.add("pq-ai");
    }
    voz.cutucar();
  };
  q.addEventListener("click", ai);
  q.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), ai()));
  return q;
}

function retratoLente(lente) {
  if (lente.quadro_vivo) return quadroVivo(lente);
  const box = el("div", { class: "pf-lente-retrato" });
  const fallback = () => box.replaceChildren(el("span", { class: "pf-lente-mono", "aria-hidden": "true", text: iniciaisLente(lente.nome) }));
  const img = el("img", { src: imagemLente(lente.slug), alt: `Retrato de ${lente.nome}`, width: "112", height: "140", loading: "lazy", decoding: "async" });
  img.addEventListener("error", fallback);
  box.append(img);
  return box;
}

function cardLente() {
  const cicloNum = perfil?.anamnese_ciclo_atual || 1;
  const base = calcularLenteDoCiclo(perfil, ciclo, []);
  const guardada = lenteDe(ciclo?.lente_slug) || lenteDe(perfil?.lente_atual);
  // Só admin: prévia de qualquer lente neste aparelho, sem gravar nada no banco.
  const ehAdmin = getState().role === "admin";
  let previa = null;
  if (ehAdmin) {
    try {
      previa = lenteDe(sessionStorage.getItem(CHAVE_PREVIA_LENTE));
    } catch (_) {}
  }
  const lente = previa || guardada || base.lente;
  const porque = previa
    ? [`Prévia de teste (só admin): você está vendo a lente ${previa.nome}. Nada foi gravado; a sua lente de verdade continua a mesma.`]
    : lente.slug === base.lente.slug ? base.porque : [`${lente.nome} foi a lente calculada quando você concluiu a anamnese deste ciclo.`];
  const cp = contrapontoDe(lente, ciclo, calibracao);

  // Quem fez a anamnese antes das lentes existirem: grava agora (falha em silêncio se a coluna ainda não existir).
  if (!guardada && !previa && usuario) {
    const client = getClient();
    client.from("anamnese_ciclos").update({ lente_slug: lente.slug }).eq("user_id", usuario.id).eq("ciclo_num", cicloNum).then(() => {}, () => {});
    client.from("perfis_membros").update({ lente_atual: lente.slug }).eq("user_id", usuario.id).then(() => {}, () => {});
  }

  const slugCad = SLUG_CONTRAPONTO(cicloNum);
  const existente = caderno.find((r) => r.conteudo_slug === slugCad && r.caixa_id === cp.pensador.slug);
  const area = el("textarea", { rows: "5", maxlength: "4000", "aria-label": `Sua resposta à pergunta de ${cp.pensador.nome}`, placeholder: "Escreva com calma. Fica só no seu Caderno." });
  area.value = existente?.texto || "";
  const aviso = el("p", { class: "pf-lente-msg", role: "status" });
  const salvar = el("button", { type: "button", class: "an-btn", text: "Salvar no Caderno" });
  const form = el("div", { class: "pf-lente-resp", hidden: true }, area, el("div", { class: "pf-lente-acoes" }, salvar), aviso);
  const abrirResp = el("button", {
    type: "button",
    class: "an-btn-2",
    text: existente?.texto ? "Ver minha resposta no Caderno" : "Responder no meu Caderno",
    "aria-expanded": "false",
    onClick: () => {
      form.hidden = !form.hidden;
      abrirResp.setAttribute("aria-expanded", String(!form.hidden));
      if (!form.hidden) area.focus();
      tocar("toque");
    },
  });
  salvar.addEventListener("click", async () => {
    const texto = area.value.trim();
    if (!texto) {
      aviso.textContent = "Escreva sua resposta antes de salvar.";
      return;
    }
    salvar.disabled = true;
    aviso.textContent = "Salvando…";
    const linha = { user_id: usuario.id, conteudo_slug: slugCad, caixa_id: cp.pensador.slug, lente: `Contraponto de Treino · ${cp.pensador.nome}`.slice(0, 160), texto };
    const { data, error } = await getClient().from("caderno_friccao").upsert(linha, { onConflict: "user_id,conteudo_slug,caixa_id" }).select().maybeSingle();
    salvar.disabled = false;
    if (error) {
      aviso.textContent = `Não deu para salvar agora. ${traduzirErro(error)}`;
      return;
    }
    const nova = data || { ...linha, updated_at: new Date().toISOString() };
    caderno = [nova, ...caderno.filter((r) => !(r.conteudo_slug === slugCad && r.caixa_id === cp.pensador.slug))];
    if (cadernoCard) desenharCaderno(cadernoCard);
    aviso.textContent = "Salvo no seu Caderno de Fricção.";
    abrirResp.textContent = "Ver minha resposta no Caderno";
    tocar("check");
  });

  // Lente com boneco (Nietzsche): em pé, animado, com a voz gravada; o retrato pequeno sai do topo.
  const boneco = lente.boneco ? criarBoneco(lente) : null;
  // Quadradinho que geme e fala ao toque (Nietzsche: lente com falas e quadro_vivo).
  const voz = !boneco && lente.falas && lente.quadro_vivo ? vozDaLente(lente) : null;
  if (lente.video && revelarLente) {
    revelarLente = false;
    setTimeout(() => abrirRevelacao(lente), calmo() ? 0 : 400);
  }
  const c = card(
    `pf-lente${revelarLente && !calmo() ? " pf-lente-revela" : ""}`,
    el("p", { class: "pf-rotulo", text: `Companheiro de Mesa · Ciclo ${cicloNum}` }),
    el(
      "div",
      { class: "pf-lente-topo" },
      boneco ? null : voz ? quadroTocavel(lente, voz) : retratoLente(lente),
      el(
        "div",
        {},
        el("p", { class: "pf-lente-kicker", text: `Lente do Ciclo ${cicloNum}` }),
        el("h3", { class: "pf-lente-nome", text: lente.nome }),
        el("p", { class: "pf-lente-sub", text: lente.subtitulo })
      )
    ),
    boneco ? boneco.palco : null,
    boneco || voz ? el("p", { class: "nz-dica", text: "Toque nele." }) : null,
    lente.video
      ? el("div", { class: "nz-play-linha" }, el("button", { type: "button", class: "nz-play", "aria-label": `Ouvir a frase de ${lente.nome}`, onClick: () => (boneco?.calar(), voz?.calar(), abrirVideoFrase(lente)) }, el("span", { class: "nz-play-ico", "aria-hidden": "true", text: "▶" }), lente.fem ? "Ouvir a frase dela" : "Ouvir a frase dele"))
      : null,
    boneco ? boneco.balao : voz ? voz.balao : null,
    el("blockquote", { class: "pf-lente-frase", text: `“${lente.frase_card}”` }),
    el("p", { class: "pf-lente-treina" }, el("strong", { text: "Neste ciclo, a lente treina: " }), lente.treina),
    el(
      "details",
      { class: "pf-lente-det" },
      el("summary", { text: "Por que esta lente apareceu no seu Ciclo" }),
      el("ul", {}, ...porque.map((t) => el("li", { text: t }))),
      el("p", { class: "pf-lente-nota", text: "A lente sai só dos seus hábitos, da sua prática no desafio, da habilidade que você escolheu e das microcalibrações. Não usa nada do que você contou sobre fé ou trajetória. Não é nota nem rótulo: é a companhia de mesa deste ciclo e muda com o seu treino." })
    ),
    el(
      "details",
      { class: "pf-lente-det" },
      el("summary", { text: "Seu Contraponto de Treino" }),
      el("p", { class: "pf-lente-cp" }, el("strong", { text: `${cp.pensador.nome} pergunta:` })),
      el("blockquote", { class: "pf-lente-pergunta", text: cp.pergunta }),
      el("p", { class: "pf-lente-porque" }, el("strong", { text: "Por que este contraponto te desafia agora: " }), cp.porque),
      el("div", { class: "pf-lente-acoes" }, abrirResp),
      form
    ),
    el("div", { class: "pf-lente-acoes" }, el("button", { type: "button", class: "an-btn-2", text: "Gerar card para Stories", onClick: () => (tocar("toque"), abrirCardStories(lente, cicloNum)) })),
    ehAdmin ? seletorPreviaLente(previa, () => c.replaceWith(cardLente())) : null
  );
  return c;
}

// Só admin: escolher qualquer uma das 12 lentes para ver como o card fica (vale só nesta aba, nada vai para o banco).
function seletorPreviaLente(previa, redesenhar) {
  const sel = el(
    "select",
    { class: "pf-previa-sel", "aria-label": "Ver o card com outra lente" },
    el("option", { value: "", text: "Minha lente de verdade" }),
    ...LENTES.map((l) => el("option", { value: l.slug, text: l.nome }))
  );
  sel.value = previa?.slug || "";
  sel.addEventListener("change", () => {
    try {
      if (sel.value) sessionStorage.setItem(CHAVE_PREVIA_LENTE, sel.value);
      else sessionStorage.removeItem(CHAVE_PREVIA_LENTE);
    } catch (_) {}
    tocar("toque");
    redesenhar();
  });
  return el(
    "div",
    { class: "pf-admin-teste" },
    el("p", { text: "Modo de teste (só admin): veja o card com qualquer uma das 12 lentes. É só uma prévia neste aparelho; não muda a sua lente nem grava nada." }),
    sel
  );
}

/* ---------- 2. Próximo passo ---------- */
function cardProximoPasso() {
  const p = proximoPasso(perfil?.tempo_semanal, perfil?.objetivo_comunidade);
  return card(
    "pf-passo",
    el("p", { class: "pf-rotulo", text: "Seu próximo passo recomendado" }),
    el("p", { class: "dossie-kicker", style: "color:var(--texto-2)", text: p.kicker }),
    el("h3", { text: p.t }),
    el("p", { text: p.d }),
    el("a", { class: "an-btn", href: "conteudos.html#analises", text: p.cta })
  );
}

/* ---------- 3. Régua CC-MET: entrada (anamnese) × última microcalibração ---------- */
// Cada critério fica separado. Como os dois exercícios têm argumentos diferentes, a comparação
// honesta é a DISTÂNCIA até a referência de cada um, critério por critério (nunca uma soma).
function barra(v, ref, classe = "") {
  const fill = el("i");
  const b = el("span", { class: `pf-barra ${classe}`.trim(), "aria-hidden": "true" }, fill, el("span", { class: "ref", style: `left:${(ref / 5) * 100}%` }));
  return { b, fill, pct: ((Number(v) || 0) / 5) * 100 };
}

function cardRegua() {
  const notas = ciclo?.bloco_c?.ccmet || {};
  const micro = calibracao ? microDe(calibracao.conteudo_slug) : null;
  const temCal = Boolean(micro);
  const lista = el("div", { class: "pf-regua" });
  CCMET.forEach((c, i) => {
    const v = Number(notas[c.k]) || 0;
    const e = barra(v, c.ref);
    const vc = temCal ? Number(calibracao[c.k]) || 0 : 0;
    const rc = temCal ? micro.ref[c.k] : 0;
    const k = temCal ? barra(vc, rc, "cal") : null;

    let tendencia = null;
    if (temCal && v && vc) {
      const dE = Math.abs(v - c.ref);
      const dC = Math.abs(vc - rc);
      tendencia = dC < dE ? ["mais-perto", "Mais perto da referência"] : dC > dE ? ["mais-longe", "Mais longe da referência"] : ["igual", "Mesma distância"];
    }

    const nota = el(
      "div",
      { class: "pf-crit-nota", id: `nota-${c.k}`, hidden: true },
      el("span", {}, el("b", { text: "O que avalia: " }), c.avalia),
      el("span", {}, el("b", { text: "Na entrada (desafio da anamnese): " }), c.leitura),
      el("span", { text: comparar(v, c.ref) }),
      temCal ? el("span", {}, el("b", { text: `Na última calibração (${micro.titulo}): ` }), micro.leituras[c.k]) : null,
      temCal ? el("span", { text: comparar(vc, rc) }) : null
    );
    const botao = el(
      "button",
      { type: "button", class: "pf-crit-bt", "aria-expanded": "false", "aria-controls": `nota-${c.k}` },
      el("span", { class: "pf-crit-topo" }, el("span", { text: c.t }), tendencia ? el("small", { class: `pf-tend ${tendencia[0]}`, text: tendencia[1] }) : el("small", { text: v ? `Você: ${v} de 5 · Referência: ${c.ref}` : "Sem resposta" })),
      temCal ? el("span", { class: "pf-barra-rot", text: `Entrada · você ${v || "—"} · ref. ${c.ref}` }) : null,
      e.b,
      temCal ? el("span", { class: "pf-barra-rot", text: `Última calibração · você ${vc || "—"} · ref. ${rc}` }) : null,
      k ? k.b : null
    );
    const item = el("div", { class: "pf-crit" }, botao, nota);
    botao.addEventListener("click", () => {
      const abrir = nota.hidden;
      tocar(abrir ? "abrir" : "fechar");
      nota.hidden = !abrir;
      botao.setAttribute("aria-expanded", String(abrir));
      item.classList.toggle("aberto", abrir);
    });
    lista.append(item);
    const encher = () => {
      e.fill.style.width = `${e.pct}%`;
      if (k) k.fill.style.width = `${k.pct}%`;
    };
    if (calmo()) encher();
    else setTimeout(() => (encher(), tocar("barra")), 500 + i * 120);
  });
  return card(
    "",
    el("p", { class: "pf-rotulo", text: temCal ? "Sua Régua CC-MET · entrada × última calibração" : "Sua Régua CC-MET · Ciclo 1" }),
    el("p", {
      text: temCal
        ? "Critério por critério, quanto a sua leitura ficou perto da referência na entrada e na microcalibração mais recente. Os cinco ficam separados de propósito. Toque em um critério para abrir a nota."
        : "Como você calibrou o argumento do desafio, critério por critério. Os cinco ficam separados de propósito: um argumento pode ser forte num e fraco no outro. Toque em um critério para abrir a nota.",
    }),
    lista,
    el(
      "div",
      { class: "pf-legenda", "aria-hidden": "true" },
      el("span", { class: "sua", text: temCal ? "Entrada" : "Sua calibração" }),
      temCal ? el("span", { class: "cal", text: "Última calibração" }) : null,
      el("span", { class: "refl", text: "Referência pedagógica" })
    ),
    temCal ? null : el("p", { class: "pf-nota", text: "Faça a microcalibração do Debate 03 (na faixa embaixo da análise) para ver aqui a sua evolução critério por critério." })
  );
}

function comparar(v, ref) {
  if (!v) return "";
  const d = v - ref;
  if (Math.abs(d) <= 1) return "Sua leitura ficou perto da referência. Esse é um hábito em prática.";
  if (d > 1) return "Você deu mais força a este critério do que a referência. Ponto de treino: perguntar se a razão realmente sustenta a conclusão, e não só se ela soa bem.";
  return "Você foi mais exigente que a referência aqui. Vale conferir se a frase não está cumprindo este critério melhor do que pareceu.";
}

/* ---------- 4. Espelho de calibração ---------- */
function cardEspelho() {
  const e = espelho(ciclo?.bloco_b, ciclo?.bloco_c);
  const leitura = LEITURAS_ESPELHO[e.tipo];
  const firmeza = e.mediaHabitos >= 4.5 ? "Hábitos que você já sente firmes" : e.mediaHabitos >= 3.5 ? "Hábitos em construção" : "Hábitos que você quer firmar";
  const praticaTxt = `${e.alc} de 3 alcances lidos como o gabarito · ${e.perto} de 5 critérios perto da referência`;
  return card(
    "",
    el("p", { class: "pf-rotulo", text: "Espelho de calibração: autoavaliação × prática" }),
    el(
      "div",
      { class: "pf-espelho-cols" },
      el("div", { class: "pf-espelho-col" }, el("small", { text: "Autoavaliação" }), el("strong", { text: firmeza }), el("strong", { text: `Confiança marcada: ${e.conf}%` })),
      el("span", { class: "pf-espelho-x", "aria-hidden": "true", text: "×" }),
      el("div", { class: "pf-espelho-col" }, el("small", { text: "Prática (itens 13 e 14)" }), el("strong", { text: praticaTxt }))
    ),
    el("div", { class: "pf-leitura" }, el("h4", { text: leitura.t }), el("p", { text: leitura.d })),
    el(
      "div",
      { class: "pf-duo" },
      el("div", {}, el("h5", { text: "Ponto forte" }), el("strong", { text: e.forte.t }), el("p", { text: e.forte.d })),
      el("div", {}, el("h5", { text: "Hábito-foco dos 90 dias" }), el("strong", { text: e.foco.t }), el("p", { text: e.foco.d }))
    ),
    blocoMicroEspelho()
  );
}

// Direção da microcalibração mais recente: alinhada, confiança à frente ou cautela maior.
function blocoMicroEspelho() {
  const dir = direcaoCalibracao(calibracao);
  if (!dir) return null;
  const l = LEITURAS_MICRO[dir.tipo];
  const m = microDe(calibracao.conteudo_slug);
  return el(
    "div",
    { class: `pf-leitura pf-leitura-micro ${dir.tipo}` },
    el("small", { text: `Microcalibração mais recente · ${m.titulo} · confiança ${calibracao.confianca_pct}%` }),
    el("h4", { text: l.t }),
    el("p", { text: l.d })
  );
}

/* ---------- 5. Cofre da Convicção ---------- */
function cardCofre() {
  const c = card("pf-cofre");
  desenharCofre(c);
  return c;
}

function desenharCofre(c) {
  const texto = sensiveis?.conviccao_em_exame?.trim() || "";
  const topo = el("div", { class: "pf-cofre-topo" }, comIcone("cadeado", IC.cadeado), el("div", {}, el("p", { class: "pf-rotulo", style: "margin:0", text: "Privado · só você enxerga" }), el("h3", { text: "Cofre da Convicção em Exame" })));

  let bloco;
  if (texto) {
    const quote = el("blockquote", { text: texto, "aria-hidden": "true" });
    const caixa = el("div", { class: "pf-conviccao" }, quote);
    const icone = el("span", { "aria-hidden": "true" });
    const rot = el("span", { text: "Revelar" });
    const bt = el("button", { type: "button", class: "an-btn-2 pf-revelar", "aria-pressed": "false" }, icone, rot);
    const pintar = (aberta) => {
      caixa.classList.toggle("revelada", aberta);
      quote.setAttribute("aria-hidden", String(!aberta));
      icone.innerHTML = aberta ? IC.olhoFechado : IC.olho;
      rot.textContent = aberta ? "Ocultar" : "Revelar";
      bt.setAttribute("aria-pressed", String(aberta));
    };
    pintar(false);
    bt.addEventListener("click", () => (tocar("trava"), pintar(!caixa.classList.contains("revelada"))));
    bloco = el("div", {}, caixa, bt);
  } else {
    bloco = formConviccao(c);
  }

  // Checklist (Zeigarnik): salva em tempo real em progresso_conteudos.
  const passos = progresso?.protocolo_passos || {};
  const contador = el("b", { text: "" });
  const atualizarContador = () => {
    const n = PROTOCOLO.filter((p) => passos[p.k]).length;
    contador.textContent = `${n}/6`;
    document.querySelector('[data-selo="protocolo"]')?.classList.toggle("ativo", n === 6);
  };
  const msg = el("p", { class: "an-erro", role: "status" });
  const itens = PROTOCOLO.map((p, i) => {
    const input = el("input", { type: "checkbox", name: p.k });
    input.checked = Boolean(passos[p.k]);
    input.addEventListener("change", async () => {
      passos[p.k] = input.checked;
      atualizarContador();
      tocar(!input.checked ? "desmarcar" : PROTOCOLO.every((x) => passos[x.k]) ? "completo" : "check");
      msg.textContent = "";
      const { error } = await getClient()
        .from("progresso_conteudos")
        .upsert({ user_id: usuario.id, conteudo_slug: SLUG_COFRE, protocolo_passos: passos, concluido: PROTOCOLO.every((x) => passos[x.k]) }, { onConflict: "user_id,conteudo_slug" });
      if (error) {
        input.checked = !input.checked;
        passos[p.k] = input.checked;
        atualizarContador();
        msg.textContent = `Não salvou agora: ${traduzirErro(error)}`;
      } else progresso = { ...(progresso || {}), protocolo_passos: { ...passos } };
    });
    const check = el("span", { class: "pf-check", "aria-hidden": "true" });
    check.innerHTML = IC.check;
    return el("label", { class: "pf-passo-item" }, input, check, el("div", {}, el("strong", { text: `${i + 1}. ${p.t}` }), el("span", { text: p.d })));
  });
  atualizarContador();

  c.replaceChildren(
    topo,
    bloco,
    el(
      "div",
      { class: "pf-protocolo" },
      el("div", { class: "pf-protocolo-topo" }, el("p", { class: "pf-rotulo", style: "margin:0", text: "Protocolo de 5 Passos + Hipótese Concorrente" }), contador),
      ...itens,
      msg
    ),
    el("p", { class: "pf-nota", text: "Ao fim dos 90 dias, você registra o desfecho. As três saídas valem o mesmo:" }),
    el("div", { class: "pf-desfechos", "aria-label": "Desfechos possíveis, todos com o mesmo valor" }, el("span", { text: "Manteve" }), el("span", { text: "Restringiu" }), el("span", { text: "Mudou" }))
  );
}

function formConviccao(c) {
  const wrap = el("div", { class: "pf-conviccao" });
  const abrir = el("button", { type: "button", class: "an-btn-2", text: "Escolher uma convicção agora" });
  wrap.append(el("p", { text: "Você ainda não escolheu uma convicção para examinar neste ciclo. É opcional, privado e só você enxerga." }), abrir);
  abrir.addEventListener("click", () => {
    const consent = el("input", { type: "checkbox" });
    const area = el("textarea", { rows: "3", maxlength: "600", disabled: true });
    consent.addEventListener("change", () => (area.disabled = !consent.checked));
    const erro = el("p", { class: "an-erro", role: "alert" });
    const salvar = el("button", { type: "button", class: "an-btn", text: "Trancar no Cofre" });
    salvar.addEventListener("click", async () => {
      erro.textContent = "";
      if (!consent.checked) return (erro.textContent = "Para guardar, marque a autorização acima.");
      const texto = area.value.trim();
      if (texto.length < 3) return (erro.textContent = "Escreva a convicção numa frase.");
      salvar.disabled = true;
      const agora = new Date().toISOString();
      const { error } = await getClient()
        .from("anamnese_dados_sensiveis")
        .upsert({ user_id: usuario.id, consentimento_lgpd: true, consentimento_em: sensiveis?.consentimento_em || agora, conviccao_em_exame: texto.slice(0, 600) }, { onConflict: "user_id" });
      if (error) {
        salvar.disabled = false;
        erro.textContent = traduzirErro(error);
        return;
      }
      sensiveis = { ...(sensiveis || {}), consentimento_lgpd: true, conviccao_em_exame: texto };
      tocar("trava");
      desenharCofre(c);
    });
    wrap.replaceChildren(
      el("label", { class: "an-consent", style: "margin-top:0" }, consent, el("span", { text: "Autorizo salvar minhas respostas abaixo apenas para personalizar meu percurso privado (LGPD). Posso apagar com 1 clique quando quiser." })),
      el("label", { class: "an-campo", style: "margin-top:12px" }, el("span", { text: "Escolha 1 convicção sua que você aceita colocar na mesa nos próximos 90 dias (só você enxerga isso):" }), area),
      erro,
      el("div", { style: "margin-top:12px" }, salvar)
    );
  });
  return wrap;
}

/* ---------- 6. Caderno de Fricção + exportação portátil ---------- */
function tituloDe(slug) {
  if (titulos.has(slug)) return titulos.get(slug);
  const cp = /^contraponto-ciclo-(\d+)$/.exec(slug);
  if (cp) return `Contraponto de Treino · Ciclo ${cp[1]}`;
  return String(slug).replace(/^a-/, "").replace(/[-_]+/g, " ").replace(/^./, (c) => c.toUpperCase());
}
function dataCurta(v) {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
}
function gruposCaderno() {
  const g = new Map();
  for (const r of caderno) {
    if (!String(r.texto || "").trim()) continue;
    if (!g.has(r.conteudo_slug)) g.set(r.conteudo_slug, []);
    g.get(r.conteudo_slug).push(r);
  }
  return g;
}

function cardCaderno() {
  const c = card("pf-caderno");
  cadernoCard = c;
  desenharCaderno(c);
  return c;
}

function desenharCaderno(c) {
  const grupos = gruposCaderno();
  const total = [...grupos.values()].reduce((n, l) => n + l.length, 0);
  const cabeca = [
    el("p", { class: "pf-rotulo", text: "Privado · só você enxerga" }),
    el("h3", { text: "Meu Caderno de Fricção" }),
    el("p", { text: "As reflexões que você registra nos debates ficam guardadas aqui, em ordem, para você reler, comparar e levar com você." }),
  ];
  const acoes = el(
    "div",
    { class: "pf-caderno-acoes" },
    el("button", { type: "button", class: "an-btn-2", text: "Exportar em Markdown (.md)", onClick: () => exportar("md") }),
    el("button", { type: "button", class: "an-btn-2", text: "Imprimir / Salvar PDF", onClick: () => exportar("pdf") })
  );
  if (!total) {
    c.replaceChildren(
      ...cabeca,
      el("p", { class: "pf-caderno-vazio", text: "Seu caderno ainda está vazio. Abra uma análise e toque em “Registrar minha reflexão”: o que você escrever aparece aqui." }),
      el("a", { class: "an-btn", href: "conteudos.html#analises", text: "Ir para as análises" }),
      acoes
    );
    return;
  }

  const lista = el("div", { class: "pf-caderno-lista" });
  const pintar = (filtro) => {
    lista.replaceChildren(
      ...[...grupos.entries()]
        .filter(([slug]) => filtro === "todos" || filtro === slug)
        .map(([slug, itens]) =>
          el(
            "section",
            { class: "pf-caderno-grupo", "aria-label": tituloDe(slug) },
            el("div", { class: "pf-caderno-grupo-topo" }, el("h4", { text: tituloDe(slug) }), slug.startsWith("contraponto-") ? null : el("a", { class: "link-seta", href: `conteudos.html#ler=${encodeURIComponent(slug)}`, text: "Voltar ao debate" })),
            el(
              "ol",
              { class: "pf-linha-tempo" },
              ...itens.map((r) =>
                el(
                  "li",
                  {},
                  el("strong", { text: r.lente || r.caixa_id }),
                  el("p", { class: "pf-caderno-texto", text: r.texto }),
                  el("small", { text: `Atualizado em ${dataCurta(r.updated_at)}` })
                )
              )
            )
          )
        )
    );
  };
  let filtro = "";
  if (grupos.size > 1) {
    const sel = el("select", { "aria-label": "Filtrar por conteúdo" }, el("option", { value: "todos", text: "Todos os conteúdos" }), ...[...grupos.keys()].map((k) => el("option", { value: k, text: tituloDe(k) })));
    sel.addEventListener("change", () => (tocar("toque"), pintar(sel.value)));
    filtro = el("label", { class: "pf-caderno-filtro" }, el("span", { text: "Mostrar" }), sel);
  }
  pintar("todos");
  c.replaceChildren(...cabeca, el("p", { class: "pf-caderno-conta", text: `${total} ${total === 1 ? "reflexão registrada" : "reflexões registradas"}` }), ...(filtro ? [filtro] : []), lista, acoes);
}

// Pergunta se o Cofre (privado) entra na exportação. Sem convicção guardada, nem pergunta.
function perguntarCofre() {
  const temCofre = Boolean(sensiveis?.conviccao_em_exame?.trim());
  if (!temCofre) return Promise.resolve(false);
  return new Promise((resolver) => {
    const dialog = el("dialog", { class: "pf-dialog", "aria-labelledby": "pf-exp-t" });
    const fim = (v) => {
      dialog.close();
      dialog.remove();
      resolver(v);
    };
    dialog.append(
      el(
        "div",
        { class: "pf-dialog-corpo" },
        el("h2", { id: "pf-exp-t", text: "Incluir o Cofre da Convicção?" }),
        el("p", { text: "O Cofre guarda a convicção que você escolheu examinar. Ela é privada. Você decide se ela vai junto no arquivo ou fica de fora." }),
        el(
          "div",
          { class: "pf-dialog-acoes" },
          el("button", { type: "button", class: "an-btn-2", text: "Omitir o Cofre", onClick: () => fim(false) }),
          el("button", { type: "button", class: "an-btn", text: "Incluir o Cofre", onClick: () => fim(true) })
        )
      )
    );
    dialog.addEventListener("cancel", (e) => (e.preventDefault(), fim(null)));
    document.body.append(dialog);
    dialog.showModal();
  });
}

function nomeMembro() {
  return perfil?.nome || getDisplayName(usuario, getState().profile);
}

function montarMarkdown(comCofre) {
  const hoje = new Date().toLocaleDateString("pt-BR");
  const linhas = [`# Caderno de Fricção · Convertendo Crente`, ``, `${nomeMembro()} · exportado em ${hoje}`, ``];
  const grupos = gruposCaderno();
  if (!grupos.size) linhas.push(`_Ainda sem reflexões registradas._`, ``);
  for (const [slug, itens] of grupos) {
    linhas.push(`## ${tituloDe(slug)}`, ``);
    for (const r of itens) linhas.push(`### ${r.lente || r.caixa_id}`, ``, String(r.texto).trim(), ``, `_Atualizado em ${dataCurta(r.updated_at)}_`, ``);
  }
  if (comCofre) {
    const passos = progresso?.protocolo_passos || {};
    linhas.push(`## Cofre da Convicção em Exame (privado)`, ``, ...String(sensiveis.conviccao_em_exame).trim().split("\n").map((l) => `> ${l}`), ``);
    linhas.push(`Protocolo de 5 Passos + Hipótese Concorrente: ${PROTOCOLO.filter((x) => passos[x.k]).length}/6`, ``);
    PROTOCOLO.forEach((x, i) => linhas.push(`- [${passos[x.k] ? "x" : " "}] ${i + 1}. ${x.t}`));
    linhas.push(``, `Manter, restringir ou mudar: as três saídas valem o mesmo.`, ``);
  }
  linhas.push(`---`, `Exportado de convertendocrente.com.br · este arquivo é seu.`);
  return linhas.join("\n");
}

function montarImpressao(comCofre) {
  const grupos = gruposCaderno();
  const box = el(
    "div",
    { class: "pf-print" },
    el("p", { class: "pf-print-kicker", text: "Convertendo Crente" }),
    el("h1", { text: "Caderno de Fricção" }),
    el("p", { class: "pf-print-meta", text: `${nomeMembro()} · ${new Date().toLocaleDateString("pt-BR")}` })
  );
  if (!grupos.size) box.append(el("p", { text: "Ainda sem reflexões registradas." }));
  for (const [slug, itens] of grupos) {
    box.append(el("h2", { text: tituloDe(slug) }));
    for (const r of itens)
      box.append(el("section", { class: "pf-print-item" }, el("h3", { text: r.lente || r.caixa_id }), el("p", { text: r.texto }), el("small", { text: `Atualizado em ${dataCurta(r.updated_at)}` })));
  }
  if (comCofre) {
    const passos = progresso?.protocolo_passos || {};
    box.append(
      el("h2", { text: "Cofre da Convicção em Exame (privado)" }),
      el("blockquote", { text: sensiveis.conviccao_em_exame }),
      el("p", { text: `Protocolo de 5 Passos + Hipótese Concorrente: ${PROTOCOLO.filter((x) => passos[x.k]).length}/6` }),
      el("ul", {}, ...PROTOCOLO.map((x, i) => el("li", { text: `${passos[x.k] ? "☑" : "☐"} ${i + 1}. ${x.t}` }))),
      el("p", { text: "Manter, restringir ou mudar: as três saídas valem o mesmo." })
    );
  }
  return box;
}

async function exportar(tipo) {
  tocar("abrir");
  const comCofre = await perguntarCofre();
  if (comCofre === null) return;
  if (tipo === "md") {
    const blob = new Blob([montarMarkdown(comCofre)], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = el("a", { href: url, download: `caderno-de-friccao-${new Date().toISOString().slice(0, 10)}.md` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return;
  }
  document.querySelector(".pf-print")?.remove();
  const box = montarImpressao(comCofre);
  document.body.append(box);
  document.documentElement.classList.add("pf-imprimindo");
  const limpar = () => {
    document.documentElement.classList.remove("pf-imprimindo");
    box.remove();
    removeEventListener("afterprint", limpar);
  };
  addEventListener("afterprint", limpar);
  setTimeout(() => window.print(), 60);
}

/* ---------- Minhas contribuições no Mural (discreto: revisar e apagar) ---------- */
function cardMinhasMural() {
  const c = card("pf-mural");
  desenharMinhasMural(c);
  return c;
}

function desenharMinhasMural(c) {
  const tagT = (v) => MURAL_TAGS.find((t) => t.v === v)?.t || v;
  const cab = [
    el("p", { class: "pf-rotulo", text: "Mural da Turma" }),
    el("h3", { text: "Minhas contribuições no Mural" }),
    el("p", { text: "O que você publicou no Mural da sua turma. Você pode reler, voltar ao conteúdo ou apagar quando quiser." }),
  ];
  if (!meusPosts.length) {
    c.replaceChildren(...cab, el("p", { class: "pf-caderno-vazio", text: "Você ainda não publicou no Mural. Ele fica embaixo de cada análise, logo depois da microcalibração." }));
    return;
  }
  const lista = el(
    "ol",
    { class: "pf-linha-tempo" },
    ...meusPosts.map((p) => {
      const msg = el("p", { class: "an-erro", role: "status" });
      const apagar = el("button", {
        type: "button",
        class: "pf-mini-bt",
        text: "Apagar",
        onClick: async () => {
          if (apagar.dataset.confirmar !== "1") {
            apagar.dataset.confirmar = "1";
            apagar.textContent = p.parent_id ? "Confirmar: apagar" : "Confirmar: apagar (e as respostas)";
            return;
          }
          apagar.disabled = true;
          const { error } = await getClient().from("mural_posts").delete().eq("id", p.id).eq("user_id", usuario.id);
          if (error) {
            apagar.disabled = false;
            msg.textContent = traduzirErro(error);
            return;
          }
          tocar("apagar");
          meusPosts = meusPosts.filter((x) => x.id !== p.id && x.parent_id !== p.id);
          desenharMinhasMural(c);
        },
      });
      return el(
        "li",
        {},
        el("strong", { text: [tagT(p.tag), p.parent_id ? "resposta" : "", p.destaque_pauta ? "Pauta da Turma" : "", p.oculto_moderacao ? "oculto pela moderação" : ""].filter(Boolean).join(" · ") }),
        el("p", { class: "pf-caderno-texto", text: p.texto }),
        el("small", { text: `${tituloDe(p.conteudo_slug)} · ${dataCurta(p.created_at)}` }),
        el("div", { class: "pf-mini-acoes" }, el("a", { class: "link-seta", href: `conteudos.html#ler=${encodeURIComponent(p.conteudo_slug)}`, text: "Ver no conteúdo" }), apagar),
        msg
      );
    })
  );
  c.replaceChildren(...cab, lista);
}

/* ---------- 7. Selos + rodapé LGPD ---------- */
function cardSelos() {
  const feitos = PROTOCOLO.filter((p) => progresso?.protocolo_passos?.[p.k]).length;
  const ativos = {
    anamnese: true,
    debate: false,
    protocolo: feitos === 6,
    reavaliacao: Boolean(ciclo?.desfecho_conviccao),
    calibracao: Boolean(calibracao),
    investigacao: meusPosts.some((p) => p.parent_id),
    pauta: meusPosts.some((p) => p.destaque_pauta),
  };
  return card(
    "",
    el("p", { class: "pf-rotulo", text: "Selos da sua jornada" }),
    el("p", { text: "Sem comparação com ninguém: cada selo marca um passo seu contra o seu próprio ponto de partida." }),
    el(
      "div",
      { class: "pf-selos" },
      ...SELOS.map((s) => {
        const icone = el("span", { class: "pf-selo-icone", "aria-hidden": "true" });
        icone.innerHTML = ativos[s.k] ? IC.selo : IC.cadeado;
        return el(
          "div",
          { class: `pf-selo${ativos[s.k] ? " ativo" : ""}`, "data-selo": s.k, "aria-label": `${s.t}: ${ativos[s.k] ? "conquistado" : "ainda trancado"}` },
          icone,
          el("strong", { text: s.t }),
          el("small", { text: s.d })
        );
      })
    )
  );
}

function rodapeLgpd() {
  const dialog = el("dialog", { class: "pf-dialog", "aria-labelledby": "pf-apagar-t" });
  const status = el("p", { class: "an-erro", role: "status" });
  const sim = el("button", { type: "button", class: "btn-apagar-sim", text: "Apagar agora" });
  const nao = el("button", { type: "button", class: "an-btn-2", text: "Cancelar", onClick: () => dialog.close() });
  dialog.append(
    el(
      "div",
      { class: "pf-dialog-corpo" },
      el("h2", { id: "pf-apagar-t", text: "Apagar seus dados pessoais da Área de Membros?" }),
      el("p", { text: "Isso apaga de vez: as respostas da Trajetória pessoal (Bloco A), a convicção do seu Cofre, todas as reflexões do seu Caderno de Fricção, as suas microcalibrações semanais e tudo o que você publicou ou reagiu no Mural da Turma (respostas de colegas às suas publicações também saem). Se quiser guardar uma cópia, exporte o Caderno antes." }),
      el("p", { text: "Sua conta, seu acesso, a régua da sua anamnese e seu checklist continuam." }),
      status,
      el("div", { class: "pf-dialog-acoes" }, nao, sim)
    )
  );
  sim.addEventListener("click", async () => {
    sim.disabled = true;
    status.textContent = "";
    const client = getClient();
    const [a, b, cl, mr] = await Promise.all([
      client.from("anamnese_dados_sensiveis").delete().eq("user_id", usuario.id),
      client.from("caderno_friccao").delete().eq("user_id", usuario.id),
      client.from("calibracoes").delete().eq("user_id", usuario.id),
      client.from("mural_reacoes").delete().eq("user_id", usuario.id),
    ]);
    if (!cl.error) calibracao = null;
    const mp = await client.from("mural_posts").delete().eq("user_id", usuario.id);
    if (!mp.error) meusPosts = [];
    const mural = document.querySelector(".pf-mural");
    if (mural) desenharMinhasMural(mural);
    sim.disabled = false;
    if (!a.error) sensiveis = null;
    if (!b.error) caderno = [];
    const cad = document.querySelector(".pf-caderno");
    if (cad) desenharCaderno(cad);
    const error = a.error || b.error || cl.error || mr.error || mp.error;
    if (error) {
      const cofre = document.querySelector(".pf-cofre");
      if (cofre && !a.error) desenharCofre(cofre);
      status.textContent = traduzirErro(error);
      return;
    }
    tocar("apagar");
    dialog.close();
    const cofre = document.querySelector(".pf-cofre");
    if (cofre) desenharCofre(cofre);
    aviso.textContent = "Pronto: seus dados sensíveis, o seu Caderno, as suas calibrações e o que você publicou no Mural foram apagados. Sua conta continua ativa. Recarregue a página para ver o perfil atualizado.";
  });
  document.body.append(dialog);
  const aviso = el("p", { role: "status", "aria-live": "polite" });
  return el(
    "footer",
    { class: "pf-lgpd", "aria-labelledby": "pf-lgpd-t" },
    el("h2", { id: "pf-lgpd-t", text: "Privacidade & LGPD" }),
    el("p", { text: "Suas respostas são suas: ninguém da comunidade vê o seu dossiê. O planejamento das pautas usa só contagens anônimas da turma." }),
    el("button", { type: "button", class: "btn-apagar", text: "Apagar meus dados (Bloco A, Convicção, Caderno, calibrações e Mural)", onClick: () => (tocar("trava"), dialog.showModal()) }),
    aviso,
    el("p", {}, el("a", { href: "privacidade.html", style: "color:var(--texto-2)", text: "Política de privacidade" })),
    // Só para admin: atalho de teste para passar pela anamnese de novo (as respostas novas substituem as do Ciclo 1).
    getState().role === "admin"
      ? el(
          "div",
          { class: "pf-admin-teste" },
          el("p", { text: "Modo de teste (só admin): refaça a anamnese para ver o fluxo de novo. As respostas novas substituem as atuais." }),
          el("a", { class: "an-btn-2", href: "anamnese.html?refazer=1", text: "Refazer anamnese" })
        )
      : null
  );
}

/* ---------- início ---------- */
function estado(texto, tipo = "", ...extra) {
  const p = el("p", { class: "dossie-msg", text: texto });
  if (tipo) p.dataset.tipo = tipo;
  raiz.replaceChildren(p, ...extra);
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
  const client = getClient();
  const [p, c, s, g, k, t, cb, mp] = await Promise.all([
    client.from("perfis_membros").select("*").eq("user_id", usuario.id).maybeSingle(),
    client.from("anamnese_ciclos").select("*").eq("user_id", usuario.id).eq("ciclo_num", 1).maybeSingle(),
    client.from("anamnese_dados_sensiveis").select("*").eq("user_id", usuario.id).maybeSingle(),
    client.from("progresso_conteudos").select("*").eq("user_id", usuario.id).eq("conteudo_slug", SLUG_COFRE).maybeSingle(),
    client.from("caderno_friccao").select("*").eq("user_id", usuario.id).order("updated_at", { ascending: false }),
    client.from("conteudos").select("slug,titulo"),
    client.from("calibracoes").select("*").eq("user_id", usuario.id).order("updated_at", { ascending: false }).limit(1),
    client.from("mural_posts").select("id,parent_id,conteudo_slug,tag,texto,destaque_pauta,oculto_moderacao,created_at").eq("user_id", usuario.id).order("created_at", { ascending: false }),
  ]);
  if (p.error) return estado(`Não deu para abrir o seu dossiê agora. ${traduzirErro(p.error)}`, "erro");
  perfil = p.data;
  ciclo = c.data;
  sensiveis = s.data;
  progresso = g.data;
  caderno = k.error ? [] : k.data || [];
  calibracao = cb.error ? null : (cb.data || [])[0] || null;
  meusPosts = mp.error ? [] : mp.data || [];
  titulos = new Map((t.data || []).map((x) => [x.slug, x.titulo]));
  if (!perfil || !(perfil.anamnese_ciclo_atual >= 1) || !ciclo) {
    try {
      sessionStorage.removeItem(CHAVE_ADIADA);
    } catch (_) {}
    location.replace("anamnese.html");
    return;
  }
  const turma = perfil.turma || (await buscarTurma(usuario, st.profile));
  guardarLocal({ ciclo: perfil.anamnese_ciclo_atual, turma: turma || "" });
  try {
    revelarLente = sessionStorage.getItem("cc-membros-perfil-novo") === "1";
    sessionStorage.removeItem("cc-membros-perfil-novo");
  } catch (_) {}

  cardIdx = 0;
  raiz.replaceChildren(
    hero(turma),
    cardLente(),
    el("div", { class: "pf-grade" }, cardProximoPasso(), cardRegua(), cardEspelho(), cardCofre(), cardCaderno(), cardMinhasMural(), cardSelos()),
    rodapeLgpd()
  );
})();
