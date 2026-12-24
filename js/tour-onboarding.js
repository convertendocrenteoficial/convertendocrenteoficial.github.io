// Tour guiado do primeiro acesso (PR F). Só front-end: nada aqui lê ou grava no banco.
//   Ato 1 (intro):  7 passos, para quem ainda não concluiu a Anamnese (Conteúdos e Meu Perfil).
//   Ato 2 (perfil): 4 passos, na primeira abertura do Meu Perfil depois da Anamnese, com a revelação do Selo.
// O visto fica neste aparelho (localStorage). Para testar na hora: ?tour=intro e ?tour=perfil.
//
// A tela do tour é um <dialog> modal: o navegador deixa o resto da página inerte e, ao fechar, devolve tudo
// (cliques, foco e rolagem) sozinho. Todo passo tem ×, ESC funciona sempre e qualquer erro encerra o tour.

import { calmo } from "./perfil-dados.js";
import { seloVerificado } from "./icones-3d.js";
import { botaoSom } from "./sons.js";
import { tocarMusicaDoTour } from "./musica-fundo.js";
import { somBento, somAba, somAcao, somConquista } from "./ui-sons.js";

const CHAVES = { intro: "fruto_tour_intro_v1", perfil: "fruto_tour_perfil_v1" };

export function tourVisto(ato) {
  try {
    return Boolean(localStorage.getItem(CHAVES[ato]));
  } catch (_) {
    return false;
  }
}
function marcarVisto(ato) {
  try {
    localStorage.setItem(CHAVES[ato], new Date().toISOString());
  } catch (_) {}
}

/** "intro", "perfil" ou null, conforme o ?tour= do endereço. */
export function tourPedido() {
  const t = new URLSearchParams(location.search).get("tour");
  return Object.hasOwn(CHAVES, t || "") ? t : null;
}
// Tira o ?tour= do endereço ao encerrar: recarregar a página não repete o tour.
function limparPedido() {
  const u = new URL(location.href);
  if (!u.searchParams.has("tour")) return;
  u.searchParams.delete("tour");
  history.replaceState(history.state, "", u.pathname + u.search + u.hash);
}

/* ---------- Textos (escritos pelo dono da página: não reescrever) ---------- */
const TRACO = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;
const aba = (id) => `.app-tabs a[data-destino="${id}"]`;

