// Tour guiado da Área de Membros, em duas camadas. Só front-end: nada aqui lê ou grava no banco.
//   1) Mapa geral, o Ato 1 (intro): 7 passos, para quem ainda não concluiu a Anamnese.
//   2) Guias de sala (biblioteca, agora, perfil, regua, cofre): abrem uma vez, na 1ª visita real a cada sala,
//      e voltam pelo botão "? Como funciona".
// A prévia da Vitrine Embaçada (js/vitrine-perfil.js) é um balão solto: não grava nada nem conta como guia visto.
// O visto fica neste aparelho, por conta: fruto_tour_<guia>_v1_<userId>. Para testar na hora: ?tour=<guia>.
//
// A tela do tour é um <dialog> modal: o navegador deixa o resto da página inerte e, ao fechar, devolve tudo
// (cliques, foco e rolagem) sozinho. Todo passo tem ×, ESC funciona sempre e qualquer erro encerra o tour.

import { getState } from "./auth.js";
import { calmo, CHAVE_ADIADA } from "./perfil-dados.js";
import { seloVerificado } from "./icones-3d.js";
import { botaoSom } from "./sons.js";
import { tocarMusicaDoTour } from "./musica-fundo.js";
import { somBento, somAba, somAcao, somConquista } from "./ui-sons.js";

/* ---------- O que já foi visto ---------- */
const GUIAS = ["intro", "biblioteca", "agora", "perfil", "regua", "cofre"];
// O prefixo fruto_tour_ é desviado no modo "Ver como membro novo" (js/modo-membro-novo.js): não trocar.
const chaveSemConta = (guia) => `fruto_tour_${guia}_v1`;
function chaveDe(guia) {
  const uid = getState().user?.id;
  const solta = chaveSemConta(guia);
  if (!uid) return solta;
  // Chave sem conta (versões até a v76, ou gravada antes de a conta carregar): passa para quem está logado agora.
  const chave = `${solta}_${uid}`;
  const antiga = localStorage.getItem(solta);
  if (antiga) {
    if (!localStorage.getItem(chave)) localStorage.setItem(chave, antiga);
    localStorage.removeItem(solta);
  }
  return chave;
}
export function tourVisto(guia) {
  try {
    return Boolean(localStorage.getItem(chaveDe(guia)));
  } catch (_) {
    return false;
  }
}
function marcarVisto(guia) {
  try {
    localStorage.setItem(chaveDe(guia), new Date().toISOString());
  } catch (_) {}
}

/** Nome do guia pedido no ?tour= do endereço, ou null. */
export function tourPedido() {
  const t = new URLSearchParams(location.search).get("tour");
  return GUIAS.includes(t) ? t : null;
}
// Tira o ?tour= do endereço ao encerrar: recarregar a página não repete o tour.
function limparPedido() {
  const u = new URL(location.href);
  if (!u.searchParams.has("tour")) return;
  u.searchParams.delete("tour");
  history.replaceState(history.state, "", u.pathname + u.search + u.hash);
}

/* ---------- Textos (escritos pelo dono da página: não reescrever) ---------- */
// alvo: um seletor, ou uma lista em ordem de preferência; sem alvo visível, o balão vai para o centro.
// sala: a cor do balão (css/tour-onboarding.css). Nos guias, vale a do guia.
const TRACO = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;
const aba = (id) => `.app-tabs a[data-destino="${id}"]`;

