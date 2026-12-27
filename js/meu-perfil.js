// Página "Meu Perfil" (Meu Dossiê) · Ciclo 1. Especificação: docs/spec-anamnese-perfil.md
// Tudo aqui é montado a partir das respostas do próprio membro (RLS: auth.uid() = user_id).
// Regras: nenhuma nota única, soma ou ranking; os 5 critérios CC-MET sempre separados;
// manter, restringir ou mudar uma convicção com o mesmo peso visual.
// Toda métrica compara o membro só com a própria linha de base (a anamnese).
//
// Estrutura: topo enxuto + Palco da Lente (hero, com a planta de 90 regas de js/planta-perfil.js em volta) + Trilha de Maturação (js/trilha-estagios.js) + Faixa Bento de 4 métricas (PR D) + abas segmentadas sticky
// Lente (#lente) · Régua (#regua) · Cofre (#cofre) · Conta (#conta), sincronizadas pelo hash
// com a barra de abas do app (navegacao.js), sem recarregar a página.
// Tema (PR D): data-lente-tema="<slug>" no container (e no <html>, para a barra do app e os diálogos);
// as cores de cada lente e de cada pilar de dado ficam em perfil.css.

import { initAuth, getClient, getState, getDisplayName, traduzirErro } from "./auth.js";
import {
  CCMET, CICLO_DIAS, LEITURAS_ESPELHO, PROTOCOLO, SELOS, ESTAGIOS, nomeEstagio, posEstagio, slugCofre, CHAVE_ADIADA,
  avatarDe, buscarTurma, calmo, diaDoCiclo, diasCorridos, espelho, fraseTrilha, guardarLocal, habilidadeDe, iniciais, objetivoDe, objetivosDoPerfil, proximoPasso, textoRico,
  LEITURAS_MICRO, microDe, referenciaDe, calibracaoRecente, direcaoCalibracao, MURAL_TAGS,
  lenteDe, calcularLenteDoCiclo, contrapontoDe, imagemLente, SLUG_CONTRAPONTO, LENTES, SLUG_ATRITO, GATILHOS_ATRITO, gatilhoAtrito, foraDosDebates, reflexaoConta,
  iniciaisLente,
} from "./perfil-dados.js";
import { tocar, botaoSom } from "./sons.js";
import { somBento, somAba, somAcao, somConquista } from "./ui-sons.js";
import { criarBoneco, abrirRevelacao, abrirVideoFrase } from "./boneco-nietzsche.js";
import { CHAVE_LEVAR, ehGuia } from "./guia-regras.js";
import { limparAudioDosGuias } from "./guia-audio.js";
import { progressoDaConta, limparProgresso } from "./leitor-percurso.js";
import { devolverRolagem, esquecerLeitura, ligarOrigem, marcarOrigem, voltaDoLeitor } from "./memoria-leitura.js";
import { avisarDestino } from "./aviso-destino.js";
import { criarTrilha } from "./trilha-estagios.js";
import { molduraPlanta, carregarPlanta, esquecerPlanta } from "./planta-perfil.js";
import { icone3d, emblema3d, seloVerificado } from "./icones-3d.js";
import { iniciarModoMembroNovo } from "./modo-membro-novo.js";
import { abrirMapa, abrirTour, agendarTour, cancelarAgendado, linhaComo, tourPedido, tourVisto } from "./tour-onboarding.js";
import { carregarAcesso, renderEstadoNaoAutorizado } from "./acesso-turma.js";
import { contarPedidos } from "./comunidade-admin.js";
import { abrirFabrica } from "./desafios.js";
import { cardDesafioDoDia } from "./desafio-do-dia.js";
import { montarVitrine } from "./vitrine-perfil.js";
import { manterAcimaDoTeclado } from "./teclado-campo.js";
import { registrarEvento, sincronizarJornada, TETO_SEMANAL } from "./telemetria.js";
import {
  carregarJornada, desenharSementes, desenharExpedicoes, proximoPassoDinamico, temEvento, expedicaoDe,
} from "./gamificacao.js";

const raiz = document.querySelector("[data-perfil]");