const PASSOS = {
  intro: [
    {
      kicker: "Bem-vindo ao Fruto · 1/7",
      titulo: "Aqui você não assiste passivamente. Você testa o próprio critério.",
      texto: "Em 30 segundos, veja como os 5 espaços do app se conectam — e como desbloquear seu Perfil completo e o Selo de Verificado.",
      cta: "Ver o mapa",
      somDoCta: somAcao,
    },
    {
      alvo: aba("acervo"),
      kicker: "Passo 2/7 · Onde começa",
      titulo: "Biblioteca: fricção sem spoiler",
      texto: "Aqui ficam os debates e vídeos com pausas estratégicas. Antes da conclusão, o app pausa para você testar sua própria leitura no escuro — e flagrar o piloto automático.",
    },
    {
      alvo: aba("cofre"),
      kicker: "Passo 3/7 · Registro",
      titulo: "Caderno & Cofre: travas contra o autoengano",
      texto: "O cérebro adora fingir que \"sempre pensou assim\". Aqui ficam suas anotações e o Cofre com suas convicções trancadas — para comparar o que você defendia no Dia 1 com o que sustenta depois.",
    },
    {
      alvo: aba("regua"),
      kicker: "Passo 4/7 · Evolução",
      titulo: "Régua: espelho, não nota escolar",
      texto: "Sem ranking nem competição. A Régua acompanha 5 critérios independentes, sua cadência de 12 semanas, os Selos de exploração e as Expedições de Fricção.",
    },
    {
      alvo: aba("agora"),
      kicker: "Passo 5/7 · Encontro",
      titulo: "Ágora: as lentes frente a frente",
      texto: "Aqui você encontra os outros membros pela lente de cada um. Dá para explorar os cards, marcar Afinidade e puxar um fio de conversa. Você só aparece para os outros se ativar o seu card.",
    },
    {
      alvo: aba("perfil"),
      kicker: "Passo 6/7 · A engrenagem",
      titulo: "Perfil: onde tudo se conecta",
      texto: "Debater na Biblioteca gera Sementes (seu voto nas pautas), a constância move seu Ciclo de 90 dias, os marcos destravam Selos e revisar certezas avança o Protocolo.",
    },
    {
      climax: true,
      kicker: "Seu ponto de partida · 7/7",
      titulo: "Falta só calibrar a sua Lente.",
      texto: "A Anamnese do Ciclo 1 leva cerca de 3 minutos. Ela cruza como você se avalia com a sua leitura na prática — e desbloqueia seu Perfil personalizado:",
      chips: [
        [seloVerificado, "Selo de Membro Verificado no seu Perfil"],
        [() => TRACO('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>'), "Sua Lente (1 de 12 filósofos à mesa)"],
        [() => TRACO('<path d="M4 5h10v7H8.5L5.5 14.5V12H4z"/><path d="M14 9h6v7h-1.5v2.5L16 16h-4v-3"/>'), "Seu Contraponto de treino"],
        [() => TRACO('<rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'), "Cofre & Espelho de Calibração"],
      ],
      cta: "Iniciar minha Anamnese",
      somDoCta: somAcao,
      saida: "Explorar primeiro",
    },
  ],
  perfil: [
    {
      alvo: ".pf-topo",
      mira: ".pf-verificado",
      revelaSelo: true,
      kicker: "Conquista desbloqueada · 1/4",
      titulo: "Você ganhou seu Selo de Verificado",
      texto: "Ele marca que você topou calibrar a própria lente no Ciclo 1. A partir de agora, o seu painel acompanha sua evolução real no método.",
    },
    {
      alvo: ".pf-palco",
      kicker: "2/4",
      titulo: "Sua Lente entrou na mesa",
      texto: "Você pode interagir com o boneco, ouvir a frase ou gerar seu Card para Stories — e logo abaixo o seu Contraponto já deixou a primeira provocação.",
    },
    {
      alvo: ".pf-bento",
      kicker: "3/4",
      titulo: "4 frentes, cada uma por si",
      texto: "O contorno mede cada frente com o seu critério. Em Sementes, ele conta as que você ganhou na semana, até 10. Toque em qualquer quadrado para ir direto à seção e ver como avançar.",
    },
    {
      alvo: ".pf-passo",
      kicker: "4/4",
      titulo: "Nunca fique perdido",
      texto: "Sempre que abrir o app, este bloco aponta o passo mais relevante do momento — começando pelo desafio do seu Contraponto.",
      cta: "Começar agora",
      ctaDourado: true,
      somDoCta: somConquista,
    },
  ],
};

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
const achar = (seletor) => {
  const n = seletor ? document.querySelector(seletor) : null;
  return visivel(n) ? n : null;
};
// Sem nenhum toque na página o navegador segura o áudio, e o som sairia atrasado, junto com o do primeiro botão.
const audioLiberado = () => navigator.userActivation?.hasBeenActive ?? true;

// A tela está livre para o tour? (sem vídeo da Lente, sem outra janela aberta, sem ninguém escrevendo)
const telaLivre = () =>
  !document.hidden &&
  !document.querySelector("dialog[open],.nz-revela,.pf-chegando,.sf-festa") &&
  !document.activeElement?.matches("input,textarea,select");

/** Espera `atraso` ms e a tela ficar livre; então chama `abrir`. */
export function agendarTour(abrir, atraso = 500) {
  const tentar = () => (telaLivre() ? abrir() : setTimeout(tentar, 300));
  setTimeout(tentar, atraso);
}