const PASSOS = {
  intro: [
    {
      kicker: "Passo 1/7 · Bem-vindo ao fRuto",
      titulo: "Aqui você não assiste passivamente. Você testa o próprio critério.",
      texto: "Em 30 segundos, veja como os 5 espaços do app se conectam e como desbloquear seu Perfil completo e o Selo de Verificado.",
      cta: "Ver o mapa",
      somDoCta: somAcao,
    },
    {
      alvo: aba("acervo"),
      sala: "biblioteca",
      kicker: "Passo 2/7 · Onde começa",
      titulo: "Biblioteca: fricção sem spoiler",
      texto: "Aqui ficam os debates em vídeo, guias e áudios. Antes da conclusão, o app pausa para você testar sua própria leitura no escuro — e tudo que você anotar vai direto para o Cofre.",
    },
    {
      alvo: aba("cofre"),
      sala: "cofre",
      kicker: "Passo 3/7 · Memória privada",
      titulo: "Caderno & Cofre: travas contra o autoengano",
      texto: "O cérebro adora fingir que \"sempre pensou assim\". Aqui ficam suas anotações dos debates, os atritos reais do seu dia e o Cofre com uma convicção sua trancada — só você vê, para comparar o Dia 1 com o que sustenta depois.",
    },
    {
      alvo: aba("regua"),
      sala: "regua",
      kicker: "Passo 4/7 · Evolução",
      titulo: "Régua: espelho, não nota escolar",
      texto: "Sem ranking nem competição. Acompanha 5 critérios de análise, sua constância nas 12 semanas, Selos de prática e desafios curtos de escrita (Expedições).",
    },
    {
      alvo: aba("agora"),
      sala: "agora",
      kicker: "Passo 5/7 · Conexões",
      titulo: "Ágora: quem combina com a sua cabeça",
      texto: "Descubra quem pensa como você, ou o oposto, e quem desperta a sua curiosidade. Ative o seu card para aparecer, puxar um fio de conversa, indicar livros, filmes, músicas e podcasts, e marcar Afinidade em segredo. Se for mútua, aparece para os dois e abre os contatos que cada um liberou: pode virar conversa, parceria ou amizade. Na Mesa Aberta, peça ou ofereça algo por 7 dias. Sem card, você só observa.",
    },
    {
      alvo: aba("perfil"),
      sala: "perfil",
      kicker: "Passo 6/7 · A engrenagem",
      titulo: "Perfil: onde tudo se conecta",
      texto: "Debater na Biblioteca gera Sementes (seu voto nos próximos temas), a constância move seu Ciclo de 90 dias, os marcos destravam Selos e revisar certezas avança o Protocolo.",
    },
    {
      climax: true,
      kicker: "Passo 7/7 · Seu ponto de partida",
      titulo: "Falta só calibrar a sua Lente.",
      texto: "A Anamnese do Ciclo 1 leva cerca de 3 minutos. Ela cruza como você se avalia com a sua leitura na prática e desbloqueia o app por inteiro:",
      chips: [
        [seloVerificado, "Selo de Membro Verificado no seu Perfil"],
        [() => TRACO('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>'), "Sua Lente (1 de 12 filósofos à mesa)"],
        [() => TRACO('<path d="M4 5h10v7H8.5L5.5 14.5V12H4z"/><path d="M14 9h6v7h-1.5v2.5L16 16h-4v-3"/>'), "Seu Contraponto de treino"],
        [() => TRACO('<rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'), "Cofre, Régua e seu Card na Ágora"],
      ],
      cta: "Iniciar minha Anamnese",
      somDoCta: somAcao,
      saida: "Explorar primeiro",
      // Quem já fez a Anamnese só revê o mapa.
      comAnamnese: { cta: "Entendi, voltar ao app", semSeta: true, saida: null },
    },
  ],
  biblioteca: [
    {
      alvo: ".capa",
      mira: "[data-bib-sementes]",
      kicker: "1/4 · Biblioteca",
      titulo: "Estudo ativo que vira voto",
      texto: "Tudo começa aqui. Participar dos debates e contribuir no Mural gera Sementes — e você usa essas Sementes para votar nos próximos temas da comunidade.",
    },
    {
      alvo: ".bib-abas",
      kicker: "2/4 · Formatos",
      titulo: "Análises e Guias no seu ritmo",
      texto: "Em \"Análises\" ficam os debates comentados e o Clube do Livro. Em \"Guias & Áudio\" você encontra materiais de apoio e audiobooks.",
    },
    {
      alvo: "[data-lista-analises]",
      kicker: "3/4 · Na prática",
      titulo: "Pausas para pensar — e nada se perde",
      texto: "Abra qualquer debate para assistir por capítulos. O que você anotar durante a leitura vai automaticamente para o seu Cofre, e sua leitura atual pode aparecer no seu card na Ágora.",
    },
    {
      alvo: "#pautas",
      kicker: "4/4 · Decisão",
      titulo: "Você ajuda a pautar a turma",
      texto: "Quando há votação aberta, use suas Sementes aqui para decidir o próximo tema. Agora é escolher um conteúdo e começar.",
      cta: "Explorar a Biblioteca",
    },
  ],
  agora: [
    {
      alvo: ".ag-lentes",
      kicker: "1/4 · Lentes",
      titulo: "Conheça pessoas pelo jeito de pensar",
      texto: "Deslize pelos 12 filósofos para ver quem pensa parecido — ou no extremo oposto do seu. Cada lente também traz uma pergunta para puxar conversa.",
    },
    {
      // Pares e Quórum só aparecem para quem já ativou o card.
      alvo: [".ag-pares", ".ag-quorum", '.ag-seg [data-aba="lentes"]'],
      kicker: "2/4 · Pares & Cidade",
      titulo: "Sugestões semanais e encontro real",
      texto: "Aqui ficam seus Pares da Semana (curadoria automática) e o Quórum da sua cidade — com 1 toque em \"Topo\", você sinaliza se quer encontro presencial.",
    },
    {
      alvo: '.ag-seg [data-aba="mesa"]',
      kicker: "3/4 · Mesa Aberta",
      titulo: "Pedidos e ofertas de 7 dias",
      texto: "Quer trocar ideia de trabalho, propor um debate ou marcar um café? Publique na Mesa Aberta. Os avisos expiram em 7 dias para o mural continuar sempre vivo.",
    },
    {
      alvo: ".ag-topo-bt.destaque",
      kicker: "4/4 · Seu Card",
      titulo: "Privacidade no seu controle",
      texto: "Faça a Anamnese para descobrir sua Lente e ativar o seu card.",
      cta: "Explorar a Ágora",
      comAnamnese: {
        texto: "Você pode só observar ou ativar seu card em segundos (ele puxa sua Lente do Perfil e o que você lê na Biblioteca). Marque Afinidade privada, puxe um Fio ou indique livros e músicas — seus contatos só abrem quando os dois topam.",
      },
    },
  ],
  perfil: [
    {
      alvo: ".pf-topo",
      mira: ".pf-verificado",
      revelaSelo: true,
      kicker: "1/4 · Conquista desbloqueada",
      titulo: "Você ganhou seu Selo de Verificado",
      texto: "Ele marca que você calibrou sua lente no Ciclo 1. A partir daqui, este painel acompanha sua evolução e libera seu card completo na Ágora.",
    },
    {
      alvo: ".pf-palco",
      kicker: "2/4 · Sua Lente",
      titulo: "Sua Lente entrou na mesa",
      texto: "Interaja com o filósofo, ouça a frase ou gere seu Card para Stories. Logo abaixo, o seu Contraponto já deixou uma provocação — se responder, o texto fica salvo no seu Cofre. No vaso ao lado, praticar hoje libera a rega de amanhã, até o fruto nas 90 regas.",
    },
    {
      alvo: ".pf-bento",
      kicker: "3/4 · Painel rápido",
      titulo: "4 frentes, cada uma no seu ritmo",
      texto: "O contorno mede cada frente com seu próprio critério (em Sementes, conta as ganhas na semana até 10). Toque em qualquer quadrado para ir direto à sala correspondente.",
    },
    {
      alvo: ".pf-passo",
      kicker: "4/4 · Bússola",
      titulo: "Nunca fique perdido",
      texto: "Sempre que abrir o app sem saber por onde seguir, este bloco aponta o passo mais relevante do momento.",
      cta: "Começar agora",
      ctaDourado: true,
      somDoCta: somConquista,
    },
  ],
  regua: [
    {
      alvo: ".pf-cadencia-card",
      kicker: "1/4 · Constância",
      titulo: "Ritmo real nas 12 semanas",
      texto: "Acompanha sua presença ao longo do ciclo sem punição boba — o objetivo é enxergar sua constância de verdade.",
    },
    {
      alvo: ".pf-regua-card",
      kicker: "2/4 · Os 5 Critérios",
      titulo: "Seu espelho de raciocínio",
      texto: "Compara sua entrada na Anamnese com suas práticas recentes na Biblioteca. Toque em qualquer critério para ver o que ele avalia.",
    },
    {
      alvo: [".pf-estagio-card", ".pf-selos-card"],
      kicker: "3/4 · Marcos",
      titulo: "Estágio e Selos de prática",
      texto: "Conforme você debate na Biblioteca, usa o Cofre e conclui desafios, seu estágio avança e seus selos acendem — refletindo também no Perfil e na Ágora.",
    },
    {
      alvo: '[data-slot="expedicoes-friccao"]',
      kicker: "4/4 · Prática",
      titulo: "Expedições de Fricção",
      texto: "Desafios curtos de escrita para treinar o olhar crítico. Cada expedição concluída vai para o seu Caderno (no Cofre) e rende +3 Sementes para votar na Biblioteca.",
      cta: "Entendi a Régua",
    },
  ],
  cofre: [
    {
      alvo: ".pf-cofre",
      kicker: "1/3 · Convicção em Exame",
      titulo: "100% privado — só você enxerga",
      texto: "Guarde aqui uma certeza forte que quer colocar à prova (ela fica borrada até você tocar em Revelar) para comparar no fim do ciclo o que manteve, restringiu ou mudou.",
    },
    {
      alvo: ".pf-protocolo",
      kicker: "2/3 · Protocolo",
      titulo: "6 passos para revisar sem pressa",
      texto: "Marque os passos no seu ritmo para testar sua tese com calma. Cada avanço atualiza automaticamente sua Régua e o seu Perfil.",
    },
    {
      alvo: ".pf-caderno",
      kicker: "3/3 · Caderno",
      titulo: "Tudo que você pensou, reunido",
      texto: "O Caderno junta automaticamente suas reflexões da Biblioteca, respostas ao Contraponto e Expedições da Régua — e também deixa você registrar um \"Atrito do dia\" quando seu critério for testado na vida real. Tudo privado e pronto para reler ou exportar em PDF.",
      cta: "Entendi o Cofre",
    },
  ],
};
const REVER_MAPA = "Rever o mapa geral do app";
const AVISO_COMO = "Você pode rever como esta sala funciona aqui";