// Chegada vinda da anamnese: um véu escuro segura a tela até a revelação da Lente (crossfade da montagem).
let chegandoDaAnamnese = false;
try {
  chegandoDaAnamnese = sessionStorage.getItem("cc-membros-perfil-novo") === "1";
} catch (_) {}
if (chegandoDaAnamnese && !calmo()) document.documentElement.classList.add("pf-chegando");
function tirarVeu() {
  const h = document.documentElement;
  if (!h.classList.contains("pf-chegando")) return;
  h.classList.add("pf-chegou");
  setTimeout(() => h.classList.remove("pf-chegando", "pf-chegou"), 700);
}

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
const SVG = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;
const IC = {
  cadeado: SVG('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  aberto: SVG('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>'),
  olho: SVG('<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  olhoFechado: SVG('<path d="M3 3l18 18M10.6 5.6A10 10 0 0 1 12 5.5C18.4 5.5 22 12 22 12a17 17 0 0 1-3.2 4M6.2 7.4A17 17 0 0 0 2 12s3.6 6.5 10 6.5a10 10 0 0 0 4.2-.9"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>'),
  check: SVG('<path d="M5 12.5l4.2 4.2L19 7"/>'),
  play: SVG('<path d="M8 5.5v13l10.5-6.5z"/>'),
  stories: SVG('<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10 6h4M9.5 15.5l2.5-3 2.5 3"/>'),
};
// Ícones finos dos Selos Epistêmicos (um por selo).
const TRACO_SELO = {
  anamnese: '<path d="M7 3.5h7.5L18 7v13.5H7z"/><path d="M14.5 3.5V7H18M9.5 11h6M9.5 14h6M9.5 17h3.5"/>',
  debate: '<path d="M4 5.5h10v7H8.5L5.5 15v-2.5H4z"/><path d="M14 9h6v7h-1.5V18.5L16 16h-4v-3"/>',
  protocolo: '<path d="M5 6.5l1.6 1.6L9.5 5.2M5 12l1.6 1.6 2.9-2.9M5 17.5l1.6 1.6 2.9-2.9"/><path d="M12 7h7M12 12.5h7M12 18h7"/>',
  reavaliacao: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/><path d="M12 8v4l2.5 2"/>',
  calibracao: '<path d="M3.5 17a8.5 8.5 0 0 1 17 0"/><path d="M12 17l4-6"/><circle cx="12" cy="17" r="1.2"/><path d="M6 13.5l1 .6M18 13.5l-1 .6M12 9v1.2"/>',
  investigacao: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="M14.5 14.5l5.5 5.5M8.5 9a2.5 2.5 0 0 1 3.4-1.3"/>',
  pauta: '<path d="M6 21V4M6 4.5h11l-2.5 4 2.5 4H6"/>',
  friccao: '<path d="M5 19.5l3.5-1 10-10a1.8 1.8 0 0 0-2.5-2.5l-10 10z"/><path d="M14.5 7.5l2.5 2.5M4 21h16"/>',
  espelho: '<ellipse cx="12" cy="10" rx="6" ry="7.5"/><path d="M12 17.5V21M9 21h6M9.5 7.5a3 3 0 0 1 2.5-1.5"/>',
  rigor: '<path d="M12 3v18M5 7h14"/><path d="M5 7l-3 6a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0z"/>',
};

let usuario, perfil, ciclo, sensiveis, progresso;
let protocolos = []; // protocolo do Cofre de cada ciclo (progresso_conteudos, um registro por ciclo)
let auditorias = []; // micro-auditorias respondidas nos guias: { notas, confianca, em }
let guiaDeOrigem = ""; // endereço para voltar ao guia, no mesmo Espelho e na mesma lente (só ids)
let reflexaoOrigem = ""; // de que livro e lente veio a reflexão levada
let slugsDeGuia = []; // guias com leitura começada (progresso_conteudos)
let guiasConcluidos = new Set();
let reflexaoLevada = ""; // texto do Espelho de um guia a caminho do formulário do Cofre; nada é gravado sem a pessoa confirmar
let caderno = []; // linhas de caderno_friccao (só do próprio membro)
let calibracao = null; // calibração mais recente nos 5 critérios: microcalibração de debate ou micro-auditoria de guia
let calibracoes = []; // todas as microcalibrações do membro (só para a Cadência)
let lentesCiclos = []; // lente_slug de cada ciclo do membro (contador de lentes descobertas)
let ciclosRows = []; // anamnese_ciclos do membro (ciclo 1 = linha de base, nunca regravada)
let cicloAtual = null; // linha do ciclo em curso (igual a `ciclo` no Ciclo 1)
let jornada = { disponivel: false, eventos: [], ledger: [], saldo: 0, semana: 0, recebidasSemana: 0, expedicoes: [], ciclos: [], destaquesMeus: [], pautasAbertas: 0 };
let conteudosLista = []; // [{slug, titulo, tipo, criterios_alvo}] para o Próximo Passo
let meusPosts = []; // minhas contribuições no Mural (mural_posts, só as minhas)
let titulos = new Map(); // slug -> título do conteúdo
let turmaNome = "";
let cadernoCard = null; // para redesenhar o Caderno quando o Contraponto é respondido
const CHAVE_PREVIA_LENTE = "cc-lente-previa"; // prévia de lente do admin (só nesta aba)
const CHAVE_TEMA_LEITOR = "cc-leitor-tema"; // mesma chave do leitor em js/conteudos-membros.js
let revelarLente = false; // true logo após concluir a anamnese

function card(classe, ...filhos) {
  const c = el("section", { class: `pf-card ${classe || ""}`.trim() }, ...filhos);
  if (!calmo()) c.classList.add("pf-entra");
  return c;
}
// Entrada escalonada dos cards de cada aba (reinicia por aba).
function escalonar(painel) {
  [...painel.children].forEach((c, i) => c.style.setProperty("--i", String(i)));
  return painel;
}
function nomeMembro() {
  return perfil?.nome || getDisplayName(usuario, getState().profile);
}
const ehAdmin = () => getState().role === "admin";
// Início do ciclo em curso: a anamnese (Ciclo 1) ou o dia em que o ciclo novo foi aberto.
function inicioCiclo() {
  return cicloAtual && cicloAtual.ciclo_num > 1 ? cicloAtual.created_at : perfil?.anamnese_concluida_em;
}
const CHAVE_COFRE_VISTO = () => `cc-cofre-visto-${usuario?.id || ""}`;
function marcarCofreVisto() {
  try {
    localStorage.setItem(CHAVE_COFRE_VISTO(), new Date().toISOString());
  } catch (_) {}
  registrarEvento("cofre_revisitado");
}

// Liga uma animação quando o elemento aparece na tela (as abas escondidas só animam ao abrir).
function aoAparecer(alvo, fazer) {
  if (calmo() || !("IntersectionObserver" in window)) {
    fazer();
    return;
  }
  const io = new IntersectionObserver(
    (entradas) => {
      if (!entradas.some((e) => e.isIntersecting)) return;
      io.disconnect();
      fazer();
    },
    { threshold: 0.25 }
  );
  io.observe(alvo);
}

/* =====================================================================
   1. TOPO ENXUTO: saudação, turma e estágio (ciclo, dia e som ficam no Palco e na Faixa Bento)
   ===================================================================== */
function saudacao() {
  const h = new Date().getHours();
  return h < 5 ? "Boa noite" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

// Selo de Verificado: só para quem concluiu a Anamnese. O toque abre a explicação.
const anamneseConcluida = () => Boolean(perfil?.anamnese_ciclo_atual >= 1 && ciclo);
function botaoVerificado() {
  const pop = el("span", { class: "pf-verificado-pop", id: "pf-verificado-pop", role: "status" });
  const bt = el("button", { type: "button", class: "pf-verificado", "aria-label": "Membro Verificado", "aria-expanded": "false", "aria-controls": "pf-verificado-pop" }, comIcone("pf-verificado-ico", seloVerificado()));
  const fechar = () => {
    pop.classList.remove("aberto");
    pop.textContent = "";
    bt.setAttribute("aria-expanded", "false");
    document.removeEventListener("pointerdown", fora);
    document.removeEventListener("keydown", tecla);
  };
  const fora = (e) => !bt.contains(e.target) && !pop.contains(e.target) && fechar();
  const tecla = (e) => e.key === "Escape" && fechar();
  bt.addEventListener("click", () => {
    somAba();
    if (pop.classList.contains("aberto")) return fechar();
    pop.textContent = "Membro Verificado · Lente calibrada na Anamnese do Ciclo 1";
    pop.classList.add("aberto");
    bt.setAttribute("aria-expanded", "true");
    // Centrado no selo, sem passar das bordas do cabeçalho.
    const topo = bt.closest(".pf-topo").getBoundingClientRect();
    const b = bt.getBoundingClientRect();
    const centro = b.left + b.width / 2 - topo.left;
    const esq = Math.max(0, Math.min(centro - pop.offsetWidth / 2, topo.width - pop.offsetWidth));
    pop.style.left = `${esq}px`;
    pop.style.top = `${b.bottom - topo.top + 10}px`;
    pop.style.setProperty("--seta", `${centro - esq}px`);
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", tecla);
  });
  return { bt, pop };
}

// "Boa noite, Fulano [selo]": o selo nunca vai sozinho para a linha de baixo.
function nomeComSelo(primeiro, selo) {
  const h = el("h1", { class: "pf-nome", id: "pf-nome" });
  if (primeiro) h.append(`${saudacao()}, `);
  h.append(el("span", { class: selo && primeiro.length <= 20 ? "pf-nome-fim" : null }, primeiro || saudacao(), selo));
  return h;
}

// "Semente" sozinho confundiria a turma com a moeda Sementes.
const nomeTurmaCompleto = (nome) => (/^(a\s+)?semente$/i.test(nome.trim()) ? "Turma 1 · A Semente" : nome);

function topoPerfil() {
  const nome = nomeMembro();
  const primeiro = String(nome || "").trim().split(/\s+/)[0] || "";
  const avatar = el("div", { class: "pf-avatar" });
  const foto = perfil?.avatar_url || avatarDe(usuario);
  if (foto) {
    const img = el("img", { src: foto, alt: "", referrerpolicy: "no-referrer", width: "48", height: "48" });
    img.addEventListener("error", () => avatar.replaceChildren(document.createTextNode(iniciais(nome))));
    avatar.append(img);
  } else avatar.textContent = iniciais(nome);
  const selo = anamneseConcluida() ? botaoVerificado() : null;

  return el(
    "header",
    { class: `pf-topo${calmo() ? "" : " pf-entra"}`, "aria-labelledby": "pf-nome" },
    avatar,
    el(
      "div",
      { class: "pf-topo-txt" },
      el("p", { class: "dossie-kicker", text: "Meu Dossiê" }),
      nomeComSelo(primeiro, selo?.bt),
      el(
        "div",
        { class: "pf-selos-id" },
        turmaNome ? el("span", { class: "pf-chip vermelho", text: nomeTurmaCompleto(turmaNome) }) : null,
        el("button", { type: "button", class: "pf-chip pf-chip-suave pf-chip-estagio", hidden: true, onClick: () => (somAba(), irParaBloco("regua", ".pf-estagio-card")) })
      )
    ),
    selo?.pop
  );
}

// Cor da lente no container do Perfil e no <html> (barra do app, cabeçalho e diálogos ficam fora do container).
function aplicarTema(slug) {
  raiz.dataset.lenteTema = slug;
  document.documentElement.dataset.lenteTema = slug;
}

/* =====================================================================
   2. PALCO DA LENTE FILOSÓFICA (hero cinematográfico)
   Só usa Bloco B (hábitos), Bloco C (prática), Bloco D (habilidade-foco) e calibracoes.
   Nada do Bloco A (dados sensíveis). Não é rótulo de personalidade nem nota.
   ===================================================================== */
// Quadro vivo: o filósofo de corpo inteiro, animado, saindo do quadradinho.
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

function retratoLente(lente) {
  if (lente.quadro_vivo) return quadroVivo(lente);
  const box = el("div", { class: "pf-lente-retrato" });
  const fallback = () => box.replaceChildren(el("span", { class: "pf-lente-mono", "aria-hidden": "true", text: iniciaisLente(lente.nome) }));
  const img = el("img", { src: imagemLente(lente.slug), alt: `Retrato de ${lente.nome}`, width: "112", height: "140", loading: "lazy", decoding: "async" });
  img.addEventListener("error", fallback);
  box.append(img);
  return box;
}

// Lente em uso agora (a de verdade ou a prévia do admin), com o "porquê" e o Contraponto.
function lenteEmUso() {
  const cicloNum = perfil?.anamnese_ciclo_atual || 1;
  const atual = cicloAtual || ciclo;
  const base = calcularLenteDoCiclo(perfil, atual, []);
  const guardada = lenteDe(atual?.lente_slug) || lenteDe(perfil?.lente_atual);
  // Só admin: prévia de qualquer lente neste aparelho, sem gravar nada no banco.
  let previa = null;
  if (ehAdmin()) {
    try {
      previa = lenteDe(sessionStorage.getItem(CHAVE_PREVIA_LENTE));
    } catch (_) {}
  }
  const lente = previa || guardada || base.lente;
  const porque = previa
    ? [`Prévia de teste (só admin): você está vendo a lente ${previa.nome}. Nada foi gravado; a sua lente de verdade continua a mesma.`]
    : lente.slug === base.lente.slug ? base.porque : [`${lente.nome} foi a lente calculada quando você concluiu a anamnese deste ciclo.`];

  // Quem fez a anamnese antes das lentes existirem: grava agora (falha em silêncio se a coluna ainda não existir).
  if (!guardada && !previa && usuario) {
    const client = getClient();
    client.from("anamnese_ciclos").update({ lente_slug: lente.slug }).eq("user_id", usuario.id).eq("ciclo_num", cicloNum).then(() => {}, () => {});
    client.from("perfis_membros").update({ lente_atual: lente.slug }).eq("user_id", usuario.id).then(() => {}, () => {});
  }
  return { lente, porque, previa, cicloNum, cp: contrapontoDe(lente, atual, calibracao) };
}

// "Ouvir frase": pulso carmesim no botão e na moldura do vídeo enquanto a frase toca.
function acompanharVideo(botao) {
  const tela = [...document.querySelectorAll(".nz-video-tela")].pop();
  const v = tela?.querySelector("video");
  if (!v) return;
  const caixa = tela.querySelector(".nz-video-caixa");
  const liga = () => (botao.classList.add("tocando"), caixa?.classList.add("pf-pulsando"));
  const desliga = () => (botao.classList.remove("tocando"), caixa?.classList.remove("pf-pulsando"));
  v.addEventListener("playing", liga);
  v.addEventListener("pause", desliga);
  v.addEventListener("ended", desliga);
  if (!v.paused) liga();
  const mo = new MutationObserver(() => {
    if (!tela.isConnected) {
      desliga();
      mo.disconnect();
    }
  });
  mo.observe(document.body, { childList: true });
}

function palcoLente(dados) {
  const { lente, previa, cicloNum } = dados;
  // Lente com boneco grande (boneco: true; hoje nenhuma usa): o .nz-palco de js/boneco-nietzsche.js.
  const boneco = lente.boneco ? criarBoneco(lente) : null;
  const figura = boneco ? boneco.palco : el("div", { class: "pf-palco-escala" }, el("div", { class: "pf-palco-zoom" }, retratoLente(lente)));

  const ouvir = lente.video
    ? el(
        "button",
        { type: "button", class: "pf-palco-bt pf-palco-ouvir", "aria-label": `Ouvir a frase de ${lente.nome}` },
        comIcone("pf-palco-bt-ico", IC.play),
        "Ouvir frase"
      )
    : null;
  ouvir?.addEventListener("click", () => {
    boneco?.calar();
    abrirVideoFrase(lente);
    acompanharVideo(ouvir);
    if (!previa) registrarEvento("lente_audio_ouvido", lente.slug);
  });
  const som = botaoSom();
  som.classList.add("pf-som");
  const vistas = lentesDescobertas().size || 1;
  const cabeca = el(
    "div",
    { class: "pf-palco-cab" },
    el(
      "p",
      { class: "pf-palco-badge", "aria-label": `Ciclo ${cicloNum}. ${vistas} de ${LENTES.length} lentes descobertas` },
      comIcone("pf-palco-badge-ico", icone3d("lente")),
      el("span", { "aria-hidden": "true", text: `Ciclo ${cicloNum} · Lente ${vistas}/${LENTES.length}` })
    ),
    ehAdmin() ? seletorPreviaLente(previa) : null,
    som
  );

  const vaiRevelar = revelarLente;
  const sec = el(
    "section",
    { class: `pf-palco${boneco ? " com-boneco" : ""}${vaiRevelar && !calmo() ? " pf-palco-espera" : ""}`, "aria-labelledby": "pf-palco-nome" },
    el("div", { class: "pf-palco-halo", "aria-hidden": "true" }),
    cabeca,
    el(
      "div",
      { class: `pf-palco-fig${boneco ? " com-boneco" : ""}` },
      figura,
      boneco ? el("p", { class: "nz-dica", text: "Toque nele." }) : null
    ),
    el(
      "div",
      { class: "pf-palco-txt" },
      el("p", { class: "pf-palco-kicker", text: "Companheiro de Mesa" }),
      el("h2", { class: "pf-palco-nome", id: "pf-palco-nome", text: lente.nome }),
      el("p", { class: "pf-palco-sub", text: lente.subtitulo }),
      el("blockquote", { class: "pf-palco-frase", text: `“${lente.frase_card}”` })
    ),
    boneco ? boneco.balao : null,
    el("div", { class: "pf-palco-acoes" }, ouvir)
  );

  if (vaiRevelar) {
    revelarLente = false;
    // Revelação 35mm: o vídeo da lente abre por cima; ao fechar, o palco sai do borrado para a nitidez.
    const revelar = () => {
      sec.classList.remove("pf-palco-espera");
      if (!calmo()) sec.classList.add("pf-palco-revela");
    };
    if (lente.video) {
      setTimeout(() => {
        abrirRevelacao(lente, { aoFechar: revelar });
        tirarVeu();
      }, calmo() ? 0 : 120);
    } else {
      tirarVeu();
      requestAnimationFrame(revelar);
    }
  }
  return sec;
}

// Só admin: escolher qualquer uma das 12 lentes para ver o palco (vale só nesta aba, nada vai para o banco).
function seletorPreviaLente(previa) {
  const sel = el(
    "select",
    { class: "pf-previa-sel", "aria-label": "Modo de teste (só admin): ver o perfil com outra lente", title: "Modo de teste (só admin): prévia neste aparelho; não muda a sua lente nem grava nada." },
    el("option", { value: "", text: "Minha lente de verdade" }),
    ...LENTES.map((l) => el("option", { value: l.slug, text: l.nome }))
  );
  sel.value = previa?.slug || "";
  sel.addEventListener("change", () => {
    try {
      if (sel.value) sessionStorage.setItem(CHAVE_PREVIA_LENTE, sel.value);
      else sessionStorage.removeItem(CHAVE_PREVIA_LENTE);
    } catch (_) {}
    somAba();
    montarDossie();
    document.querySelector(".pf-palco .pf-previa-sel")?.focus();
  });
  return el("div", { class: "pf-palco-admin" }, el("span", { "aria-hidden": "true", text: "Teste" }), sel);
}

/* =====================================================================
   FAIXA BENTO · 4 atalhos com o dado de agora (cada pilar por si: nada aqui é somado)
   ===================================================================== */
const BENTO = [
  { k: "semente", t: "Sementes", aba: "lente", alvo: '[data-slot="sementes-pauta"]' },
  { k: "ciclo", t: "Ciclo", aba: "regua", alvo: ".pf-cadencia-card" },
  { k: "selo", t: "Selos", aba: "regua", alvo: ".pf-selos-card" },
  { k: "protocolo", t: "Protocolo", aba: "cofre", alvo: ".pf-cofre" },
];
const passosFeitos = () => PROTOCOLO.filter((p) => progresso?.protocolo_passos?.[p.k]).length;
const semanaDoCiclo = (dia) => Math.min(SEMANAS, Math.ceil(dia / 7));

// [valor, subtexto, leitura completa para leitor de tela]
function dadoBento(k) {
  if (k === "semente") {
    // O número grande é o da semana, para casar com a %. O saldo total fica na seção Sementes & Poder de Pauta.
    const sub = `de ${TETO_SEMANAL} · sem.`;
    if (!jornada.disponivel) return ["–", sub, "semana ainda não carregada"];
    return [String(jornada.semana), sub, `${jornada.semana} de ${TETO_SEMANAL} nesta semana`];
  }
  if (k === "ciclo") {
    const dia = diaDoCiclo(inicioCiclo());
    const sem = semanaDoCiclo(dia);
    return [`Dia ${dia}`, `de ${CICLO_DIAS} · S${sem}`, `dia ${dia} de ${CICLO_DIAS}, semana ${sem}`];
  }
  if (k === "selo") {
    const ativos = selosAtivos();
    const n = SELOS.filter((s) => ativos[s.k]).length;
    return [`${n}/${SELOS.length}`, "selos", `${n} de ${SELOS.length} conquistados`];
  }
  const n = passosFeitos();
  return [`${n}/${PROTOCOLO.length}`, "cofre", `${n} de ${PROTOCOLO.length} passos do Cofre`];
}

// Progresso de cada pilar em % (0 a 100), cada um com o seu próprio critério.
//   semente: Sementes ganhas na semana sobre o teto semanal · ciclo: dia sobre os 90 dias
//   selo: selos conquistados sobre o total · protocolo: passos marcados no Cofre sobre 6
function pctPilar(k) {
  const parte = (n, total) => Math.max(0, Math.min(100, Math.round((n / total) * 100)));
  if (k === "semente") return parte(jornada.semana, TETO_SEMANAL);
  if (k === "ciclo") return parte(diaDoCiclo(inicioCiclo()), CICLO_DIAS);
  if (k === "selo") {
    const ativos = selosAtivos();
    return parte(SELOS.filter((s) => ativos[s.k]).length, SELOS.length);
  }
  return parte(passosFeitos(), PROTOCOLO.length);
}

// Trilha + traço em volta do quadrado. O <rect> começa no canto superior esquerdo e anda no sentido horário.
function contornoProgresso() {
  const s = comIcone("pf-bento-contorno", "");
  s.innerHTML =
    '<svg width="100%" height="100%" focusable="false">' +
    '<rect class="trilha" width="100%" height="100%" rx="14" ry="14" pathLength="100" fill="none"/>' +
    '<rect class="traco" width="100%" height="100%" rx="14" ry="14" pathLength="100" fill="none" stroke-dasharray="0 100"/>' +
    "</svg>";
  return s;
}

// Cabeçalho interno: "%" + barra limpa na cor do pilar (Cadência e Vitrine de Selos).
function medidor(k, texto) {
  const p = pctPilar(k);
  return el(
    "div",
    { class: `pf-medidor tom-${k}` },
    el("div", { class: "pf-medida" }, el("span", { text: texto }), el("b", { class: `pf-pct tom-${k}`, text: `${p}%` })),
    el("span", { class: "pf-medidor-barra", "aria-hidden": "true", style: `--p:${p}%` }, el("i"))
  );
}

function faixaBento() {
  const faixa = el(
    "div",
    { class: "pf-bento", role: "group", "aria-label": "Meus números de agora" },
    ...BENTO.map((b, i) =>
      el(
        "button",
        { type: "button", class: `pf-bento-card tom-${b.k}`, "data-bento": b.k, onClick: () => (somBento(i), irParaBloco(b.aba, b.alvo)) },
        comIcone("pf-bento-ico", icone3d(b.k)),
        el("span", { class: "pf-bento-rot", text: b.t }),
        el("strong", {}),
        el("small", {}),
        contornoProgresso(),
        el("span", { class: "pf-bento-pct", "aria-hidden": "true" })
      )
    )
  );
  pintarBento(faixa);
  return faixa;
}

function pintarBento(faixa = document.querySelector(".pf-bento")) {
  faixa?.querySelectorAll("[data-bento]").forEach((c) => {
    const [valor, sub, leitura] = dadoBento(c.dataset.bento);
    c.querySelector("strong").textContent = valor;
    c.querySelector("small").textContent = sub;
    const p = pctPilar(c.dataset.bento);
    c.querySelector(".pf-bento-pct").textContent = `${p}%`;
    // Avanço pequeno continua visível: o traço nunca fica menor que 4% do contorno.
    const traco = c.querySelector(".traco");
    traco.setAttribute("stroke-dasharray", `${p ? Math.max(4, p) : 0} 100`);
    traco.classList.toggle("vazio", !p);
    c.setAttribute("aria-label", `${BENTO.find((b) => b.k === c.dataset.bento).t}: ${leitura} (${p}%)`);
  });
}

// Abre a aba e leva até um bloco dela, já descontando a barra de abas grudada (scroll-margin no CSS).
function irParaBloco(aba, seletor) {
  ativarAba(aba);
  requestAnimationFrame(() => {
    const achado = document.querySelector(seletor);
    const alvo = achado && !achado.hidden ? achado : document.getElementById(`aba-${aba}`);
    if (!alvo) return;
    alvo.scrollIntoView({ behavior: calmo() ? "auto" : "smooth", block: "start" });
    alvo.tabIndex = -1;
    alvo.focus({ preventScroll: true });
  });
}

/* =====================================================================
   3. ABAS SEGMENTADAS (sticky) · sincronizadas com o hash e a barra do app
   ===================================================================== */
const ABAS = [
  { id: "lente", t: "Lente" },
  { id: "regua", t: "Régua" },
  { id: "cofre", t: "Cofre" },
  { id: "conta", t: "Conta" },
];
let abaAtiva = "lente";
let barraAbas = null;
const paineis = new Map();
const abaDoHash = () => {
  const h = location.hash.replace(/^#/, "");
  return ABAS.some((a) => a.id === h) ? h : null;
};

function montarAbas() {
  const ind = el("span", { class: "pf-abas-ind", "aria-hidden": "true" });
  const botoes = ABAS.map((a) =>
    el("button", { type: "button", role: "tab", class: "pf-aba", id: `tab-${a.id}`, "aria-controls": `aba-${a.id}`, "data-aba": a.id, text: a.t })
  );
  const lista = el("div", { class: "pf-abas", role: "tablist", "aria-label": "Seções do meu perfil" }, ind, ...botoes);
  lista.addEventListener("click", (e) => {
    const b = e.target.closest("[data-aba]");
    if (!b) return;
    somAba();
    ativarAba(b.dataset.aba, { rolar: true });
  });
  lista.addEventListener("keydown", (e) => {
    const i = ABAS.findIndex((a) => a.id === abaAtiva);
    let n = null;
    if (e.key === "ArrowRight") n = (i + 1) % ABAS.length;
    else if (e.key === "ArrowLeft") n = (i - 1 + ABAS.length) % ABAS.length;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = ABAS.length - 1;
    if (n === null) return;
    e.preventDefault();
    ativarAba(ABAS[n].id, { foco: true });
  });
  barraAbas = lista;
  // A âncora fica logo acima da barra: é para onde a barra do app rola ao trocar de aba.
  const frag = document.createDocumentFragment();
  frag.append(el("span", { class: "pf-abas-ancora", "aria-hidden": "true" }), el("div", { class: "pf-abas-wrap" }, lista));
  return frag;
}

function ativarAba(id, { foco = false, rolar = false, hash = true } = {}) {
  if (!ABAS.some((a) => a.id === id)) id = "lente";
  const mudou = id !== abaAtiva;
  abaAtiva = id;
  if (mudou) agendarGuia();
  const idx = ABAS.findIndex((a) => a.id === id);
  if (barraAbas) {
    barraAbas.style.setProperty("--idx", String(idx));
    barraAbas.querySelectorAll("[data-aba]").forEach((b) => {
      const on = b.dataset.aba === id;
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = on ? 0 : -1;
      if (on && foco) b.focus();
    });
  }
  for (const [k, p] of paineis) {
    const on = k === id;
    p.hidden = !on;
    if (on && mudou && !calmo()) {
      p.classList.remove("pf-painel-entra");
      void p.offsetWidth;
      p.classList.add("pf-painel-entra");
    }
  }
  if (hash && location.hash !== `#${id}`) {
    history.replaceState(null, "", `#${id}`);
    // Avisa a barra do app (navegacao.js) para marcar o destino certo.
    dispatchEvent(new HashChangeEvent("hashchange"));
  }
  if (rolar) {
    // Se a barra já está grudada no topo, volta para o começo da aba nova.
    const ancora = document.querySelector(".pf-abas-ancora");
    if (ancora && ancora.getBoundingClientRect().top < 0) ancora.scrollIntoView({ behavior: calmo() ? "auto" : "smooth", block: "start" });
  }
}

addEventListener("hashchange", () => {
  const h = abaDoHash();
  if (h && h !== abaAtiva && paineis.size) ativarAba(h, { hash: false });
});
// A barra do app (navegacao.js) avisa aqui quando a pessoa toca em Régua, Cofre ou Perfil.
addEventListener("cc-perfil-aba", (e) => {
  const id = String(e.detail || "").replace(/^#/, "");
  if (paineis.size) ativarAba(id, { hash: false });
});

function painel(id, ...cards) {
  const p = el("div", { class: "pf-painel", role: "tabpanel", id: `aba-${id}`, "aria-labelledby": `tab-${id}`, tabindex: "-1" }, ...cards);
  paineis.set(id, escalonar(p));
  return p;
}

/* ---------- Acordeão fluido (grid-template-rows 0fr -> 1fr) ---------- */
let acIdx = 0;
function acordeao(titulo, ...corpo) {
  const id = `pf-ac-${++acIdx}`;
  const inner = el("div", { class: "pf-ac-inner" }, ...corpo);
  const painelAc = el("div", { class: "pf-ac-painel", id, role: "region", "aria-label": titulo }, inner);
  painelAc.inert = true;
  const bt = el("button", { type: "button", class: "pf-ac-bt", "aria-expanded": "false", "aria-controls": id }, el("span", { text: titulo }), el("span", { class: "pf-ac-ico", "aria-hidden": "true" }));
  const item = el("div", { class: "pf-ac" }, bt, painelAc);
  bt.addEventListener("click", () => {
    const abrir = !item.classList.contains("aberto");
    somAba();
    item.classList.toggle("aberto", abrir);
    bt.setAttribute("aria-expanded", String(abrir));
    painelAc.inert = !abrir;
  });
  return item;
}

/* =====================================================================
   ABA LENTE
   ===================================================================== */
// Próximo Passo Dinâmico (PR C): fecha o que ficou aberto antes de propor algo novo (efeito Zeigarnik).
// Sem nada pendente, volta ao passo fixo calculado na anamnese.
function passoDinamico(dados) {
  const cofreVisto = (() => {
    try {
      const v = localStorage.getItem(CHAVE_COFRE_VISTO());
      if (v && Date.now() - new Date(v).getTime() < 14 * DIA_MS) return true;
    } catch (_) {}
    return (jornada.eventos || []).some((e) => e.tipo === "cofre_revisitado" && Date.now() - new Date(e.criado_em).getTime() < 14 * DIA_MS);
  })();
  const slugCp = SLUG_CONTRAPONTO(dados?.cicloNum || 1);
  const cpResp = dados?.cp ? caderno.some((r) => r.conteudo_slug === slugCp && r.caixa_id === dados.cp.caixa && String(r.texto || "").trim()) : true;
  return proximoPassoDinamico({
    prog: progressoDaConta(),
    calibrados: new Set(calibracoes.map((c) => c.conteudo_slug)),
    debates: conteudosLista.filter((c) => c.tipo === "analise_debate"),
    guias: guiasEmAberto(),
    titulo: tituloDe,
    temCofre: Boolean(sensiveis?.conviccao_em_exame?.trim()),
    diasDesdeAnamnese: diaDoCicloLivre(perfil?.anamnese_concluida_em),
    cofreVistoRecente: cofreVisto,
    contraponto: dados?.cp && !dados.previa ? { nome: dados.cp.pensador.nome, respondido: cpResp } : null,
    jornada,
    pontoTreino: dados?.cp?.pontoTreino,
  });
}
// Guias publicados que o membro ainda não concluiu, para o Próximo Passo e a Régua.
function guiasEmAberto() {
  return conteudosLista.filter((c) => ehGuia(c.slug) && c.publicado && !guiasConcluidos.has(c.slug)).map((c) => ({ ...c, comecado: slugsDeGuia.includes(c.slug) }));
}
// Dias corridos desde uma data (sem o teto de 90 do contador do ciclo).
function diaDoCicloLivre(v) {
  const t = new Date(v || "").getTime();
  return Number.isNaN(t) ? 0 : Math.floor((Date.now() - t) / DIA_MS);
}

function irParaAcao({ acao, expedicao }) {
  somAcao();
  if (acao === "atrito") {
    ativarAba("cofre");
    abrirAtrito();
    return;
  }
  if (acao === "cofre") {
    ativarAba("cofre", { rolar: true });
    return;
  }
  if (acao === "expedicoes") {
    irParaBloco("regua", expedicao ? `[data-expedicao="${expedicao}"]` : '[data-slot="expedicoes-friccao"]');
  }
}

/* ---------- Seu ponto de partida na comunidade: só nos primeiros 7 dias do ciclo ---------- */
const DIAS_PARTIDA = 7;
const CHAVE_PARTIDA = () => `cc-partida-vista-${usuario?.id || ""}-${perfil?.anamnese_ciclo_atual || 1}`;
function faixaPartida() {
  const [principal, complementar] = objetivosDoPerfil(perfil);
  if (!principal || !inicioCiclo() || diaDoCiclo(inicioCiclo()) > DIAS_PARTIDA) return null;
  try {
    if (localStorage.getItem(CHAVE_PARTIDA())) return null;
  } catch (_) {}
  const { partida, atalho } = objetivoDe(principal);
  const fechar = () => {
    try {
      localStorage.setItem(CHAVE_PARTIDA(), "1");
    } catch (_) {}
    somAba();
    faixa.remove();
    paineis.get("lente")?.focus({ preventScroll: true });
  };
  const ir = (e) => {
    somAcao();
    if (!atalho.href.endsWith("#cofre")) return;
    e.preventDefault(); // o Cofre é uma aba desta mesma página
    ativarAba("cofre", { rolar: true });
  };
  const faixa = card(
    "pf-partida",
    el("button", { type: "button", class: "pf-partida-x", "aria-label": "Fechar: seu ponto de partida", text: "×", onClick: fechar }),
    el("p", { class: "pf-rotulo", text: "Seu ponto de partida na comunidade" }),
    el("p", {}, ...textoRico(partida)),
    complementar ? el("p", { class: "pf-partida-2" }, ...textoRico(objetivoDe(complementar).segundo)) : null,
    el("div", { class: "pf-partida-acoes" }, el("a", { class: "pf-partida-link", href: atalho.href, text: `${atalho.cta} →`, onClick: ir }), el("button", { type: "button", class: "pf-partida-ok", text: "Entendi", onClick: fechar }))
  );
  return faixa;
}

let dadosLente = null;
function cardProximoPasso() {
  const c = card("pf-passo");
  desenharProximoPasso(c);
  return c;
}
// O Contraponto do ciclo existe uma vez só na tela. Enquanto ele é o próximo passo, mora aqui (pergunta à vista
// e campo que abre no botão); respondido, volta para o acordeão do card da Lente com a resposta salva.
let cp = null; // { pensador, pergunta, resposta, area, ancora, casa, item }
let cpAberto = false;
let cpSeguraAte = 0; // depois de salvar, deixa a confirmação na tela antes de trocar o passo
// Retrato do filósofo (arte de assets/filosofos/, a mesma das lentes). Sem imagem: medalhão com as iniciais.
function retratoFilosofo(pensador) {
  const box = el("span", { class: "pf-retrato", "data-filosofo": pensador.slug, "aria-hidden": "true" });
  const medalhao = () => {
    box.classList.add("sem-foto");
    box.replaceChildren(el("span", { text: iniciaisLente(pensador.nome) }));
  };
  const img = el("img", { alt: "", width: "72", height: "72", decoding: "async", draggable: "false" });
  img.addEventListener("error", medalhao);
  box.append(img);
  img.src = imagemLente(pensador.slug);
  return box;
}

// Mini-identidade do Contraponto dentro do painel de resposta: com quem a pessoa está dialogando.
function identidadeContraponto(pensador) {
  return el(
    "div",
    { class: "pf-cp-id" },
    retratoFilosofo(pensador),
    el("div", {}, el("span", { class: "pf-pilula-ambar", text: "Contraponto do ciclo" }), el("strong", { text: pensador.nome }))
  );
}

function desenharProximoPasso(c) {
  // Não redesenha enquanto a pessoa escreve a resposta.
  if (cp && document.activeElement === cp.area) return;
  if (Date.now() < cpSeguraAte) return;
  const dyn = passoDinamico(dadosLente);
  const p = dyn || proximoPasso(perfil?.tempo_semanal, perfil?.objetivo_comunidade);
  const ehCp = dyn?.acao === "contraponto";
  const cabeca = [
    el(
      "div",
      { class: "pf-passo-topo" },
      ehCp ? retratoFilosofo(cp.pensador) : null,
      el(
        "div",
        { class: "pf-passo-tit" },
        el("span", { class: "pf-pilula-ambar", text: p.kicker }),
        el("p", { class: "pf-rotulo", text: "Seu próximo passo recomendado" }),
        el("h3", { text: p.t })
      )
    ),
  ];
  const seta = () => el("span", { class: "pf-seta", "aria-hidden": "true", text: "→" });
  if (ehCp) {
    const gaveta = el("div", { class: "pf-ac-painel", id: "pf-passo-resposta" }, el("div", { class: "pf-ac-inner" }, cp.resposta));
    const cta = el("button", { type: "button", class: "an-btn pf-cta", "aria-expanded": "false", "aria-controls": "pf-passo-resposta" }, p.cta, seta());
    const abrir = () => {
      cpAberto = true;
      gaveta.inert = false;
      gaveta.parentElement?.classList.add("aberto");
      cta.hidden = true;
    };
    gaveta.inert = true;
    cta.addEventListener("click", () => {
      somAcao();
      abrir();
      cp.area.focus({ preventScroll: true }); // no mesmo toque: o iPhone só abre o teclado assim (a rolagem é do teclado-campo.js)
    });
    cp.item.hidden = true;
    c.replaceChildren(...cabeca, cp.pergunta, cta, el("div", { class: "pf-passo-gaveta" }, gaveta));
    if (cpAberto) abrir();
    return;
  }
  if (cp) {
    cpAberto = false;
    cp.casa.append(cp.pergunta, cp.resposta);
    cp.item.hidden = false;
  }
  const cta = dyn?.acao
    ? el("button", { type: "button", class: "an-btn pf-cta", onClick: () => irParaAcao(dyn) }, p.cta, seta())
    : el("a", { class: "an-btn pf-cta", href: dyn?.href || "conteudos.html#analises", onClick: () => somAcao() }, p.cta, seta());
  c.replaceChildren(...cabeca, el("p", { text: p.d }), ...(p.motivo ? [el("p", { class: "pf-passo-motivo", text: p.motivo })] : []), cta);
}

// Ponto de treino do Contraponto: o critério com a definição oficial, ou o hábito do Bloco B.
function blocoPonto(ponto) {
  return el(
    "div",
    { class: "pf-ponto" },
    el("small", { text: "Ponto de treino atual" }),
    el("p", {}, el("strong", { text: ponto.definicao ? `${ponto.rotulo}: ` : ponto.rotulo }), ponto.definicao ? ponto.definicao.replace(/^./, (l) => l.toLowerCase()) : null)
  );
}

// Âncora prática acima do campo: a convicção do Cofre (borrada, só com a autorização) ou uma linha de apoio.
// É só apoio visual: não entra em cálculo nenhum e não sai desta tela.
function pintarAncora() {
  if (!cp) return;
  const texto = sensiveis?.consentimento_lgpd ? sensiveis.conviccao_em_exame?.trim() : "";
  if (!texto) {
    cp.ancora.className = "pf-ancora-linha";
    cp.ancora.replaceChildren(el("p", { text: "Use uma opinião forte que você defendeu nos últimos dias (ou um debate da Biblioteca) como base para responder." }));
    return;
  }
  const { caixa, bt } = textoPrivado(texto);
  cp.ancora.className = "pf-ancora";
  cp.ancora.replaceChildren(
    el("div", { class: "pf-ancora-topo" }, el("strong", { text: "Sua convicção no Cofre (privada)" }), bt),
    caixa,
    el("small", { text: "Apoio visual só para você testar aqui — não entra no cálculo da sua Lente." })
  );
}

function cardLenteDetalhes(dados) {
  const { lente, porque, cicloNum, cp: { pensador, pergunta, placeholder, classica, pontoTreino, caixa, porque: porqueCp } } = dados;
  const slugCad = SLUG_CONTRAPONTO(cicloNum);
  const existente = caderno.find((r) => r.conteudo_slug === slugCad && r.caixa_id === caixa);
  const area = el("textarea", { rows: "4", maxlength: "4000", "aria-label": `Sua resposta à pergunta de ${pensador.nome}`, placeholder });
  area.value = existente?.texto || "";
  const aviso = el("p", { class: "pf-lente-msg", role: "status" });
  const salvar = el("button", { type: "button", class: "an-btn", text: "Salvar no Caderno" });
  manterAcimaDoTeclado(area, salvar);
  salvar.addEventListener("click", async () => {
    const texto = area.value.trim();
    if (!texto) {
      aviso.textContent = "Escreva sua resposta antes de salvar.";
      return;
    }
    salvar.disabled = true;
    aviso.textContent = "Salvando…";
    const linha = { user_id: usuario.id, conteudo_slug: slugCad, caixa_id: caixa, lente: ["Contraponto de Treino", pensador.nome, classica ? "" : pontoTreino.rotulo].filter(Boolean).join(" · ").slice(0, 160), texto };
    const { data, error } = await getClient().from("caderno_friccao").upsert(linha, { onConflict: "user_id,conteudo_slug,caixa_id" }).select().maybeSingle();
    salvar.disabled = false;
    if (error) {
      aviso.textContent = `Não deu para salvar agora. ${traduzirErro(error)}`;
      return;
    }
    const nova = data || { ...linha, updated_at: new Date().toISOString() };
    caderno = [nova, ...caderno.filter((r) => !(r.conteudo_slug === slugCad && r.caixa_id === caixa))];
    if (cadernoCard) desenharCaderno(cadernoCard);
    aviso.textContent = "Salvo no seu Caderno de Fricção.";
    somConquista();
    area.blur();
    cpSeguraAte = Date.now() + 1800;
    setTimeout(() => {
      const passo = document.querySelector(".pf-passo");
      if (passo) desenharProximoPasso(passo);
    }, 1900);
    registrarEvento("contraponto_respondido", `ciclo-${cicloNum}`);
  });

  const ancora = el("div");
  const casa = el("div", { class: "pf-cp" }, identidadeContraponto(pensador));
  cp = {
    pensador,
    area,
    casa,
    ancora,
    pergunta: el(
      "div",
      { class: "pf-cp-pergunta" },
      classica ? null : blocoPonto(pontoTreino),
      el("p", { class: "pf-lente-cp" }, el("strong", { text: `${pensador.nome} pergunta:` })), // no próximo passo o nome já está no topo
      el("blockquote", { class: "pf-lente-pergunta", text: pergunta })
    ),
    resposta: el(
      "div",
      { class: "pf-cp-resposta" },
      el("p", { class: "pf-lente-porque" }, el("strong", { text: "Por que este contraponto te desafia agora: " }), porqueCp),
      ancora,
      el("div", { class: "pf-lente-resp" }, area, el("div", { class: "pf-lente-acoes" }, salvar), aviso)
    ),
    item: acordeao("Seu Contraponto de Treino", casa),
  };
  casa.append(cp.pergunta, cp.resposta);
  pintarAncora();

  return card(
    "pf-lente-det-card",
    el("p", { class: "pf-rotulo", text: `Lente do Ciclo ${cicloNum} · ${lente.nome}` }),
    el("p", { class: "pf-lente-treina" }, el("strong", { text: "Neste ciclo, a lente treina: " }), lente.treina),
    el(
      "div",
      { class: "pf-acordeao" },
      acordeao(
        "Por que esta lente apareceu no seu Ciclo",
        el("ul", { class: "pf-lente-lista" }, ...porque.map((t) => el("li", { text: t }))),
        el("p", { class: "pf-lente-nota", text: "A lente sai só dos seus hábitos, da sua prática no desafio, da habilidade que você escolheu e das microcalibrações. Não usa nada do que você contou sobre fé ou trajetória. Não é nota nem rótulo: é a companhia de mesa deste ciclo e muda com o seu treino." })
      ),
      cp.item
    )
  );
}

function cardEspelho() {
  const e = espelho(ciclo?.bloco_b, ciclo?.bloco_c);
  const leitura = LEITURAS_ESPELHO[e.tipo];
  const firmeza = e.mediaHabitos >= 4.5 ? "Hábitos que você já sente firmes" : e.mediaHabitos >= 3.5 ? "Hábitos em construção" : "Hábitos que você quer firmar";
  const praticaTxt = `${e.alc} de 3 alcances lidos como a referência · ${e.perto} de 5 critérios perto da referência`;
  return card(
    "pf-espelho",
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
      cartaoCurto("Ponto forte", e.forte),
      cartaoCurto("Hábito-foco dos 90 dias", e.foco)
    ),
    blocoMicroEspelho()
  );
}

// Card curto: o hábito à vista e a explicação ao toque (aberto, ocupa a linha inteira).
function cartaoCurto(rot, { t, d }) {
  return el("details", { class: "pf-curto" }, el("summary", { onClick: () => somAba() }, el("h5", { text: rot }), el("strong", { text: t })), el("p", { text: d }));
}

// Direção da microcalibração mais recente: alinhada, confiança à frente ou cautela maior.
function blocoMicroEspelho() {
  const dir = direcaoCalibracao(calibracao);
  if (!dir) return null;
  const l = LEITURAS_MICRO[dir.tipo];
  const m = referenciaDe(calibracao);
  return el(
    "div",
    { class: `pf-leitura pf-leitura-micro ${dir.tipo}` },
    el("small", { text: `${m.guia ? "Micro-auditoria" : "Microcalibração"} mais recente · ${m.titulo} · confiança ${calibracao.confianca_pct}%` }),
    el("h4", { text: l.t }),
    el("p", { text: l.d })
  );
}

// Quantas das 12 lentes já foram a sua lente de verdade (prévia do admin não conta).
const lentesDescobertas = () => new Set([ciclo?.lente_slug, perfil?.lente_atual, ...lentesCiclos].filter((s) => lenteDe(s)));
function contadorLentes() {
  const vistas = lentesDescobertas();
  const n = Math.max(1, vistas.size);
  return el(
    "div",
    { class: "pf-lentes-conta", role: "img", "aria-label": `${n} de ${LENTES.length} lentes descobertas` },
    el("span", { class: "pf-lentes-pontos", "aria-hidden": "true" }, ...LENTES.map((l) => el("i", { class: vistas.has(l.slug) ? "on" : "" }))),
    el("span", { "aria-hidden": "true", text: `${n} de ${LENTES.length} lentes descobertas` })
  );
}

/* =====================================================================
   ABA RÉGUA · métricas auto-referenciadas (nunca soma, nunca ranking)
   ===================================================================== */
const DIA_MS = 24 * 60 * 60 * 1000;
const SEMANAS = 12;

// Datas de atividade real do membro: Caderno, Mural, microcalibrações, Cofre, marcos dos debates e 3 minutos reais de leitura ou audiobook.
function datasDeAtividade() {
  const prog = progressoDaConta();
  const marcos = Object.values(prog).flatMap((d) => Object.values(d?.checkpoints || {}));
  return [
    ...caderno.map((r) => r.updated_at || r.created_at),
    ...meusPosts.map((p) => p.created_at),
    ...calibracoes.map((c) => c.updated_at || c.created_at),
    progresso?.updated_at,
    ...(jornada?.eventos || []).filter((e) => e.tipo === "leitura_engajada").map((e) => e.criado_em),
    ...marcos,
  ]
    .map((v) => new Date(v))
    .filter((d) => !Number.isNaN(d.getTime()));
}

function cardCadencia() {
  const inicio = inicioCiclo() || new Date();
  // A S12 vai até o dia 90: são 12 semanas e mais 6 dias, e a prática desses dias também conta.
  const ativas = new Set(
    datasDeAtividade()
      .map((d) => diasCorridos(inicio, d) + 1)
      .filter((n) => n >= 1 && n <= CICLO_DIAS)
      .map((n) => semanaDoCiclo(n) - 1)
  );
  const dia = diaDoCiclo(inicioCiclo());
  const atual = semanaDoCiclo(dia) - 1;
  const grade = el(
    "ol",
    { class: "pf-cadencia" },
    ...Array.from({ length: SEMANAS }, (_, w) => {
      const estado = ativas.has(w) ? "com prática" : w > atual ? "ainda vai chegar" : "sem registro";
      return el(
        "li",
        { class: `pf-semana${ativas.has(w) ? " ativa" : ""}${w === atual ? " atual" : ""}${w > atual ? " futura" : ""}`, style: `--w:${w}`, "aria-label": `Semana ${w + 1}: ${estado}${w === atual ? " (semana atual)" : ""}` },
        el("i", { "aria-hidden": "true" }),
        // Rótulo só nas pontas e na semana atual: a linha fica limpa.
        el("span", { "aria-hidden": "true", text: w === 0 || w === atual || w === SEMANAS - 1 ? `S${w + 1}` : "" })
      );
    })
  );
  aoAparecer(grade, () => grade.classList.add("acesa"));
  const hab = habilidadeDe(perfil?.habilidade_foco);
  return card(
    "pf-cadencia-card",
    el("p", { class: "pf-rotulo", text: "Cadência do Ciclo · 12 semanas" }),
    el("div", { class: "pf-ciclo-topo" }, el("b", { text: `Dia ${dia} de ${CICLO_DIAS} · semana ${atual + 1} de ${SEMANAS}` }), el("span", { text: `${CICLO_DIAS - dia} dias pela frente` })),
    medidor("ciclo", "Percurso até a reavaliação"),
    grade,
    el("p", { class: "pf-nota", text: "São 90 dias até a reavaliação. Cada semana (S1 a S12) acende quando você pratica: debate, leitura, audiobook, Caderno, Mural, Cofre ou calibração. Semana sem registro não apaga nada." }),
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
}

/* ---------- Régua CC-MET: entrada (anamnese, fantasma) × última microcalibração (barra) ---------- */
// Cada critério fica separado. Como os dois exercícios têm argumentos diferentes, a comparação
// honesta é a DISTÂNCIA até a referência de cada um, critério por critério (nunca uma soma).
const pct = (v) => `${Math.max(0, Math.min(100, ((Number(v) || 0) / 5) * 100)).toFixed(1)}%`;

function cardRegua() {
  const notas = ciclo?.bloco_c?.ccmet || {};
  const micro = calibracao ? referenciaDe(calibracao) : null;
  const temCal = Boolean(micro);
  const lista = el("div", { class: "pf-regua" });
  CCMET.forEach((c) => {
    const v = Number(notas[c.k]) || 0;
    const vc = temCal ? Number(calibracao[c.k]) || 0 : 0;
    const rc = temCal ? micro.ref[c.k] : c.ref;
    const hoje = temCal ? vc : v;

    let tendencia = null;
    if (temCal && v && vc) {
      const dE = Math.abs(v - c.ref);
      const dC = Math.abs(vc - rc);
      tendencia = dC < dE ? ["mais-perto", "Mais perto da referência"] : dC > dE ? ["mais-longe", "Mais longe da referência"] : ["igual", "Mesma distância"];
    }

    const trilho = el(
      "span",
      { class: "pf-regua-trilho", "aria-hidden": "true", style: `--hoje:${pct(hoje)};--ref:${pct(rc)};--entrada:${pct(v)};--ref-entrada:${pct(c.ref)}` },
      el("i", { class: "pf-regua-fill" }),
      el("span", { class: "pf-regua-ref" }),
      temCal && c.ref !== rc ? el("span", { class: "pf-regua-ref-entrada" }) : null,
      temCal && v ? el("span", { class: "pf-regua-fantasma" }) : null
    );
    const nota = el(
      "div",
      { class: "pf-crit-nota", id: `nota-${c.k}`, hidden: true },
      el("span", {}, el("b", { text: "O que avalia: " }), c.avalia),
      el("span", {}, el("b", { text: "Na entrada (desafio da anamnese): " }), c.leitura),
      el("span", { text: comparar(v, c.ref) }),
      temCal ? el("span", {}, el("b", { text: `Na última calibração (${micro.titulo}): ` }), micro.leituras?.[c.k] || comparar(vc, rc)) : null,
      temCal && micro.leituras ? el("span", { text: comparar(vc, rc) }) : null
    );
    const botao = el(
      "button",
      { type: "button", class: "pf-crit-bt", "aria-expanded": "false", "aria-controls": `nota-${c.k}` },
      el(
        "span",
        { class: "pf-crit-topo" },
        el("span", { text: c.t }),
        tendencia ? el("small", { class: `pf-tend ${tendencia[0]}`, text: tendencia[1] }) : el("small", { text: v ? `Você: ${v} de 5 · Referência: ${c.ref}` : "Sem resposta" })
      ),
      trilho,
      temCal
        ? el("span", { class: "pf-barra-rot" }, el("span", { class: "rot-entrada", text: `Entrada ${v || "—"} · ref. ${c.ref}` }), el("span", { class: "rot-hoje", text: `Última calibração ${vc || "—"} · ref. ${rc}` }))
        : null
    );
    const item = el("div", { class: "pf-crit" }, botao, nota);
    botao.addEventListener("click", () => {
      const abrir = nota.hidden;
      somAba();
      nota.hidden = !abrir;
      botao.setAttribute("aria-expanded", String(abrir));
      item.classList.toggle("aberto", abrir);
    });
    lista.append(item);
  });
  // Anima quando a régua aparece: as 5 barras crescem com 70ms de diferença entre elas.
  aoAparecer(lista, () => {
    lista.classList.add("viva");
    if (!calmo()) tocar("barra");
  });
  return card(
    "pf-regua-card",
    el("p", { class: "pf-rotulo", text: temCal ? "Sua Régua CC-MET · entrada × última calibração" : "Sua Régua CC-MET · Ciclo 1" }),
    el("p", {
      text: temCal
        ? "Critério por critério, quanto a sua leitura ficou perto da referência na entrada e na calibração mais recente (microcalibração de um debate ou micro-auditoria de um guia). Os cinco ficam separados de propósito. Toque em um critério para abrir a nota."
        : "Como você calibrou o argumento do desafio, critério por critério. Os cinco ficam separados de propósito: um argumento pode ser forte num e fraco no outro. Toque em um critério para abrir a nota.",
    }),
    lista,
    el(
      "div",
      { class: "pf-legenda", "aria-hidden": "true" },
      temCal ? el("span", { class: "fant", text: "Entrada (anamnese)" }) : null,
      el("span", { class: "sua", text: temCal ? "Última calibração" : "Sua calibração" }),
      el("span", { class: "refl", text: "Referência pedagógica" })
    ),
    temCal ? null : el("p", { class: "pf-nota", text: "Faça a microcalibração de um debate ou a micro-auditoria de um guia para ver aqui a sua evolução critério por critério." })
  );
}

// Histórico da pergunta final dos guias. É só registro: o que entra na Régua e no ponto de treino é a micro-auditoria.
function cardCalibracaoGuias() {
  const feitas = calibracoes.filter((c) => ehGuia(c.conteudo_slug) && Number.isFinite(c.respostas_json?.confianca_final));
  if (!feitas.length && !auditorias.length) return "";
  return card(
    "pf-calib-guias",
    el("p", { class: "pf-rotulo", text: "Calibração nos livros · só você enxerga" }),
    el("p", { text: "Quanta confiança você tinha na sua resposta antes e depois de cada guia. Mudar ou manter não é acerto nem erro." }),
    feitas.length
      ? el(
          "ul",
          { class: "pf-calib-lista" },
          ...feitas.map(({ conteudo_slug: slug, respostas_json: r, updated_at: em }) =>
            el(
              "li",
              {},
              el("a", { class: "link-seta", href: `conteudos.html#ler=${encodeURIComponent(slug)}`, text: tituloDe(slug) }),
              el("strong", { text: Number.isFinite(r.confianca_inicial) ? `Antes ${r.confianca_inicial}% · Depois ${r.confianca_final}%` : `Depois ${r.confianca_final}%` }),
              em ? el("small", { text: new Date(em).toLocaleDateString("pt-BR") }) : null
            )
          )
        )
      : null,
    auditorias.length ? el("p", { class: "pf-nota", text: "Você já fez micro-auditoria nos 5 critérios. A mais recente aparece na sua Régua." }) : null
  );
}

function comparar(v, ref) {
  if (!v) return "";
  const d = v - ref;
  if (Math.abs(d) <= 1) return "Sua leitura ficou perto da referência. Esse é um hábito em prática.";
  if (d > 1) return "Você deu mais força a este critério do que a referência. Ponto de treino: perguntar se a razão realmente sustenta a conclusão, e não só se ela soa bem.";
  return "Você foi mais exigente que a referência aqui. Vale conferir se a frase não está cumprindo este critério melhor do que pareceu.";
}

/* ---------- 3 Indicadores de Prática ----------
   Leem a chave local da ponte de checkpoints (cc-progresso-debates, ver docs/ponte-checkpoints.md)
   somada ao Caderno, ao Cofre e ao Mural. Cada indicador fica separado; marcos, nunca nota. */
const MARCOS_PERCURSO = [
  ["bloco_1_concluido", "Bloco 1"],
  ["bloco_2_concluido", "Bloco 2"],
];
const MARCOS_DISCIPLINA = [
  ["espelho_protocolo_ok", "Espelho do protocolo"],
  ["exercicio_destravado", "Exercício destravado"],
  ["exercicio_transferencia_ok", "Transferência"],
];

function pontos(itens) {
  return el(
    "ul",
    { class: "pf-marcos" },
    ...itens.map(([rot, feito]) => el("li", { class: feito ? "feito" : "", "aria-label": `${rot}: ${feito ? "feito" : "em aberto"}` }, el("i", { "aria-hidden": "true" }), el("span", { text: rot })))
  );
}

function cardIndicadores() {
  const prog = progressoDaConta();
  const reflexoesPor = new Map();
  for (const r of caderno) {
    if (!String(r.texto || "").trim() || foraDosDebates(r.conteudo_slug) || ehGuia(r.conteudo_slug)) continue;
    reflexoesPor.set(r.conteudo_slug, (reflexoesPor.get(r.conteudo_slug) || 0) + 1);
  }
  const slugs = [...new Set([...Object.keys(prog), ...reflexoesPor.keys()])];
  const linhaDebate = (slug, marcos, extra) => {
    const cps = prog[slug]?.checkpoints || {};
    return el("div", { class: "pf-ind-debate" }, el("small", { text: tituloDe(slug) }), pontos([...marcos.map(([k, t]) => [t, Boolean(cps[k])]), ...extra]));
  };
  const vazio = el("p", { class: "pf-ind-vazio", text: "Abra um debate na Biblioteca: os marcos aparecem aqui conforme você avança." });

  const percurso = slugs.length ? slugs.map((s) => linhaDebate(s, MARCOS_PERCURSO, [["Reflexão no Caderno", reflexoesPor.has(s)]])) : [vazio.cloneNode(true)];
  const disciplina = slugs.filter((s) => prog[s]).map((s) => linhaDebate(s, MARCOS_DISCIPLINA, []));
  const passos = progresso?.protocolo_passos || {};
  const feitos = PROTOCOLO.filter((p) => passos[p.k]).length;
  const cofre = el(
    "div",
    { class: "pf-ind-debate" },
    el("small", { text: "Cofre da Convicção" }),
    el("span", { class: "pf-ind-barra", role: "img", "aria-label": `Protocolo do Cofre: ${feitos} de 6 passos`, style: `--p:${((feitos / 6) * 100).toFixed(1)}%` }, el("i")),
    el("span", { class: "pf-ind-rot", text: `${feitos} de 6 passos do protocolo` })
  );
  const respostas = meusPosts.filter((p) => p.parent_id).length;
  const contribuicoes = meusPosts.filter((p) => !p.parent_id).length;
  const pautas = meusPosts.filter((p) => p.destaque_pauta).length;
  const numero = (n, t) => el("div", { class: "pf-ind-num" }, el("b", { text: String(n) }), el("span", { text: t }));

  const bloco = (cls, titulo, desc, ...corpo) =>
    el("section", { class: `pf-ind ${cls}`, "aria-label": titulo }, el("h4", { text: titulo }), el("p", { class: "pf-ind-desc", text: desc }), ...corpo);
  const box = el(
    "div",
    { class: "pf-inds" },
    bloco("pf-ind-percurso", "Percurso de Profundidade", "Até onde você foi dentro de cada debate.", ...percurso),
    bloco("pf-ind-disciplina", "Disciplina do Protocolo", "Os exercícios que pedem método, passo a passo.", ...(disciplina.length ? disciplina : [vazio.cloneNode(true)]), cofre),
    bloco(
      "pf-ind-investigacao",
      "Investigação Recíproca",
      "Como você conversa com o raciocínio dos colegas no Mural.",
      el("div", { class: "pf-ind-nums" }, numero(respostas, respostas === 1 ? "resposta a colega" : "respostas a colegas"), numero(contribuicoes, contribuicoes === 1 ? "contribuição" : "contribuições"), numero(pautas, pautas === 1 ? "virou pauta" : "viraram pauta"))
    )
  );
  aoAparecer(box, () => box.classList.add("viva"));
  return card(
    "pf-inds-card",
    el("p", { class: "pf-rotulo", text: "Indicadores de prática" }),
    el("p", { text: "Três frentes de treino, cada uma por si. Nada aqui vira nota nem se compara com ninguém." }),
    box
  );
}

/* ---------- Estágio do membro e frutos ---------- */
// Vem do banco (função meu_estagio). Até a resposta chegar, ou se ela falhar, vale o que o Perfil já carregou:
// o último estágio guardado e os passos que dá para ver daqui. `nivel` é a posição em ESTAGIOS (1 a 5).
let estagioAtual = null;
function estagioInicial() {
  const ativos = selosAtivos();
  const nivel = Math.max(posEstagio("raiz"), posEstagio(perfil?.estagio)); // esta página só abre com a Anamnese feita
  return {
    nivel,
    estagio: ESTAGIOS[nivel - 1].k,
    frutos: 0,
    passos: {
      anamnese: true,
      caderno: ativos.friccao,
      debate: ativos.debate || guiasConcluidos.size > 0,
      cofre: ativos.protocolo,
      micro: ativos.calibracao || [...guiasConcluidos].some((s) => calibracoes.some((c) => c.conteudo_slug === s && referenciaDe(c))),
      investigacao: ativos.investigacao,
      reavaliacao: (perfil?.anamnese_ciclo_atual || 1) > 1,
    },
  };
}

// Só admin: ?estagio=semente|raiz|broto|tronco|fruto mostra a tela naquele estágio, sem gravar nada.
function estagioPrevia() {
  if (!ehAdmin()) return null;
  const nivel = posEstagio(new URLSearchParams(location.search).get("estagio"));
  if (!nivel) return null;
  const passos = Object.fromEntries(ESTAGIOS.flatMap((e, i) => e.passos.map(([k]) => [k, i < nivel || (i === nivel && ["caderno", "micro"].includes(k))])));
  return { nivel, estagio: ESTAGIOS[nivel - 1].k, frutos: nivel === ESTAGIOS.length ? 1 : 0, passos, previa: true };
}
const estagioNaTela = () => estagioPrevia() || estagioAtual;

// Onde cada passo da trilha se faz. Caderno, exercício, microcalibração e Mural moram dentro do leitor do debate.
function acaoDoPasso(passo) {
  if (passo === "cofre") return { rotulo: "Abrir o Cofre", ir: () => irParaBloco("cofre", ".pf-protocolo") };
  if (passo === "reavaliacao") return { rotulo: "Ver a reavaliação", ir: () => irParaBloco("conta", ".pf-reav") };
  const prog = progressoDaConta();
  const debates = conteudosLista.filter((c) => c.tipo === "analise_debate").map((c) => c.slug);
  const concluido = (s) => Boolean(prog[s]?.checkpoints?.exercicio_transferencia_ok);
  const iniciado = (s) => Boolean(prog[s]?.checkpoints && Object.keys(prog[s].checkpoints).length);
  const comMicro = debates.filter((s) => microDe(s));
  const slug = {
    caderno: debates.find(iniciado) || comMicro[0] || debates[0],
    debate: debates.find((s) => iniciado(s) && !concluido(s)) || comMicro.find((s) => !concluido(s)) || debates.find((s) => !concluido(s)),
    micro: comMicro.find(concluido) || comMicro.find(iniciado) || comMicro[0],
    investigacao: debates.find(iniciado) || comMicro[0] || debates[0],
  }[passo];
  const rotulo = { caderno: "Escrever no Caderno", debate: slug && iniciado(slug) ? "Continuar o debate" : "Abrir o debate", micro: "Fazer a microcalibração", investigacao: "Ir para o Mural" }[passo];
  // O som do botão termina antes de a página trocar.
  const ir = (href) => () => (marcarOrigem("perfil"), setTimeout(() => (location.href = href), 180));
  if (slug) return { rotulo, ir: ir(`conteudos.html#ler=${encodeURIComponent(slug)}`) };
  // Sem debate que sirva: um guia cumpre o mesmo passo.
  const guia = conteudosLista.find((c) => ehGuia(c.slug) && c.publicado !== false && !guiasConcluidos.has(c.slug));
  if (guia) return { rotulo: "Abrir um Guia", ir: ir(`conteudos.html#ler=${encodeURIComponent(guia.slug)}`) };
  return { rotulo: "Ir para a Biblioteca", ir: ir("conteudos.html#biblioteca") };
}

let trilha = null;
function barraTrilha() {
  trilha = criarTrilha({
    estado: estagioNaTela,
    dia: () => diaDoCiclo(inicioCiclo()),
    cofre: passosFeitos,
    acao: acaoDoPasso,
    uid: () => usuario.id,
  });
  return trilha.barra;
}
function pintarEstagio() {
  const c = document.querySelector(".pf-estagio-card");
  if (c) desenharEstagio(c);
  pintarChipEstagio();
  trilha?.pintar();
}
async function atualizarEstagio(zerar = false) {
  try {
    const { data, error } = await getClient().rpc("meu_estagio", zerar ? { p_zerar: true } : {});
    if (error || !data?.passos) return;
    estagioAtual = { ...data, nivel: posEstagio(data.estagio) || 1 };
  } catch (_) {
    return;
  }
  pintarEstagio();
  trilha?.conferir();
}

function pintarChipEstagio() {
  const chip = document.querySelector(".pf-chip-estagio");
  const nome = nomeEstagio(estagioNaTela()?.estagio);
  if (!chip) return;
  chip.hidden = !nome;
  chip.textContent = nome;
  chip.setAttribute("aria-label", `Seu estágio: ${nome}. Ver os estágios`);
}

function cardEstagio() {
  const c = card("pf-estagio-card");
  desenharEstagio(c);
  return c;
}

function desenharEstagio(c) {
  const e = estagioNaTela();
  c.hidden = !e;
  if (!e) return;
  const { nivel, frutos, passos } = e;
  const linha = (e, i) => {
    const feito = i < nivel;
    const situacao = i === nivel - 1 ? "Você está aqui" : i === nivel ? "Próximo" : "";
    return el(
      "li",
      { class: `pf-est${feito ? " feito" : ""}${i === nivel - 1 ? " atual" : ""}`, "aria-current": i === nivel - 1 ? "step" : null },
      el("span", { class: "pf-est-no", "aria-hidden": "true", text: String(i + 1) }),
      el(
        "div",
        {},
        el("strong", {}, e.t, situacao ? el("small", { text: situacao }) : null),
        el("ul", {}, ...e.passos.map(([k, t]) => {
          const ok = feito || passos[k];
          return el("li", { class: ok ? "ok" : null }, comIcone("pf-est-ico", ok ? IC.check : ""), el("span", { text: t }), el("span", { class: "so-leitor", text: ok ? " (feito)" : " (falta)" }));
        }))
      )
    );
  };
  c.replaceChildren(
    el("p", { class: "pf-rotulo", text: "Seu estágio" }),
    el("p", { text: "Os estágios mostram o que você já praticou e sua evolução até agora." }),
    el("ol", { class: "pf-ests" }, ...ESTAGIOS.map(linha)),
    el(
      "div",
      { class: `pf-frutos${frutos ? " tem" : ""}` },
      el("b", { text: String(frutos || 0) }),
      el(
        "p",
        {},
        el("strong", { text: frutos === 1 ? "fruto" : "frutos" }),
        "O Fruto é o quinto estágio. Cada ciclo de 90 dias fechado com a reavaliação gera um fruto. Só você vê esse número."
      )
    )
  );
}

/* ---------- Selos Epistêmicos Pessoais ---------- */
// Selos ligados aos eventos reais do banco (eventos_jornada, PR C), com o progresso local e as
// tabelas do perfil como reserva (o selo acende mesmo antes da migration).
function selosAtivos() {
  const prog = progressoDaConta();
  const local = (k) => Object.values(prog).some((d) => d?.checkpoints?.[k]);
  return {
    anamnese: true,
    friccao: temEvento(jornada, "caderno_salvo") || caderno.some(reflexaoConta),
    // Primeiro debate concluído = Exercício de transferência feito (último marco da ponte de checkpoints).
    debate: temEvento(jornada, "exercicio_transferencia_ok") || local("exercicio_transferencia_ok"),
    espelho: temEvento(jornada, "espelho_protocolo_ok") || local("espelho_protocolo_ok"),
    protocolo: passosFeitos() === PROTOCOLO.length || protocolos.some((p) => p.concluido),
    calibracao: temEvento(jornada, "micro_concluida") || calibracoes.some((c) => !ehGuia(c.conteudo_slug)),
    investigacao: meusPosts.some((p) => p.parent_id),
    pauta: meusPosts.some((p) => p.destaque_pauta),
    reavaliacao: temEvento(jornada, "ciclo_reavaliado") || (perfil?.anamnese_ciclo_atual || 1) > 1 || Boolean(ciclo?.desfecho_conviccao),
    rigor: temEvento(jornada, "expedicao_concluida") || (jornada.expedicoes || []).some((x) => x.status === "concluida"),
  };
}

let selosTodos = false; // "Ver todos os selos" aberto?
const selosAbertos = new Set(); // selos com o critério à mostra

function cardSelos() {
  const c = card("pf-selos-card");
  desenharSelos(c);
  return c;
}

// Conquistados primeiro, depois até 3 em aberto (4 a 6 à vista); o resto fica atrás de "Ver todos".
function desenharSelos(c) {
  const ativos = selosAtivos();
  const conquistados = SELOS.filter((s) => ativos[s.k]);
  const abertos = SELOS.filter((s) => !ativos[s.k]);
  const visiveis = conquistados.length < 3 ? 4 : 6;
  const lista = [...conquistados, ...abertos].slice(0, selosTodos ? SELOS.length : visiveis);
  const focado = c.contains(document.activeElement) ? document.activeElement : null;
  const chaveFoco = focado?.dataset.selo || (focado?.classList.contains("pf-selos-mais") ? "mais" : null);

  const mais = el("button", {
    type: "button",
    class: "an-btn-2 pf-selos-mais",
    "aria-expanded": String(selosTodos),
    text: selosTodos ? "Mostrar menos" : `Ver todos os selos (${SELOS.length})`,
    onClick: () => {
      selosTodos = !selosTodos;
      somAba();
      desenharSelos(c);
    },
  });
  c.replaceChildren(
    el("p", { class: "pf-rotulo", text: "Selos epistêmicos pessoais" }),
    el("p", { text: "Sem comparação com ninguém: cada selo marca um passo seu contra o seu próprio ponto de partida." }),
    medidor("selo", `${conquistados.length} de ${SELOS.length} selos conquistados`),
    el("div", { class: "pf-selos" }, ...lista.map((s) => cartaoSelo(s, Boolean(ativos[s.k])))),
    mais
  );
  if (chaveFoco) (chaveFoco === "mais" ? mais : c.querySelector(`[data-selo="${chaveFoco}"]`))?.focus({ preventScroll: true });
}

function cartaoSelo(s, ativo) {
  const traco = TRACO_SELO[s.k] || TRACO_SELO.anamnese;
  const situacao = ativo ? "conquistado" : s.k === "protocolo" ? `em aberto, ${passosFeitos()} de ${PROTOCOLO.length} passos` : "em aberto";
  const criterio = el("small", { class: "pf-selo-criterio" }, s.d, el("b", { text: `Status: ${situacao}.` }));
  const no = el(
    "button",
    { type: "button", class: `pf-selo${ativo ? " ativo" : ""}`, "data-selo": s.k },
    comIcone("pf-selo-icone", ativo ? emblema3d(traco) : SVG(traco)),
    el("strong", { text: s.t }),
    el("span", { class: "pf-selo-estado", text: ativo ? "Conquistado" : "Em aberto" }),
    criterio
  );
  const pintar = () => {
    const aberto = selosAbertos.has(s.k);
    criterio.hidden = !aberto;
    no.setAttribute("aria-expanded", String(aberto));
  };
  no.addEventListener("click", () => {
    const abrir = !selosAbertos.has(s.k);
    if (abrir) selosAbertos.add(s.k);
    else selosAbertos.delete(s.k);
    somAba();
    pintar();
  });
  pintar();
  return no;
}

// Repinta os selos e a Faixa Bento já na tela (quando a jornada chega do banco ou algo muda).
function repintarSelos() {
  const c = document.querySelector(".pf-selos-card");
  if (c) desenharSelos(c);
  pintarBento();
}

function slotExpedicoes() {
  const caixa = el("section", { class: "pf-slot gm-exp-slot", "data-slot": "expedicoes-friccao", "aria-label": "Expedições de Fricção" });
  desenharExpedicoes(caixa, ctxExpedicoes());
  return caixa;
}
function ctxExpedicoes() {
  return {
    get jornada() {
      return jornada;
    },
    get caderno() {
      return caderno;
    },
    get pontoTreino() {
      return dadosLente?.cp?.pontoTreino;
    },
    get guias() {
      return guiasEmAberto();
    },
    aoMudar: (linhaCad) => {
      if (linhaCad) {
        caderno = [linhaCad, ...caderno.filter((r) => !(r.conteudo_slug === linhaCad.conteudo_slug && r.caixa_id === linhaCad.caixa_id))];
        if (cadernoCard) desenharCaderno(cadernoCard);
      }
      repintarSelos();
      const passo = document.querySelector(".pf-passo");
      if (passo) desenharProximoPasso(passo);
    },
  };
}

/* =====================================================================
   ABA COFRE: Cofre da Convicção + Protocolo + Caderno de Fricção
   ===================================================================== */
function cardCofre() {
  const c = card("pf-cofre");
  desenharCofre(c);
  return c;
}

// Texto privado borrado por padrão, com o botão Revelar/Ocultar (Cofre e âncora do Contraponto).
function textoPrivado(texto, aoRevelar) {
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
  bt.addEventListener("click", () => {
    const abrir = !caixa.classList.contains("revelada");
    if (abrir) somConquista();
    else somAba();
    pintar(abrir);
    if (abrir) aoRevelar?.();
  });
  return { caixa, bt };
}

function desenharCofre(c) {
  pintarAncora(); // a convicção pode ter sido trocada ou apagada
  const texto = sensiveis?.conviccao_em_exame?.trim() || "";
  const topo = el("div", { class: "pf-cofre-topo" }, comIcone("cadeado", IC.cadeado), el("div", {}, el("p", { class: "pf-rotulo pf-rotulo-justo", text: "Privado · só você enxerga" }), el("h3", { text: "Cofre da Convicção em Exame" })));

  let bloco;
  if (reflexaoLevada) {
    bloco = formConviccao(c, Boolean(texto), reflexaoLevada);
  } else if (texto) {
    const { caixa, bt } = textoPrivado(texto, marcarCofreVisto);
    const trocar = el("button", { type: "button", class: "an-btn-2", text: "Examinar outra convicção", onClick: () => (somAba(), bloco.replaceWith(formConviccao(c, true))) });
    bloco = el("div", {}, caixa, el("div", { class: "pf-cofre-acoes" }, bt, trocar));
  } else {
    bloco = formConviccao(c);
  }

  // Checklist (Zeigarnik): salva em tempo real em progresso_conteudos.
  const passos = progresso?.protocolo_passos || {};
  const contador = el("b", { text: "" });
  const porcento = el("b", { class: "pf-pct tom-protocolo", text: "" });
  const fluxo = el("span", { class: "pf-protocolo-barra", "aria-hidden": "true" }, el("i"));
  const atualizarContador = () => {
    const n = PROTOCOLO.filter((p) => passos[p.k]).length;
    contador.textContent = `${n}/6`;
    porcento.textContent = `${Math.round((n / 6) * 100)}%`;
    fluxo.style.setProperty("--p", `${((n / 6) * 100).toFixed(1)}%`);
  };
  const msg = el("p", { class: "an-erro", role: "status" });
  const itens = PROTOCOLO.map((p, i) => {
    const input = el("input", { type: "checkbox", name: p.k });
    input.checked = Boolean(passos[p.k]);
    input.addEventListener("change", async () => {
      passos[p.k] = input.checked;
      atualizarContador();
      if (input.checked) somConquista();
      else somAba();
      msg.textContent = "";
      const error = await salvarProtocolo(passos);
      if (error) {
        input.checked = !input.checked;
        passos[p.k] = input.checked;
        atualizarContador();
        msg.textContent = `Não salvou agora: ${traduzirErro(error)}`;
      }
      repintarSelos();
      if (!error) atualizarEstagio();
    });
    const check = el("span", { class: "pf-check", "aria-hidden": "true" });
    check.innerHTML = IC.check;
    return el("label", { class: "pf-passo-item" }, input, check, el("div", {}, el("strong", { text: `${i + 1}. ${p.t}` }), el("span", { text: p.d })));
  });
  atualizarContador();

  c.replaceChildren(
    topo,
    el("p", { class: "pf-cofre-legenda", text: "Cada um dos 6 passos marcados avança o protocolo. No fim dos 90 dias, você registra se manteve, restringiu ou mudou a convicção." }),
    bloco,
    el(
      "div",
      { class: "pf-protocolo" },
      el("div", { class: "pf-protocolo-topo" }, el("p", { class: "pf-rotulo pf-rotulo-justo", text: "Protocolo de 5 Passos + Hipótese Concorrente" }), el("span", { class: "pf-medida" }, contador, porcento)),
      fluxo,
      ...itens,
      msg
    ),
    el("p", { class: "pf-nota", text: "As três saídas valem o mesmo:" }),
    el("div", { class: "pf-desfechos", "aria-label": "Desfechos possíveis, todos com o mesmo valor" }, el("span", { text: "Manteve" }), el("span", { text: "Restringiu" }), el("span", { text: "Mudou" }))
  );
}

// Grava os 6 passos no registro do ciclo em curso. "concluido" quer dizer "já fechado uma vez neste ciclo":
// desmarcar um passo ou examinar outra convicção não apaga o selo.
async function salvarProtocolo(passos) {
  const linha = {
    user_id: usuario.id,
    conteudo_slug: slugCofre(perfil?.anamnese_ciclo_atual || 1),
    protocolo_passos: { ...passos },
    concluido: Boolean(progresso?.concluido) || PROTOCOLO.every((x) => passos[x.k]),
  };
  const { error } = await getClient().from("progresso_conteudos").upsert(linha, { onConflict: "user_id,conteudo_slug" });
  if (!error) {
    progresso = { ...(progresso || {}), ...linha, updated_at: new Date().toISOString() };
    protocolos = [...protocolos.filter((p) => p.conteudo_slug !== linha.conteudo_slug), progresso];
  }
  return error;
}

// Primeira convicção do ciclo ou, com `troca`, outra no lugar da atual (os 6 passos recomeçam).
// `inicial`: reflexão trazida do Espelho de um guia, só para a pessoa ajustar.
function formConviccao(c, troca = false, inicial = "") {
  const wrap = el("div", { class: "pf-conviccao" });
  const abrir = el("button", { type: "button", class: "an-btn-2", text: "Escolher uma convicção agora" });
  wrap.append(el("p", { text: "Você ainda não escolheu uma convicção para examinar neste ciclo. É opcional, privado e só você enxerga." }), abrir);
  const montarForm = () => {
    const consent = el("input", { type: "checkbox" });
    const area = el("textarea", { rows: "3", maxlength: "600", disabled: true });
    area.value = inicial;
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
      reflexaoLevada = "";
      const volta = guiaDeOrigem;
      guiaDeOrigem = "";
      const falhou = troca && (await salvarProtocolo({}));
      avisarDestino({
        destino: "cofre",
        de: salvar,
        texto: "Convicção trancada no seu Cofre. Só você vê e pode revisitar quando quiser.",
        acao: volta ? { rotulo: "Voltar para o guia", fazer: () => (location.href = volta) } : null,
      });
      desenharCofre(c);
      repintarSelos();
      if (falhou) c.querySelector(".pf-protocolo .an-erro").textContent = `A convicção foi trocada, mas os passos não recomeçaram: ${traduzirErro(falhou)}`;
    });
    const voltar = troca || inicial ? el("button", { type: "button", class: "an-btn-2", text: inicial && guiaDeOrigem ? "Cancelar e voltar para o guia" : "Cancelar", onClick: () => (inicial && guiaDeOrigem ? (location.href = guiaDeOrigem) : ((reflexaoLevada = ""), desenharCofre(c))) }) : "";
    wrap.replaceChildren(
      ...(inicial ? [el("p", { text: `Esta reflexão veio do seu Espelho${reflexaoOrigem}. Ajuste até virar uma convicção em uma frase. Nada foi guardado ainda.` })] : []),
      ...(troca ? [el("p", { text: "A frase nova entra no lugar da atual, e os 6 passos recomeçam. Se quiser guardar a frase atual, copie antes." })] : []),
      el("label", { class: "an-consent pf-consent-justo" }, consent, el("span", { text: "Autorizo salvar minhas respostas abaixo apenas para personalizar meu percurso privado (LGPD). Posso apagar com 1 clique quando quiser." })),
      el("label", { class: "an-campo pf-campo-espaco" }, el("span", { text: "Escolha 1 convicção sua que você aceita colocar na mesa nos próximos 90 dias (só você enxerga isso):" }), area),
      erro,
      el("div", { class: "pf-campo-espaco pf-cofre-acoes" }, voltar, salvar)
    );
  };
  if (troca || inicial) montarForm();
  else abrir.addEventListener("click", montarForm);
  return wrap;
}

/* ---------- Caderno de Fricção + exportação portátil ---------- */
function tituloDe(slug) {
  if (slug === SLUG_ATRITO) return "Atritos do dia";
  if (titulos.has(slug)) return titulos.get(slug);
  const cp = /^contraponto-ciclo-(\d+)$/.exec(slug);
  if (cp) return `Contraponto de Treino · Ciclo ${cp[1]}`;
  const ex = /^expedicao-(.+)$/.exec(slug);
  if (ex && expedicaoDe(ex[1])) return `Expedição · ${expedicaoDe(ex[1]).t}`;
  return String(slug).replace(/^a-/, "").replace(/[-_]+/g, " ").replace(/^./, (c) => c.toUpperCase());
}
// A lista vem do banco com o que a conta pode ver. Sem a lista (sem conexão), ninguém é dado como fora do ar.
const saiuDoAr = (slug) => conteudosLista.length > 0 && !titulos.has(slug) && !slug.startsWith("a-");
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

const ehAtrito = (r) => r.conteudo_slug === SLUG_ATRITO;
const tituloItem = (r) => (ehAtrito(r) && gatilhoAtrito(r.caixa_id)?.t) || r.lente || r.caixa_id;
const ATRITO_MIN = 15;
const ATRITO_MAX = 600;
const quando = (r) => (ehAtrito(r) ? dataCurta(r.created_at || r.updated_at) : `Atualizado em ${dataCurta(r.updated_at)}`);

/* Atrito do dia: um momento real fora da tela. Fica só no Caderno: sem Sementes, sem telemetria e sem contar
   para o estágio ou o selo (que vêm das análises). A semana da Cadência acende como nas outras entradas. */
let atritoAberto = null; // formulário aberto: sobrevive ao redesenho do Caderno, com o texto que a pessoa já escreveu
let filtroCaderno = "todos";

function mudouAtrito() {
  desenharCaderno(cadernoCard);
  document.querySelector(".pf-cadencia-card")?.replaceWith(cardCadencia());
}

function fecharAtrito() {
  atritoAberto = null;
  desenharCaderno(cadernoCard);
  cadernoCard.querySelector(".pf-atrito-novo")?.focus();
}

function abrirAtrito() {
  atritoAberto ||= formAtrito();
  desenharCaderno(cadernoCard);
  const area = atritoAberto.querySelector("textarea");
  atritoAberto.scrollIntoView({ block: "nearest", behavior: calmo() ? "auto" : "smooth" });
  area.focus({ preventScroll: true });
}

function botaoAtrito() {
  return el("button", {
    type: "button",
    class: "an-btn-2 pf-atrito-novo",
    text: "+ Registrar um atrito do dia",
    hidden: Boolean(atritoAberto),
    onClick: () => {
      somAcao();
      atritoAberto = formAtrito();
      desenharCaderno(cadernoCard);
      atritoAberto.querySelector("input").focus({ preventScroll: true });
      atritoAberto.scrollIntoView({ block: "nearest", behavior: calmo() ? "auto" : "smooth" });
    },
  });
}

function formAtrito() {
  // Uma chave por formulário: tentar salvar de novo depois de uma falha não duplica o registro.
  const chave = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  let gatilho = GATILHOS_ATRITO[0];
  const area = el("textarea", { rows: "4", maxlength: String(ATRITO_MAX), "aria-label": gatilho.t, "aria-describedby": "pf-atrito-conta", placeholder: gatilho.p });
  const conta = el("small", { id: "pf-atrito-conta", class: "pf-atrito-conta" });
  const aviso = el("p", { class: "an-erro", role: "alert" });
  const salvar = el("button", { type: "submit", class: "an-btn", text: "Salvar no Caderno" });
  manterAcimaDoTeclado(area, salvar);
  const contar = () => {
    const n = [...area.value.trim()].length;
    conta.textContent = `${n < ATRITO_MIN ? `mínimo ${ATRITO_MIN} · ` : ""}${n}/${ATRITO_MAX}`;
    salvar.disabled = n < ATRITO_MIN;
  };
  area.addEventListener("input", contar);
  contar();
  const chips = el(
    "fieldset",
    { class: "pf-atrito-gatilhos" },
    el("legend", { class: "so-leitor", text: "O que aconteceu" }),
    ...GATILHOS_ATRITO.map((g, i) =>
      el("label", {}, el("input", { type: "radio", name: "pf-atrito-gatilho", value: g.k, checked: i === 0 }), el("span", { text: g.t }))
    )
  );
  chips.addEventListener("change", (e) => {
    gatilho = gatilhoAtrito(e.target.value);
    area.placeholder = gatilho.p;
    area.setAttribute("aria-label", gatilho.t);
    somAba();
  });
  const form = el(
    "form",
    { class: "pf-atrito", "aria-label": "Registrar um atrito do dia" },
    el("p", { text: "Fricção fora da tela: anote em poucas linhas um momento real do seu dia em que seu critério foi testado. Fica 100% privado no seu Caderno." }),
    chips,
    area,
    conta,
    el("div", { class: "pf-atrito-acoes" }, salvar, el("button", { type: "button", class: "an-btn-2", text: "Cancelar", onClick: fecharAtrito })),
    aviso
  );
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (salvar.disabled) return;
    salvar.disabled = true;
    aviso.textContent = "";
    const linha = { user_id: usuario.id, conteudo_slug: SLUG_ATRITO, caixa_id: `${gatilho.k}-${chave}`, lente: gatilho.t, texto: area.value.trim() };
    const { data, error } = await getClient().from("caderno_friccao").upsert(linha, { onConflict: "user_id,conteudo_slug,caixa_id" }).select().maybeSingle();
    if (error) {
      salvar.disabled = false;
      aviso.textContent = `Não deu para salvar agora. ${traduzirErro(error)}`;
      return;
    }
    const agora = new Date().toISOString();
    const nova = data || { ...linha, created_at: agora, updated_at: agora };
    caderno = [nova, ...caderno.filter((r) => !(ehAtrito(r) && r.caixa_id === linha.caixa_id))];
    if (filtroCaderno !== SLUG_ATRITO) filtroCaderno = "todos"; // o registro novo sempre fica à vista
    somConquista();
    atritoAberto = null;
    mudouAtrito();
    cadernoCard.querySelector(".pf-atrito-novo")?.focus();
  });
  return form;
}

function apagarAtrito(r) {
  const msg = el("p", { class: "an-erro", role: "status" });
  const bt = el("button", {
    type: "button",
    class: "pf-mini-bt",
    text: "Apagar",
    onClick: async () => {
      if (bt.dataset.confirmar !== "1") {
        bt.dataset.confirmar = "1";
        bt.textContent = "Toque de novo para apagar";
        return;
      }
      bt.disabled = true;
      const { error } = await getClient().from("caderno_friccao").delete().eq("user_id", usuario.id).eq("conteudo_slug", SLUG_ATRITO).eq("caixa_id", r.caixa_id);
      if (error) {
        bt.disabled = false;
        msg.textContent = traduzirErro(error);
        return;
      }
      tocar("apagar");
      caderno = caderno.filter((x) => !(ehAtrito(x) && x.caixa_id === r.caixa_id));
      mudouAtrito();
      cadernoCard.querySelector(".pf-atrito-novo")?.focus();
    },
  });
  bt.addEventListener("blur", () => {
    if (bt.disabled) return;
    delete bt.dataset.confirmar;
    bt.textContent = "Apagar";
  });
  return [el("div", { class: "pf-mini-acoes" }, bt), msg];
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
    el("p", { text: "Reúne automaticamente o que você anota na Biblioteca, no Contraponto e nas Expedições — além de atritos reais do seu dia que você quiser registrar aqui. Só você enxerga." }),
  ];
  if (!total) {
    c.replaceChildren(
      ...cabeca,
      el("p", { class: "pf-caderno-vazio", text: "Suas anotações dos livros vão se juntar aqui — só você vê, e sempre com atalho de volta para a obra." }),
      el("div", { class: "pf-caderno-inicio" }, el("a", { class: "an-btn", href: "conteudos.html#analises", text: "Ir para as análises" }), botaoAtrito()),
      ...(atritoAberto ? [atritoAberto] : [])
    );
    return;
  }
  const acoes = el(
    "div",
    { class: "pf-caderno-acoes" },
    el("button", { type: "button", class: "an-btn-2", text: "Exportar em Markdown (.md)", onClick: () => exportar("md") }),
    el("button", { type: "button", class: "an-btn-2", text: "Imprimir / Salvar PDF", onClick: () => exportar("pdf") })
  );

  const lista = el("div", { class: "pf-caderno-lista" });
  const pintar = (filtro) => {
    lista.replaceChildren(
      ...[...grupos.entries()]
        .filter(([slug]) => filtro === "todos" || filtro === slug)
        .map(([slug, itens]) =>
          el(
            "section",
            { class: "pf-caderno-grupo", "aria-label": tituloDe(slug) },
            el("div", { class: "pf-caderno-grupo-topo" }, el("h4", { text: tituloDe(slug) }), foraDosDebates(slug) ? null : saiuDoAr(slug) ? el("small", { class: "pf-caderno-fora", text: "Este conteúdo não está mais disponível no momento. Suas anotações continuam aqui." }) : el("a", { class: "link-seta", href: `conteudos.html#ler=${encodeURIComponent(slug)}`, text: ehGuia(slug) ? "Voltar ao guia" : "Voltar ao debate" })),
            el(
              "ol",
              { class: "pf-linha-tempo" },
              ...itens.map((r) =>
                el(
                  "li",
                  {},
                  ehAtrito(r) ? el("span", { class: "pf-atrito-selo", text: "Atrito do dia" }) : null,
                  el("strong", { text: tituloItem(r) }),
                  el("p", { class: "pf-caderno-texto", text: r.texto }),
                  el("small", { text: quando(r) }),
                  ehGuia(slug) && !saiuDoAr(slug) ? el("a", { class: "link-seta pf-caderno-ponto", href: `conteudos.html#ler=${encodeURIComponent(slug)}&em=${encodeURIComponent(r.caixa_id)}`, text: "Voltar a este ponto do guia" }) : null,
                  ...(ehAtrito(r) ? apagarAtrito(r) : [])
                )
              )
            )
          )
        )
    );
  };
  // Filtros limpos: pílulas por conteúdo (com mais de um conteúdo no Caderno, ou já no 1º atrito do dia).
  if (!grupos.has(filtroCaderno)) filtroCaderno = "todos";
  let filtros = null;
  if (grupos.size > 1 || grupos.has(SLUG_ATRITO)) {
    const opcoes = [["todos", "Todos"], ...[...grupos.keys()].map((k) => [k, tituloDe(k)])];
    filtros = el(
      "div",
      { class: "pf-caderno-filtros", role: "group", "aria-label": "Filtrar por conteúdo" },
      ...opcoes.map(([v, t]) => el("button", { type: "button", class: "pf-filtro", "data-filtro": v, "aria-pressed": String(v === filtroCaderno), text: t }))
    );
    filtros.addEventListener("click", (e) => {
      const b = e.target.closest("[data-filtro]");
      if (!b) return;
      somAba();
      filtros.querySelectorAll("[data-filtro]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      filtroCaderno = b.dataset.filtro;
      pintar(filtroCaderno);
    });
  }
  pintar(filtroCaderno);
  c.replaceChildren(...cabeca, el("p", { class: "pf-caderno-conta", text: `${total} ${total === 1 ? "registro" : "registros"} no Caderno` }), botaoAtrito(), ...(atritoAberto ? [atritoAberto] : []), ...(filtros ? [filtros] : []), lista, acoes);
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

function montarMarkdown(comCofre) {
  const hoje = new Date().toLocaleDateString("pt-BR");
  const linhas = [`# Caderno de Fricção · fRuto`, ``, `${nomeMembro()} · exportado em ${hoje}`, ``];
  const grupos = gruposCaderno();
  if (!grupos.size) linhas.push(`_Ainda sem reflexões registradas._`, ``);
  for (const [slug, itens] of grupos) {
    linhas.push(`## ${tituloDe(slug)}`, ``);
    for (const r of itens) linhas.push(`### ${tituloItem(r)}`, ``, String(r.texto).trim(), ``, `_${quando(r)}_`, ``);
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
    el("p", { class: "pf-print-kicker nome-app", text: "fRuto" }),
    el("h1", { text: "Caderno de Fricção" }),
    el("p", { class: "pf-print-meta", text: `${nomeMembro()} · ${new Date().toLocaleDateString("pt-BR")}` })
  );
  if (!grupos.size) box.append(el("p", { text: "Ainda sem reflexões registradas." }));
  for (const [slug, itens] of grupos) {
    box.append(el("h2", { text: tituloDe(slug) }));
    for (const r of itens)
      box.append(el("section", { class: "pf-print-item" }, el("h3", { text: tituloItem(r) }), el("p", { text: r.texto }), el("small", { text: quando(r) })));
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
  somAcao();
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

/* =====================================================================
   ABA CONTA: Mural, preferências, reavaliação e LGPD
   ===================================================================== */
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

function temaLeitor() {
  try {
    return localStorage.getItem(CHAVE_TEMA_LEITOR) === "papel" ? "papel" : "escuro";
  } catch (_) {
    return "escuro";
  }
}

function cardPreferencias() {
  const tema = temaLeitor();
  const seg = el(
    "div",
    { class: "pf-seg", role: "radiogroup", "aria-label": "Tema do leitor das análises" },
    ...[
      ["escuro", "Escuro"],
      ["papel", "Modo Papel"],
    ].map(([v, t]) => el("button", { type: "button", role: "radio", class: "pf-seg-op", "data-tema": v, "aria-checked": String(v === tema), text: t }))
  );
  seg.addEventListener("click", (e) => {
    const b = e.target.closest("[data-tema]");
    if (!b) return;
    try {
      localStorage.setItem(CHAVE_TEMA_LEITOR, b.dataset.tema);
    } catch (_) {}
    somAba();
    seg.querySelectorAll("[data-tema]").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
  });
  const som = botaoSom();
  som.classList.add("pf-pref-som");
  return card(
    "pf-prefs",
    el("p", { class: "pf-rotulo", text: "Preferências" }),
    el("div", { class: "pf-pref" }, el("div", {}, el("strong", { text: "Leitura das análises" }), el("small", { text: "Como o leitor abre neste aparelho." })), seg),
    el("div", { class: "pf-pref" }, el("div", {}, el("strong", { text: "Som da Área de Membros" }), el("small", { text: "Toques curtos e o fundo da anamnese." })), som),
    reverGuia()
  );
}

// "Rever guia do aplicativo": o mapa geral ou o guia do Perfil. Os das outras salas voltam pelo "? Como funciona".
function reverGuia() {
  const opcoes = el(
    "div",
    { class: "pf-guia-op", id: "pf-guia-op", hidden: true },
    el("button", { type: "button", class: "an-btn-2", text: "Tour de boas-vindas", onClick: tourIntro }),
    el("button", { type: "button", class: "an-btn-2", text: "Estreia do Perfil", onClick: () => abrirGuia("perfil") })
  );
  const bt = el("button", { type: "button", class: "pf-guia-bt", "aria-expanded": "false", "aria-controls": "pf-guia-op", text: "Rever guia do aplicativo" });
  bt.addEventListener("click", () => {
    somAba();
    opcoes.hidden = !opcoes.hidden;
    bt.setAttribute("aria-expanded", String(!opcoes.hidden));
  });
  return el("div", { class: "pf-guia" }, bt, opcoes);
}

/* ---------- Tour guiado (js/tour-onboarding.js) ---------- */
// Quem já concluiu a Anamnese só revê o mapa. Refazer a Anamnese (admin) fica no atalho próprio, na aba Conta.
const tourIntro = () => abrirMapa({ anamnese: true });

const ABA_DO_GUIA = { perfil: "lente", regua: "regua", cofre: "cofre" };
let guiasLigados = false; // só depois de o perfil real estar na tela
function abrirGuia(guia) {
  const abaInicial = abaAtiva;
  const y = scrollY;
  ativarAba(ABA_DO_GUIA[guia]);
  abrirTour(guia, {
    anamnese: true,
    aoRever: tourIntro,
    aoConcluir: () => guia === "perfil" && document.querySelector(".pf-passo .pf-cta")?.focus({ preventScroll: true }),
    aoSair: () => {
      if (abaInicial === abaAtiva) return;
      ativarAba(abaInicial);
      scrollTo({ top: y });
    },
  });
}
// Cada guia abre sozinho uma vez, na 1ª visita real à sua aba. Trocar de aba troca o que estava na fila.
function agendarGuia() {
  if (!guiasLigados) return;
  const guia = Object.keys(ABA_DO_GUIA).find((g) => ABA_DO_GUIA[g] === abaAtiva);
  if (!guia || tourVisto(guia)) return cancelarAgendado();
  agendarTour(() => abrirGuia(guia), { vale: () => ABA_DO_GUIA[guia] === abaAtiva && !tourVisto(guia) });
}

/* ---------- Quem ainda não fez a Anamnese ---------- */
// Sem turma aprovada: o cartão de espera. Com a Anamnese adiada: a Vitrine Embaçada. Senão: o mapa geral ou a Anamnese.
async function semAnamnese(st) {
  let acesso = null;
  try {
    acesso = await carregarAcesso(st);
  } catch (err) {
    acesso = { erro: err };
  }
  if (acesso.erro && !acesso.autorizado)
    return estado(`Não deu para verificar seu acesso. ${traduzirErro(acesso.erro)}`, "erro", el("button", { type: "button", class: "an-btn-2", text: "Tentar de novo", onClick: () => location.reload() }));
  if (!acesso.autorizado) {
    tirarVeu();
    raiz.replaceChildren(renderEstadoNaoAutorizado(acesso, st, () => location.reload()));
    return;
  }
  const pedeIntro = tourPedido() === "intro";
  let adiada = false;
  try {
    adiada = Boolean(sessionStorage.getItem(CHAVE_ADIADA));
  } catch (_) {}
  if (adiada && !pedeIntro) {
    tirarVeu();
    montarVitrine(raiz);
    return;
  }
  if (!pedeIntro && tourVisto("intro")) {
    location.replace("anamnese.html");
    return;
  }
  agendarTour(() => {
    if (!abrirMapa({ anamnese: false, trocar: true, aoFicar: () => location.replace("conteudos.html#analises") })) location.replace("anamnese.html");
  });
}

// Reavaliação do Ciclo de 90 dias (PR C). Quando a contagem chega a 0, abre "?ciclo=novo": a anamnese grava um
// ciclo NOVO (anamnese_ciclos + ciclos_historico) e a linha de base do Ciclo 1 nunca é regravada.
// "?refazer=1" (regrava o Ciclo 1) continua só para admin, como modo de teste.
function cardReavaliacao() {
  const c = card("pf-reav");
  desenharReavaliacao(c);
  return c;
}

function desenharReavaliacao(c) {
  const cicloNum = perfil?.anamnese_ciclo_atual || 1;
  const faltam = CICLO_DIAS - diaDoCiclo(inicioCiclo());
  const aberta = faltam <= 0;
  let corpo;
  if (!aberta) corpo = el("p", { text: `A reavaliação abre no fim do ciclo. ${faltam === 1 ? "Falta 1 dia" : `Faltam ${faltam} dias`}.` });
  else if (jornada.disponivel)
    corpo = el(
      "div",
      {},
      el("p", { text: `Seu Ciclo ${cicloNum} chegou ao fim. Refaça a anamnese para abrir o Ciclo ${cicloNum + 1}: a sua entrada original fica guardada como está, para você comparar lado a lado.` }),
      el("a", { class: "an-btn pf-reav-bt", href: "anamnese.html?ciclo=novo", text: `Iniciar o Ciclo ${cicloNum + 1}` })
    );
  else corpo = el("p", { text: "Seu ciclo chegou ao fim. A reavaliação abre aqui na próxima atualização da Área de Membros." });

  const hist = historicoCiclos();
  c.replaceChildren(
    el("p", { class: "pf-rotulo", text: "Reavaliação do Ciclo de 90 dias" }),
    corpo,
    ...(hist ? [hist] : []),
    ...(ehAdmin()
      ? [el(
          "div",
          { class: "pf-admin-teste" },
          el("p", { text: "Modo de teste (só admin): refaça a anamnese para ver o fluxo de novo. As respostas novas substituem as atuais." }),
          el("a", { class: "an-btn-2", href: "anamnese.html?refazer=1", text: "Refazer anamnese" }),
          el("p", { text: "No topo do Palco, o seletor “Teste” mostra o perfil com qualquer uma das 12 lentes. É só uma prévia neste aparelho; não muda a sua lente nem grava nada." })
        )]
      : [])
  );
}

// Só admin: atalho para o menu Comunidade (pedidos e membros), na Biblioteca.
function cardComunidade() {
  const pedidos = el("p", { role: "status", text: "Veja quem pediu para entrar e todos os membros, por turma." });
  contarPedidos().then((n) => {
    if (n) pedidos.textContent = n === 1 ? "1 pedido de entrada esperando a sua resposta." : `${n} pedidos de entrada esperando a sua resposta.`;
    else if (n === 0) pedidos.textContent = "Nenhum pedido de entrada esperando resposta.";
  });
  return card(
    "pf-novo",
    el("p", { class: "pf-rotulo", text: "Administrador" }),
    el("h3", { text: "Comunidade" }),
    pedidos,
    el("a", { class: "an-btn-2", href: "conteudos.html#admin", text: "Abrir a Comunidade" })
  );
}

// Só admin: a Fábrica de Conteúdo e o Desafio do Dia de teste, que lacra de novo a cada vez (sem gravar resposta).
function cardDesafiosAdmin() {
  return card(
    "pf-novo pf-desafios-admin",
    el("p", { class: "pf-rotulo", text: "Administrador" }),
    el("h3", { text: "Desafios" }),
    el("p", { text: "Gere e aprove desafios na Fábrica. Embaixo, teste quantas vezes quiser como o membro vê: nada é gravado." }),
    el("button", { type: "button", class: "ds-bt ds-bt-admin", text: "Fábrica de Conteúdo", onClick: () => abrirFabrica() }),
    cardDesafioDoDia({ ensaio: true })
  );
}

// Só admin: o Guia como o membro vê (o exemplo não grava nada) e a porta para cadastrar um livro.
function cardGuiasAdmin() {
  return card(
    "pf-novo",
    el("p", { class: "pf-rotulo", text: "Administrador" }),
    el("h3", { text: "Guias" }),
    el("p", { text: "Abra o exemplo para ver o leitor como o membro vê: nada é gravado. Para um livro novo, cole o JSON dele." }),
    el(
      "div",
      { style: "display:flex;flex-wrap:wrap;gap:10px" },
      el("a", { class: "an-btn-2", href: "conteudos.html?guia=exemplo", text: "Ver exemplo de guia" }),
      el("a", { class: "an-btn-2", href: "conteudos.html?guia=novo", text: "Adicionar ou editar guia" })
    )
  );
}

// Só admin: percorre o primeiro acesso de um membro, do tour à Lente, sem tocar em dado real (js/modo-membro-novo.js).
function cardMembroNovo() {
  document.querySelector("dialog.pf-dialog-novo")?.remove();
  const dialog = el("dialog", { class: "pf-dialog pf-dialog-novo", "aria-labelledby": "pf-novo-t" });
  const status = el("p", { class: "an-erro", role: "status" });
  const comecar = el("button", { type: "button", class: "an-btn", text: "Começar" });
  comecar.addEventListener("click", async () => {
    comecar.disabled = true;
    status.textContent = "";
    somAcao();
    try {
      await iniciarModoMembroNovo(getClient(), usuario.id);
    } catch (err) {
      status.textContent = traduzirErro(err);
      comecar.disabled = false;
    }
  });
  dialog.append(
    el(
      "div",
      { class: "pf-dialog-corpo" },
      el("h2", { id: "pf-novo-t", text: "Começar do zero, como membro novo?" }),
      el("p", { text: "O app abre como no primeiro acesso de quem acabou de ser liberado na turma: tour, anamnese, revelação da Lente e perfil zerado." }),
      el("p", { text: "Nada do que você fizer nesse modo é gravado. Sua anamnese, Sementes, Caderno e Cofre continuam como estão. Para voltar, toque em “Sair” na faixa “Modo membro novo”." }),
      status,
      el("div", { class: "pf-dialog-acoes" }, el("button", { type: "button", class: "an-btn-2", text: "Cancelar", onClick: () => dialog.close() }), comecar)
    )
  );
  document.body.append(dialog);
  // Direto ao tour de início, sem confirmação: nada é gravado e fechar o tour traz de volta para cá.
  const erroTour = el("p", { class: "an-erro", role: "status" });
  const soTour = el("button", { type: "button", class: "an-btn-2", text: "Ver só o tour" });
  soTour.addEventListener("click", async () => {
    soTour.disabled = true;
    erroTour.textContent = "";
    somAcao();
    try {
      await iniciarModoMembroNovo(getClient(), usuario.id, { soTour: true });
    } catch (err) {
      erroTour.textContent = traduzirErro(err);
      soTour.disabled = false;
    }
  });
  return card(
    "pf-novo",
    el("p", { class: "pf-rotulo", text: "Administrador" }),
    el("h3", { text: "Ver como membro novo" }),
    el("p", { text: "Refaça o caminho de quem entra pela primeira vez, do tour à Lente. Seus dados reais não mudam." }),
    el("button", { type: "button", class: "an-btn-2", text: "Começar do zero", onClick: () => (somAba(), dialog.showModal()) }),
    " ",
    soTour,
    erroTour
  );
}

// Entrada (Ciclo 1) × ciclos seguintes, critério por critério. Nunca soma, nunca nota única.
function historicoCiclos() {
  const linhas = [...ciclosRows].filter((r) => r?.bloco_c?.ccmet).sort((a, b) => a.ciclo_num - b.ciclo_num);
  if (linhas.length < 2) return null;
  const desfechos = new Map((jornada.ciclos || []).map((h) => [h.numero_ciclo, h.regua_snapshot?.desfecho_anterior]));
  const rot = { manteve: "manteve", restringiu: "restringiu", mudou: "mudou" };
  return el(
    "div",
    { class: "pf-hist" },
    el("p", { class: "pf-hist-t", text: "Seus ciclos lado a lado (Régua CC-MET, critério por critério)" }),
    el(
      "table",
      { class: "pf-hist-tab" },
      el("thead", {}, el("tr", {}, el("th", { text: "Critério" }), ...linhas.map((l) => el("th", { text: l.ciclo_num === 1 ? "Entrada" : `Ciclo ${l.ciclo_num}` })))),
      el("tbody", {}, ...CCMET.map((k) => el("tr", {}, el("th", { text: k.t }), ...linhas.map((l) => el("td", { text: String(l.bloco_c.ccmet[k.k] ?? "—") })))))
    ),
    ...linhas
      .filter((l) => rot[desfechos.get(l.ciclo_num)])
      .map((l) => el("p", { class: "pf-hist-nota", text: `Ao abrir o Ciclo ${l.ciclo_num}, você registrou que a convicção do Cofre ${rot[desfechos.get(l.ciclo_num)]}. As três saídas valem o mesmo.` }))
  );
}

// Só os dados sensíveis (Bloco A e convicção): o resto do que a pessoa construiu continua.
function dialogoSensiveis(aviso) {
  document.querySelector("dialog.pf-dialog-sensiveis")?.remove();
  const dialog = el("dialog", { class: "pf-dialog pf-dialog-sensiveis", "aria-labelledby": "pf-apagar-s-t" });
  const status = el("p", { class: "an-erro", role: "status" });
  const sim = el("button", { type: "button", class: "btn-apagar-sim", text: "Apagar agora" });
  dialog.append(
    el(
      "div",
      { class: "pf-dialog-corpo" },
      el("h2", { id: "pf-apagar-s-t", text: "Apagar só os dados sensíveis?" }),
      el("p", { text: "Isso apaga de vez as respostas da Trajetória pessoal (Bloco A), que falam de religião, e a convicção do seu Cofre." }),
      el("p", { text: "O seu Caderno, as microcalibrações, o que você publicou no Mural, as Sementes e o resto da sua jornada continuam." }),
      status,
      el("div", { class: "pf-dialog-acoes" }, el("button", { type: "button", class: "an-btn-2", text: "Cancelar", onClick: () => dialog.close() }), sim)
    )
  );
  sim.addEventListener("click", async () => {
    sim.disabled = true;
    status.textContent = "";
    const { error } = await getClient().from("anamnese_dados_sensiveis").delete().eq("user_id", usuario.id);
    sim.disabled = false;
    if (error) {
      status.textContent = traduzirErro(error);
      return;
    }
    sensiveis = null;
    tocar("apagar");
    dialog.close();
    const cofre = document.querySelector(".pf-cofre");
    if (cofre) desenharCofre(cofre);
    aviso.textContent = "Pronto: as respostas sobre religião e a convicção do Cofre foram apagadas. O resto continua como estava.";
  });
  document.body.append(dialog);
  return dialog;
}

function rodapeLgpd() {
  document.querySelector("dialog.pf-dialog-lgpd")?.remove();
  const dialog = el("dialog", { class: "pf-dialog pf-dialog-lgpd", "aria-labelledby": "pf-apagar-t" });
  const status = el("p", { class: "an-erro", role: "status" });
  const sim = el("button", { type: "button", class: "btn-apagar-sim", text: "Apagar agora" });
  const nao = el("button", { type: "button", class: "an-btn-2", text: "Cancelar", onClick: () => dialog.close() });
  dialog.append(
    el(
      "div",
      { class: "pf-dialog-corpo" },
      el("h2", { id: "pf-apagar-t", text: "Apagar tudo da sua jornada na Área de Membros?" }),
      el("p", { text: "Isso apaga de vez: as respostas da Trajetória pessoal (Bloco A), a convicção do seu Cofre, todas as reflexões do seu Caderno de Fricção, as suas microcalibrações, tudo o que você publicou ou reagiu no Mural da Turma (respostas de colegas às suas publicações também saem) e o histórico da sua jornada: marcos, Sementes, votos de pauta, expedições, ciclos reavaliados, frutos, a planta do ciclo de 90 regas (regas e frutos dela), as suas respostas aos Desafios e Destaques da Mesa com o seu nome. Se quiser guardar uma cópia, exporte o Caderno antes." }),
      el("p", { text: "Sua conta, seu acesso, a régua da sua anamnese e seu checklist continuam. O seu estágio é recalculado com o que ficar." }),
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
    if (!cl.error) {
      calibracao = null;
      calibracoes = [];
    }
    const mp = await client.from("mural_posts").delete().eq("user_id", usuario.id);
    if (!mp.error) meusPosts = [];
    // Jornada (PR C). Antes da migration essas tabelas não existem: o erro de "tabela ausente" não conta.
    const jornadaRes = await Promise.all([
      client.from("eventos_jornada").delete().eq("user_id", usuario.id),
      client.from("sementes_ledger").delete().eq("user_id", usuario.id),
      client.from("pautas_votos").delete().eq("user_id", usuario.id),
      client.from("expedicoes_membro").delete().eq("user_id", usuario.id),
      client.from("ciclos_historico").delete().eq("user_id", usuario.id),
      client.from("mural_sementes_envios").delete().eq("remetente_id", usuario.id),
      client.from("destaques_mesa").delete().eq("autor_user_id", usuario.id),
      client.from("planta_progresso").delete().eq("user_id", usuario.id),
      client.from("planta_praticas").delete().eq("user_id", usuario.id),
      client.from("desafios_respostas").delete().eq("user_id", usuario.id),
      client.from("desafios_atribuicoes").delete().eq("user_id", usuario.id),
      ...slugsDeGuia.map((s) => client.from("progresso_conteudos").delete().eq("user_id", usuario.id).eq("conteudo_slug", s)),
    ]);
    const semTabela = (e) => ["42P01", "PGRST202", "PGRST205"].includes(String(e?.code || "")) || /could not find the (table|function)|does not exist/i.test(String(e?.message || ""));
    const jErro = jornadaRes.map((r) => r.error).find((e) => e && !semTabela(e)) || null;
    if (!jErro) {
      slugsDeGuia = [];
      guiasConcluidos = new Set();
      esquecerPlanta();
      jornada = { ...jornada, eventos: [], ledger: [], saldo: 0, semana: 0, recebidasSemana: 0, expedicoes: [], ciclos: [], destaquesMeus: [] };
      desenharSementes(document.querySelector('[data-slot="sementes-pauta"]'), jornada);
      const exp = document.querySelector('[data-slot="expedicoes-friccao"]');
      if (exp) desenharExpedicoes(exp, ctxExpedicoes());
      try {
        localStorage.removeItem(CHAVE_COFRE_VISTO());
        sessionStorage.removeItem("cc-jornada-enviados");
      } catch (_) {}
      limparAudioDosGuias();
      esquecerLeitura();
      limparProgresso(); // senão os marcos deste aparelho voltariam ao banco na próxima visita
      await atualizarEstagio(true);
    }
    const mural = document.querySelector(".pf-mural");
    if (mural) desenharMinhasMural(mural);
    sim.disabled = false;
    if (!a.error) sensiveis = null;
    if (!b.error) caderno = [];
    const cad = document.querySelector(".pf-caderno");
    if (cad) desenharCaderno(cad);
    repintarSelos();
    const error = a.error || b.error || cl.error || mr.error || mp.error || jErro;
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
    aviso.textContent = "Pronto: seus dados sensíveis, o seu Caderno, as suas calibrações, o que você publicou no Mural e o histórico da sua jornada foram apagados. Sua conta continua ativa. Recarregue a página para ver o perfil atualizado.";
  });
  document.body.append(dialog);
  const aviso = el("p", { role: "status", "aria-live": "polite" });
  const soSensiveis = dialogoSensiveis(aviso);
  return el(
    "footer",
    { class: "pf-lgpd", "aria-labelledby": "pf-lgpd-t" },
    el("h2", { id: "pf-lgpd-t", text: "Privacidade & LGPD" }),
    el("p", { text: "Suas respostas são suas: ninguém da comunidade vê o seu dossiê. O planejamento das pautas usa só contagens anônimas da turma." }),
    el("button", { type: "button", class: "btn-apagar", "data-apagar": "sensiveis", text: "Apagar só os dados sensíveis (Bloco A e Convicção)", onClick: () => (tocar("trava"), soSensiveis.showModal()) }),
    el("button", { type: "button", class: "btn-apagar", "data-apagar": "tudo", text: "Apagar tudo (Bloco A, Convicção, Caderno, calibrações, Mural e jornada)", onClick: () => (tocar("trava"), dialog.showModal()) }),
    aviso,
    el("p", {}, el("a", { class: "pf-lgpd-link", href: "privacidade.html", text: "Política de privacidade" }))
  );
}

/* =====================================================================
   MONTAGEM
   ===================================================================== */
function montarDossie() {
  paineis.clear();
  acIdx = 0;
  const dados = lenteEmUso();
  dadosLente = dados;
  aplicarTema(dados.lente.slug);
  cpAberto = false;
  cpSeguraAte = 0;
  const detalhes = cardLenteDetalhes(dados); // antes do próximo passo, que pode hospedar o Contraponto
  const slotSementes = el("div", { class: "pf-slot", "data-slot": "sementes-pauta", hidden: true });
  desenharSementes(slotSementes, jornada);
  raiz.replaceChildren(
    topoPerfil(),
    linhaComo("perfil", () => abrirGuia("perfil"), "Sua lente, seu próximo passo e o que você cultivou até aqui."),
    cardDesafioDoDia(),
    molduraPlanta(palcoLente(dados), { lente: dados.lente, retrato: () => retratoFilosofo(dados.lente), admin: ehAdmin() }),
    barraTrilha(),
    faixaBento(),
    montarAbas(),
    painel(
      "lente",
      ...(ehAdmin() ? [cardDesafiosAdmin(), cardGuiasAdmin()] : []),
      cardProximoPasso(),
      ...[faixaPartida()].filter(Boolean),
      detalhes,
      cardEspelho(),
      contadorLentes(),
      // Sementes & Poder de Pauta (PR C): fica escondido até a camada de banco existir.
      slotSementes
    ),
    painel("regua", linhaComo("regua", () => abrirGuia("regua"), "Como você avalia argumentos, critério por critério, e o ritmo da sua prática."), cardCadencia(), cardRegua(), cardCalibracaoGuias(), cardIndicadores(), cardEstagio(), cardSelos(), slotExpedicoes()),
    painel("cofre", linhaComo("cofre", () => abrirGuia("cofre"), "O espaço que só você vê: a Convicção em Exame e o Caderno de Fricção."), cardCofre(), cardCaderno()),
    painel("conta", ...(ehAdmin() ? [cardComunidade(), cardMembroNovo()] : []), cardMinhasMural(), cardPreferencias(), cardReavaliacao(), rodapeLgpd())
  );
  pintarChipEstagio();
  ativarAba(abaDoHash() || abaAtiva, { hash: Boolean(abaDoHash()) });
}

// Barra do app (navegacao.js): o mesmo tick das abas. "Refazer", "Ir para as análises" etc.: som de ação.
document.addEventListener("click", (e) => {
  if (e.target.closest(".app-tabs a")) somAba();
  else if (e.target.closest("[data-perfil] a:is(.an-btn,.an-btn-2):not(.pf-cta)")) somAcao();
});

/* ---------- início ---------- */
function estado(texto, tipo = "", ...extra) {
  tirarVeu();
  const p = el("p", { class: "dossie-msg", text: texto });
  if (tipo) p.dataset.tipo = tipo;
  raiz.replaceChildren(p, ...extra);
}

// Vários botões de som na página (topo, Preferências, cabeçalho do app): mantém todos com o mesmo estado.
document.addEventListener("click", (e) => {
  const b = e.target.closest(".botao-som");
  if (!b) return;
  setTimeout(() => {
    document.querySelectorAll(".botao-som").forEach((x) => {
      if (x === b) return;
      const n = botaoSom();
      n.className = x.className;
      x.replaceWith(n);
    });
  }, 0);
});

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
  const [p, c, s, g, k, t, cb, mp, lc] = await Promise.all([
    client.from("perfis_membros").select("*").eq("user_id", usuario.id).maybeSingle(),
    client.from("anamnese_ciclos").select("*").eq("user_id", usuario.id).eq("ciclo_num", 1).maybeSingle(),
    client.from("anamnese_dados_sensiveis").select("*").eq("user_id", usuario.id).maybeSingle(),
    client.from("progresso_conteudos").select("*").eq("user_id", usuario.id),
    client.from("caderno_friccao").select("*").eq("user_id", usuario.id).order("updated_at", { ascending: false }),
    // Só a tag de critérios de conteudo_json, sem trazer o documento inteiro.
    client.from("conteudos").select("slug,titulo,tipo,ordem,publicado,criterios_alvo:conteudo_json->criterios_alvo").order("ordem", { ascending: true }),
    client.from("calibracoes").select("*").eq("user_id", usuario.id).order("updated_at", { ascending: false }).limit(60),
    client.from("mural_posts").select("id,parent_id,conteudo_slug,tag,texto,destaque_pauta,oculto_moderacao,created_at").eq("user_id", usuario.id).order("created_at", { ascending: false }),
    client.from("anamnese_ciclos").select("ciclo_num,lente_slug,bloco_c,created_at").eq("user_id", usuario.id),
    carregarPlanta(), // nunca falha: sem a migration da planta, ela só não aparece
  ]);
  if (p.error) return estado(`Não deu para abrir o seu dossiê agora. ${traduzirErro(p.error)}`, "erro");
  perfil = p.data;
  ciclo = c.data;
  sensiveis = s.data;
  slugsDeGuia = (g.data || []).map((x) => x.conteudo_slug).filter(ehGuia);
  auditorias = (g.data || []).filter((x) => ehGuia(x.conteudo_slug)).flatMap((x) => Object.values(x.protocolo_passos?.auditorias || {}));
  guiasConcluidos = new Set((g.data || []).filter((x) => ehGuia(x.conteudo_slug) && x.protocolo_passos?.concluido_em).map((x) => x.conteudo_slug));
  protocolos = (g.data || []).filter((x) => /^cofre-ciclo-\d+$/.test(x.conteudo_slug));
  progresso = protocolos.find((x) => x.conteudo_slug === slugCofre(perfil?.anamnese_ciclo_atual || 1)) || null;
  caderno = k.error ? [] : k.data || [];
  calibracoes = cb.error ? [] : cb.data || [];
  calibracao = calibracaoRecente(calibracoes);
  meusPosts = mp.error ? [] : mp.data || [];
  ciclosRows = lc.error ? [] : lc.data || [];
  lentesCiclos = ciclosRows.map((x) => x.lente_slug).filter(Boolean);
  titulos = new Map((t.data || []).map((x) => [x.slug, x.titulo]));
  conteudosLista = t.data || [];
  if (!perfil || !(perfil.anamnese_ciclo_atual >= 1) || !ciclo) {
    await semAnamnese(st);
    return;
  }
  try {
    sessionStorage.removeItem(CHAVE_ADIADA);
  } catch (_) {}
  cicloAtual = ciclosRows.find((x) => x.ciclo_num === perfil.anamnese_ciclo_atual) || null;
  if (cicloAtual && cicloAtual.ciclo_num > 1) {
    // O ciclo em curso precisa das respostas completas (lente e contraponto); o Ciclo 1 segue como linha de base.
    const r = await client.from("anamnese_ciclos").select("*").eq("user_id", usuario.id).eq("ciclo_num", cicloAtual.ciclo_num).maybeSingle();
    if (r.data) cicloAtual = r.data;
  } else cicloAtual = ciclo;
  turmaNome = perfil.turma || (await buscarTurma(usuario, st.profile)) || "";
  guardarLocal({ ciclo: perfil.anamnese_ciclo_atual, turma: turmaNome });
  try {
    revelarLente = sessionStorage.getItem("cc-membros-perfil-novo") === "1";
    sessionStorage.removeItem("cc-membros-perfil-novo");
  } catch (_) {}

  const revelando = revelarLente;
  estagioAtual = estagioInicial();
  reflexaoLevada = lerReflexaoLevada();
  montarDossie();
  // Vindo de um guia: "Levar para Convicção em Exame" ou "Abrir Caderno".
  const destino = reflexaoLevada ? ".pf-cofre" : new URLSearchParams(location.search).get("ver") === "caderno" ? ".pf-caderno" : "";
  const volta = voltaDoLeitor();
  if (volta) devolverRolagem(volta.y);
  else if (destino) {
    ativarAba("cofre");
    requestAnimationFrame(() => document.querySelector(destino)?.scrollIntoView({ block: "start" }));
  }
  // Só admin: ?celebrar=broto|tronco|fruto|novo-fruto mostra a festa daquele estágio.
  const festa = ehAdmin() && new URLSearchParams(location.search).get("celebrar");
  if (["broto", "tronco", "fruto", "novo-fruto"].includes(festa)) trilha.testarFesta(festa);
  if (!revelando) tirarVeu();
  // O guia da sala espera o vídeo da Lente fechar, quando a pessoa chega da Anamnese.
  const pedido = tourPedido();
  guiasLigados = true;
  if (pedido === "intro") agendarTour(tourIntro);
  else if (ABA_DO_GUIA[pedido]) agendarTour(() => abrirGuia(pedido));
  else agendarGuia();
  setTimeout(tirarVeu, 2500); // rede de segurança: o véu da chegada nunca fica preso na tela

  // Progresso de outro aparelho que acabou de chegar do banco.
  addEventListener("cc-progresso-mudou", () => {
    document.querySelector(".pf-inds-card")?.replaceWith(cardIndicadores());
    document.querySelector(".pf-cadencia-card")?.replaceWith(cardCadencia());
    repintarSelos();
  });
  // Camada de gamificação (PR C): chega depois, sem segurar a tela. Sem a migration, nada muda.
  await atualizarJornada();
  sincronizarJornada().then(atualizarJornada, () => {});
  addEventListener("cc-jornada-mudou", atualizarJornada);
})();

// Todo link daqui que abre o leitor leva a sala junto, para o botão de voltar trazer a pessoa ao mesmo lugar.
ligarOrigem((a) => (a.closest(".pf-caderno") ? "caderno" : location.hash === "#regua" ? "regua" : "perfil"));

// A reflexão vem por esta aba do navegador, nunca pelo endereço, e é lida uma vez só.
function lerReflexaoLevada() {
  try {
    const v = JSON.parse(sessionStorage.getItem(CHAVE_LEVAR) || "null");
    sessionStorage.removeItem(CHAVE_LEVAR);
    if (v?.uid === usuario.id && v.livro) reflexaoOrigem = ` em “${String(v.livro).slice(0, 200)}”${v.lente ? `, na lente “${String(v.lente).slice(0, 140)}”` : ""}`;
    if (v?.uid === usuario.id && ehGuia(v.guia)) guiaDeOrigem = `conteudos.html#ler=${encodeURIComponent(v.guia)}&em=${encodeURIComponent(v.caixa || "")}`;
    return v?.uid === usuario.id ? String(v.texto || "").trim().slice(0, 600) : "";
  } catch (_) {
    return "";
  }
}

let leiturasNaCadencia = 0;
async function atualizarJornada() {
  try {
    jornada = await carregarJornada();
  } catch (_) {
    return;
  }
  desenharSementes(document.querySelector('[data-slot="sementes-pauta"]'), jornada);
  const exp = document.querySelector('[data-slot="expedicoes-friccao"]');
  // Não redesenha as Expedições enquanto a pessoa escreve nelas.
  if (exp && !exp.contains(document.activeElement)) desenharExpedicoes(exp, ctxExpedicoes());
  const leituras = (jornada.eventos || []).filter((e) => e.tipo === "leitura_engajada").length;
  if (leituras !== leiturasNaCadencia) {
    leiturasNaCadencia = leituras;
    document.querySelector(".pf-cadencia-card")?.replaceWith(cardCadencia());
  }
  repintarSelos();
  await atualizarEstagio();
  const passo = document.querySelector(".pf-passo");
  if (passo) desenharProximoPasso(passo);
  const reav = document.querySelector(".pf-reav");
  if (reav) desenharReavaliacao(reav);
}