/* ---------- motor ---------- */
const MARGEM = 12; // respiro do balão até a borda útil da tela
const FOLGA = 6; // respiro da moldura em volta do alvo
const VAO = 14; // espaço entre a moldura e o balão (onde fica a seta)
let aberto = false;

/**
 * Abre um dos atos.
 * @param {"intro"|"perfil"} ato
 * @param {object} o
 * @param {Function} [o.aoConcluir] CTA do último passo
 * @param {Function} [o.aoSair]     Pular, ×, ESC ou "Explorar primeiro"; recebe true se a saída foi no último passo
 * @returns {boolean} false se não deu para abrir (navegador antigo ou outro tour já na tela)
 */
export function abrirTour(ato, { aoConcluir, aoSair } = {}) {
  if (aberto || typeof HTMLDialogElement === "undefined") return false;
  const passos = PASSOS[ato];
  const rolagemInicial = scrollY;
  let n = -1;
  let alvo = null;
  let pronto = false; // o balão deste passo já está na tela
  let quadro = 0;
  let medida = "";
  let conquistaPendente = false;
  let pararMusica = null; // só o Ato 1 tem música

  const tela = el("dialog", "tour", { "aria-labelledby": "tour-titulo", "aria-describedby": "tour-texto" });
  tela.dataset.ato = ato;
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
    "</div></div>";
  const $ = (s) => balao.querySelector(s);
  const corpo = $(".tour-corpo");
  const pontos = $(".tour-pontos");
  if (ato === "intro") $(".tour-fechar").before(botaoSom()); // a página atrás está inerte: o Som precisa estar aqui
  passos.forEach(() => pontos.append(el("i")));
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
    const abaixo = embaixo >= alt || (emCima < alt && embaixo >= emCima);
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
    if (!aberto) return;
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
      if (!aberto || !pronto) return;
      await trazer();
      if (aberto) posicionar();
    }, 160);
  }

  function preencher(p) {
    const ultimo = n === passos.length - 1;
    balao.classList.toggle("climax", Boolean(p.climax));
    $(".tour-kicker").textContent = p.kicker;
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
    if (!p.ctaDourado) {
      const seta = el("span", "", { "aria-hidden": "true" });
      seta.textContent = "→";
      seguir.append(seta);
    }
    seguir.classList.toggle("dourado", Boolean(p.climax || p.ctaDourado));
    $(".tour-voltar").hidden = n === 0 || Boolean(p.climax);
    const pular = $(".tour-pular");
    pular.textContent = p.saida || "Pular";
    pular.hidden = ultimo && !p.saida;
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
    if (!aberto || n !== novo) return; // a pessoa já avançou ou saiu durante a rolagem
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
  // Qualquer falha no meio de um passo encerra o tour: a página nunca fica presa.
  function vigiarErro(promessa) {
    promessa.catch((err) => {
      console.warn("[tour]", err);
      encerrar(false);
    });
  }

  function encerrar(concluiu) {
    if (!aberto) return;
    aberto = false;
    cancelAnimationFrame(quadro);
    clearTimeout(esperaResize);
    removeEventListener("resize", aoRedimensionar);
    marcarVisto(ato);
    limparPedido();
    pararMusica?.(concluiu);
    if (tela.open) tela.close(); // devolve cliques e foco à página já, sem esperar animação
    tela.remove();
    if (!concluiu && Math.abs(scrollY - rolagemInicial) > 2) scrollTo({ top: rolagemInicial, behavior: calmo() ? "auto" : "smooth" });
    if (concluiu) aoConcluir?.();
    else aoSair?.(n === passos.length - 1);
  }

  $(".tour-seguir").addEventListener("click", avancar);
  $(".tour-voltar").addEventListener("click", voltar);
  $(".tour-pular").addEventListener("click", sair);
  $(".tour-fechar").addEventListener("click", sair);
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