function passosDe(ato, anamnese) {
  return PASSOS[ato].map((p, i, todos) => ({
    sala: ato === "intro" ? "geral" : ato,
    semSeta: ato !== "intro" && i === todos.length - 1,
    ...p,
    ...(anamnese ? p.comAnamnese : null),
  }));
}

/* ---------- utilitários ---------- */
function el(tag, classe, attrs = {}) {
  const n = document.createElement(tag);
  if (classe) n.className = classe;
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}
const limitar = (v, min, max) => Math.max(min, Math.min(max, v));
const visivel = (n) => {
  const r = n?.getBoundingClientRect();
  return Boolean(r && r.width && r.height);
};
/** O primeiro alvo visível, na ordem de preferência. */
const achar = (seletores) => {
  for (const s of [seletores].flat()) {
    const n = s ? document.querySelector(s) : null;
    if (visivel(n)) return n;
  }
  return null;
};
// Sem nenhum toque na página o navegador segura o áudio, e o som sairia atrasado, junto com o do primeiro botão.
const audioLiberado = () => navigator.userActivation?.hasBeenActive ?? true;

// A tela está livre para o tour? (sem vídeo da Lente, sem outra janela aberta, sem ninguém escrevendo)
const telaLivre = () =>
  !document.hidden &&
  !document.querySelector("dialog[open],.abertura-app,.nz-revela,.pf-chegando,.sf-festa") &&
  !document.activeElement?.matches("input,textarea,select");

// Um agendamento por vez: o novo cancela o anterior, e abrir qualquer guia cancela o que estava na fila.
let naFila = 0;
export function cancelarAgendado() {
  clearTimeout(naFila);
  naFila = 0;
}
/** Espera `atraso` ms e a tela ficar livre. Se `vale()` ainda for verdade nessa hora, chama `abrir`. */
export function agendarTour(abrir, { atraso = 500, vale = () => true } = {}) {
  cancelarAgendado();
  const tentar = () => {
    naFila = 0;
    if (!vale()) return;
    if (!aberto && telaLivre()) abrir();
    else naFila = setTimeout(tentar, 300);
  };
  naFila = setTimeout(tentar, atraso);
}

/* ---------- motor ---------- */
const MARGEM = 12; // respiro do balão até a borda útil da tela
const FOLGA = 6; // respiro da moldura em volta do alvo
const VAO = 14; // espaço entre a moldura e o balão (onde fica a seta)
let aberto = false;

/**
 * Abre o mapa geral ("intro") ou um guia de sala.
 * @param {string} ato um dos GUIAS
 * @param {object} o
 * @param {boolean} [o.anamnese]    a pessoa já concluiu a Anamnese? Muda o fim do mapa e o do guia da Ágora
 * @param {Function} [o.aoConcluir] CTA do último passo
 * @param {Function} [o.aoSair]     Pular, ×, ESC ou "Explorar primeiro"; recebe true se a saída foi no último passo
 * @param {Function} [o.aoRever]    "Rever o mapa geral do app", no último passo dos guias de sala
 * @returns {boolean} false se não deu para abrir (navegador antigo ou outro tour já na tela)
 */
export function abrirTour(ato, o = {}) {
  return abrirBalao(ato, passosDe(ato, o.anamnese), o);
}

/**
 * O mapa geral com o destino certo de cada saída, igual em todas as páginas.
 * Sem Anamnese: o botão final e o "Pular" no meio levam a ela; só a saída no último passo adia (nesta sessão).
 * Com Anamnese: só revê e volta para onde estava.
 * @param {Function} [o.aoFicar] a pessoa continua no app
 * @param {boolean} [o.trocar]   não deixa esta página no histórico ao ir para a Anamnese
 */
export function abrirMapa({ anamnese, aoFicar, trocar = false }) {
  return abrirTour("intro", {
    anamnese,
    aoConcluir: () => {
      if (anamnese) return aoFicar?.();
      setTimeout(() => (trocar ? location.replace("anamnese.html") : (location.href = "anamnese.html")), 180); // o som do botão termina antes
    },
    aoSair: (noFim) => {
      if (!anamnese && !noFim) return location.replace("anamnese.html");
      if (!anamnese) {
        try {
          sessionStorage.setItem(CHAVE_ADIADA, "1"); // igual ao "Fazer depois" da Anamnese
        } catch (_) {}
      }
      aoFicar?.();
    },
  });
}

/** Balão único da Vitrine Embaçada: o papel da sala, com o texto dela no mapa geral. Não grava nada. */
export function abrirPrevia(sala, { alvo, aoCalibrar }) {
  const kicker = { perfil: "Perfil", regua: "Régua", cofre: "Cofre" }[sala];
  return abrirBalao(null, [{ ...PASSOS.intro.find((p) => p.sala === sala), alvo, kicker, cta: "Calibrar minha Lente", saida: "Fechar", somDoCta: somAcao }], { aoConcluir: aoCalibrar });
}

function abrirBalao(ato, passos, { anamnese, aoConcluir, aoSair, aoRever }) {
  if (aberto || typeof HTMLDialogElement === "undefined") return false;
  cancelarAgendado();
  const rolagemInicial = scrollY;
  let fim = false; // este balão já encerrou (outro pode estar aberto no lugar dele)
  let n = -1;
  let alvo = null;
  let pronto = false; // o balão deste passo já está na tela
  let quadro = 0;
  let medida = "";
  let conquistaPendente = false;
  let pararMusica = null; // só o Ato 1 tem música

  const tela = el("dialog", "tour", { "aria-labelledby": "tour-titulo", "aria-describedby": "tour-texto" });
  const seguro = el("i", "tour-seguro", { "aria-hidden": "true" }); // mede a tela sem o notch e a área segura
  const luz = el("div", "tour-luz", { "aria-hidden": "true" });
  const balao = el("div", "tour-balao");
  balao.innerHTML =
    '<span class="tour-seta" aria-hidden="true"></span>' +
    '<div class="tour-corpo">' +
    '<div class="tour-mascote-slot" aria-hidden="true"></div>' +
    '<div class="tour-topo"><p class="tour-kicker"></p><button type="button" class="tour-fechar" aria-label="Fechar o guia">×</button></div>' +
    '<h2 class="tour-titulo" id="tour-titulo" tabindex="-1"></h2>' +
    '<p class="tour-texto" id="tour-texto"></p>' +
    '<ul class="tour-chips" hidden></ul>' +
    '<div class="tour-pontos" role="img"></div>' +
    '<div class="tour-acoes">' +
    '<button type="button" class="tour-bt tour-voltar">Voltar</button>' +
    '<button type="button" class="tour-bt tour-seguir"></button>' +
    '<button type="button" class="tour-pular"></button>' +
    '<button type="button" class="tour-rever" hidden></button>' +
    "</div></div>";
  const $ = (s) => balao.querySelector(s);
  const corpo = $(".tour-corpo");
  const pontos = $(".tour-pontos");
  if (ato === "intro") $(".tour-fechar").before(botaoSom()); // a página atrás está inerte: o Som precisa estar aqui
  passos.forEach(() => pontos.append(el("i")));
  pontos.hidden = passos.length < 2;
  $(".tour-rever").textContent = REVER_MAPA;
  tela.append(seguro, luz, balao);

  // Área útil: sem notch, sem área segura e, no celular, sem a barra de abas.
  function area() {
    const s = seguro.getBoundingClientRect();
    const barra = innerWidth < 900 ? achar(".app-tabs") : null;
    const fim = barra ? Math.min(s.bottom, barra.getBoundingClientRect().top) : s.bottom;
    return { topo: s.top + MARGEM, base: fim - MARGEM, esq: s.left + MARGEM, dir: s.right - MARGEM };
  }

  // Moldura em volta do alvo e balão acima ou abaixo dela. null = tela baixa demais: o balão vai para o centro.
  function encaixar(a, alt) {
    const r = alvo.getBoundingClientRect();
    const fim = alvo.closest(".app-tabs") ? innerHeight - 4 : a.base + MARGEM - 4; // só o tour das abas entra na barra
    let t = Math.max(4, r.top - FOLGA);
    let b = Math.min(fim, r.bottom + FOLGA);
    const embaixo = a.base - (b + VAO);
    const emCima = t - VAO - a.topo;
    // Bloco alto demais para os dois lados: o balão fica embaixo, para o título do bloco continuar à vista.
    const sobra = a.base - alt - VAO - t;
    const abaixo = embaixo >= alt || (emCima < alt && (sobra >= 120 || embaixo >= emCima));
    const topo = abaixo ? Math.min(b + VAO, a.base - alt) : Math.max(a.topo, t - VAO - alt);
    // Alvo maior que a sobra: a moldura encolhe, o balão nunca cobre.
    if (abaixo) b = Math.min(b, topo - VAO);
    else t = Math.max(t, topo + alt + VAO);
    if (b - t < 44) return null;
    return { t, b, topo, abaixo, e: Math.max(4, r.left - FOLGA), d: Math.min(innerWidth - 4, r.right + FOLGA) };
  }

  function posicionar() {
    const a = area();
    corpo.style.maxHeight = `${Math.max(160, a.base - a.topo)}px`;
    const larg = balao.offsetWidth;
    const alt = balao.offsetHeight;
    let topo, esq;
    const caixa = alvo && encaixar(a, alt);
    if (!caixa) {
      esq = (innerWidth - larg) / 2;
      topo = a.topo + Math.max(0, (a.base - a.topo - alt) / 2);
      balao.dataset.lado = "centro";
      luz.classList.add("fechada");
      Object.assign(luz.style, { top: `${topo + alt / 2}px`, left: `${innerWidth / 2}px`, width: "0px", height: "0px", borderRadius: "24px" });
    } else {
      const { t, b, e, d, abaixo } = caixa;
      topo = caixa.topo;
      const m = (achar(passos[n].mira) || alvo).getBoundingClientRect();
      const centro = m.left + m.width / 2;
      esq = limitar(centro - larg / 2, a.esq, Math.max(a.esq, a.dir - larg));
      balao.dataset.lado = abaixo ? "abaixo" : "acima";
      balao.style.setProperty("--seta", `${limitar(centro - esq, 24, larg - 24)}px`);
      const raio = parseFloat(getComputedStyle(alvo).borderTopLeftRadius) || 12;
      luz.classList.remove("fechada");
      Object.assign(luz.style, { top: `${t}px`, left: `${e}px`, width: `${d - e}px`, height: `${b - t}px`, borderRadius: `${raio + FOLGA}px` });
    }
    Object.assign(balao.style, { top: `${topo}px`, left: `${esq}px` });
  }

  // Leva o alvo para a tela, deixando lugar para o balão, e espera a rolagem parar.
  async function trazer() {
    if (!alvo || alvo.closest(".app-tabs")) return;
    const a = area();
    corpo.style.maxHeight = `${Math.max(160, a.base - a.topo)}px`;
    // A barra de abas do Perfil gruda no topo e passaria por cima de um bloco que vem depois dela.
    const abas = document.querySelector(".pf-abas-wrap");
    const depois = abas && abas.compareDocumentPosition(alvo) & Node.DOCUMENT_POSITION_FOLLOWING;
    const topo = a.topo + (depois ? abas.offsetHeight : 0);
    const precisa = balao.offsetHeight + VAO + FOLGA;
    const r = alvo.getBoundingClientRect();
    if (r.top >= topo && r.bottom <= a.base && Math.max(a.base - r.bottom, r.top - a.topo) >= precisa) return;
    const behavior = calmo() ? "auto" : "smooth";
    if ((a.base - topo - r.height) / 2 >= precisa) alvo.scrollIntoView({ behavior, block: "center" });
    else scrollBy({ top: r.top - topo - FOLGA, behavior });
    await rolagemParar();
  }
  function rolagemParar() {
    return new Promise((ok) => {
      const inicio = performance.now();
      let y = scrollY;
      let iguais = 0;
      const ver = (agora) => {
        iguais = scrollY === y ? iguais + 1 : 0;
        y = scrollY;
        if ((iguais >= 6 && agora - inicio > 140) || agora - inicio > 1400) ok();
        else requestAnimationFrame(ver);
      };
      requestAnimationFrame(ver);
    });
  }

  // Acompanha o alvo: rotação do aparelho, conteúdo que chega depois do banco, card redesenhado.
  function vigiar() {
    if (fim) return;
    quadro = requestAnimationFrame(vigiar);
    if (!pronto) return;
    if (alvo && !alvo.isConnected) alvo = achar(passos[n].alvo);
    const r = alvo?.getBoundingClientRect();
    const agora = [innerWidth, innerHeight, balao.offsetHeight, r?.top, r?.left, r?.width, r?.height].map((v) => Math.round(v ?? -1)).join();
    if (agora === medida) return;
    medida = agora;
    posicionar();
  }
  let esperaResize = 0;
  function aoRedimensionar() {
    clearTimeout(esperaResize);
    esperaResize = setTimeout(async () => {
      if (fim || !pronto) return;
      await trazer();
      if (!fim) posicionar();
    }, 160);
  }

  function preencher(p) {
    const ultimo = n === passos.length - 1;
    tela.dataset.sala = p.sala === "perfil" && anamnese ? "lente" : p.sala;
    balao.classList.toggle("climax", Boolean(p.climax));
    $(".tour-kicker").innerHTML = p.kicker.replace("fRuto", '<span class="nome-app">fRuto</span>');
    $(".tour-titulo").textContent = p.titulo;
    $(".tour-texto").textContent = p.texto;
    const chips = $(".tour-chips");
    chips.hidden = !p.chips;
    chips.replaceChildren(
      ...(p.chips || []).map(([icone, texto]) => {
        const li = el("li");
        const ico = el("span", "tour-chip-ico", { "aria-hidden": "true" });
        ico.innerHTML = icone();
        li.append(ico, texto);
        return li;
      })
    );
    pontos.setAttribute("aria-label", `Passo ${n + 1} de ${passos.length}`);
    [...pontos.children].forEach((x, i) => {
      x.classList.toggle("feito", i < n);
      x.classList.toggle("atual", i === n);
    });
    const seguir = $(".tour-seguir");
    seguir.replaceChildren(p.cta || "Próximo");
    if (!p.ctaDourado && !p.semSeta) {
      const seta = el("span", "", { "aria-hidden": "true" });
      seta.textContent = "→";
      seguir.append(seta);
    }
    seguir.classList.toggle("dourado", Boolean(p.climax || p.ctaDourado));
    $(".tour-voltar").hidden = n === 0 || Boolean(p.climax);
    const pular = $(".tour-pular");
    pular.textContent = p.saida || "Pular";
    pular.hidden = ultimo && !p.saida;
    $(".tour-rever").hidden = !(ultimo && aoRever);
    corpo.scrollTop = 0;
  }

  async function ir(novo) {
    n = novo;
    pronto = false;
    const p = passos[n];
    balao.classList.remove("entra");
    alvo = achar(p.alvo);
    preencher(p);
    await trazer();
    if (fim || n !== novo) return; // a pessoa já avançou ou saiu durante a rolagem
    if (alvo && !alvo.isConnected) alvo = achar(p.alvo);
    posicionar();
    medida = "";
    pronto = true;
    balao.classList.add("entra");
    $(".tour-titulo").focus({ preventScroll: true });
    if (p.revelaSelo) revelarSelo();
  }

  function revelarSelo() {
    const selo = document.querySelector(".pf-verificado");
    if (selo && !calmo()) {
      selo.classList.remove("revela");
      void selo.offsetWidth;
      selo.classList.add("revela");
      setTimeout(() => selo.classList.remove("revela"), 1800);
    }
    if (audioLiberado()) somConquista();
    else conquistaPendente = true;
  }

  function avancar() {
    if (!pronto) return;
    const p = passos[n];
    if (n === passos.length - 1) {
      p.somDoCta?.();
      encerrar(true);
      return;
    }
    if (p.somDoCta) p.somDoCta();
    else if (conquistaPendente) somConquista();
    else somBento((n + 1) % 4);
    conquistaPendente = false;
    vigiarErro(ir(n + 1));
  }
  function voltar() {
    if (!pronto || n === 0) return;
    conquistaPendente = false;
    somAba();
    vigiarErro(ir(n - 1));
  }
  function sair() {
    somAba();
    encerrar(false);
  }
  function reverMapa() {
    somAba();
    encerrar(true, aoRever);
  }
  // Qualquer falha no meio de um passo encerra o tour: a página nunca fica presa.
  function vigiarErro(promessa) {
    promessa.catch((err) => {
      console.warn("[tour]", err);
      encerrar(false);
    });
  }

  // `depois` troca o caminho normal da saída ("Rever o mapa geral do app").
  function encerrar(concluiu, depois = null) {
    if (fim) return;
    fim = true;
    aberto = false;
    cancelAnimationFrame(quadro);
    clearTimeout(esperaResize);
    removeEventListener("resize", aoRedimensionar);
    if (ato) {
      marcarVisto(ato);
      limparPedido();
    }
    pararMusica?.(concluiu && !anamnese); // a música só continua se a próxima tela for a Anamnese
    if (tela.open) tela.close(); // devolve cliques e foco à página já, sem esperar animação
    tela.remove();
    // O fim do guia do Perfil fica no bloco que ele aponta; os outros devolvem a página para onde ela estava.
    if (!(concluiu && ato === "perfil") && Math.abs(scrollY - rolagemInicial) > 2) scrollTo({ top: rolagemInicial, behavior: calmo() ? "auto" : "smooth" });
    if (depois) return depois();
    if (concluiu) aoConcluir?.();
    else aoSair?.(n === passos.length - 1);
    if (ato && ato !== "intro") destacarComo(ato);
  }

  $(".tour-seguir").addEventListener("click", avancar);
  $(".tour-voltar").addEventListener("click", voltar);
  $(".tour-pular").addEventListener("click", sair);
  $(".tour-fechar").addEventListener("click", sair);
  $(".tour-rever").addEventListener("click", reverMapa);
  tela.addEventListener("cancel", (e) => (e.preventDefault(), sair())); // ESC e "voltar" do Android
  tela.addEventListener("close", () => encerrar(false));
  tela.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") avancar();
    else if (e.key === "ArrowLeft") voltar();
    else return;
    e.preventDefault();
  });
  // A página atrás não rola com o dedo nem com a roda; o balão rola se for maior que a tela.
  const segurar = (e) => {
    if (!(corpo.scrollHeight > corpo.clientHeight && corpo.contains(e.target)) && e.cancelable) e.preventDefault();
  };
  tela.addEventListener("wheel", segurar, { passive: false });
  tela.addEventListener("touchmove", segurar, { passive: false });
  addEventListener("resize", aoRedimensionar);

  document.body.append(tela);
  try {
    tela.showModal();
  } catch (_) {
    removeEventListener("resize", aoRedimensionar);
    tela.remove();
    return false;
  }
  aberto = true;
  if (ato === "intro") {
    if (audioLiberado()) somAba();
    try {
      pararMusica = tocarMusicaDoTour();
    } catch (err) {
      console.warn("[tour] música", err); // sem música, o tour segue
    }
  }
  vigiarErro(ir(0));
  vigiar();
  return true;
}

/* ---------- Botão "? Como funciona" ---------- */
/** Linha fina com o botão da sala, alinhado à direita. */
// `sub`: a linha que diz para que serve a sala, quando ela ainda não tem subtítulo.
export function linhaComo(guia, abrir, sub = "") {
  const linha = el("div", "como-linha");
  const bt = el("button", "como-bt", { type: "button", "data-como": guia });
  bt.textContent = "? Como funciona";
  if (sub) {
    const p = el("p", "como-sub");
    p.textContent = sub;
    linha.append(p);
  }
  linha.append(bt);
  ligarComo(bt, abrir);
  return linha;
}
export function ligarComo(bt, abrir) {
  bt?.addEventListener("click", () => {
    somAcao();
    abrir();
  });
}

// Ao encerrar um guia, mostra onde revê-lo: um pulso no botão e um aviso curto, assim que ele estiver à vista.
let olheiro = null;
function destacarComo(guia) {
  olheiro?.disconnect();
  const bt = document.querySelector(`[data-como="${guia}"]`);
  if (!bt || typeof IntersectionObserver === "undefined") return;
  olheiro = new IntersectionObserver(
    (vistos) => {
      if (!vistos.some((v) => v.isIntersecting)) return;
      olheiro.disconnect();
      const linha = bt.parentElement;
      linha.querySelector(".como-aviso")?.remove();
      const aviso = el("p", "como-aviso", { role: "status" });
      linha.append(aviso);
      aviso.textContent = AVISO_COMO;
      bt.classList.add("pulsa");
      setTimeout(() => bt.classList.remove("pulsa"), 1100);
      setTimeout(() => aviso.remove(), 4500);
    },
    { threshold: 1 }
  );
  olheiro.observe(bt);
}
