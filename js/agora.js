// Ágora · Mapa das Lentes & Conexões. Página: agora.html. Visual: css/agora.css.
// Só acrescenta: lê o perfil já salvo (nome, foto, lente e estágio) e não toca em Tour, Anamnese, Biblioteca, Debates nem Meu Perfil.
//
// Dois modos:
// - por lente (padrão): carrossel de filósofos em cima e, embaixo, um painel de membros por filósofo. Andam juntos (js/agora-pares.js).
// - todas (#todas): uma lista só, com os membros de todas as lentes.

import { initAuth, getState } from "./auth.js";
import { botaoSom } from "./sons.js";
import { calmo, imagemLente, lenteDe, LENTES } from "./perfil-dados.js";
import { ABERTURAS, AREAS, api, avatar, avisar, ehAdmin, el, icone, mensagemErro, opcoes, semAcesso } from "./agora-dados.js";
import { abrirCaixa, abrirCard, abrirFolha, abrirMeuCard, campoTexto, contador, comCard, definirEu, definirMinhaLente, fecharFolha, frenteDoCard, rotulo, selo } from "./agora-card.js";
import { EXEMPLOS, respostasExemplo } from "./agora-exemplos.js";
import { somDesfazer, somEnvio, somNavegar, somToqueLeve } from "./agora-sons.js";
import { dizer } from "./agora-aviso.js";
import { comNivel2 } from "./agora-entrada.js";
import { parear } from "./agora-pares.js";
import { criarMesa } from "./agora-mesa.js";
import { criarExtras } from "./agora-extras.js";

const raiz = document.querySelector("[data-agora]");
const POR_PAGINA = 24;
const CHAVE_DICA = "cc-agora-deslizou"; // a dica de deslizar fica discreta depois do primeiro uso
const filtro = { area: "", uf: "", cidade: "", abertura: "" };
let mapa = null;
let reais = {}; // membros reais por lente, sem filtro
let lentes = []; // LENTES na ordem do app, só as que o banco conhece
let todas = false; // modo "Ver todos"
let par = null; // os dois trilhos sincronizados
let rolando = false;
let vez = 0; // muda quando os filtros ou os dados mudam: resposta atrasada é descartada

const estado = (texto, ...extra) => raiz.replaceChildren(el("p", { class: "ag-estado", role: "status", text: texto }), ...extra);
const daHash = () => {
  const m = location.hash.match(/^#lente=([a-z-]+)$/);
  return m && lenteDe(m[1]) ? m[1] : "";
};
const lista = (slugs) => new Intl.ListFormat("pt-BR", { type: "conjunction" }).format(slugs.map((a) => AREAS[a]).filter(Boolean));
const membros = (n) => (n === 1 ? "1 membro" : `${n} membros`);
const temFiltro = () => Boolean(filtro.area || filtro.uf || filtro.abertura);
const info = (slug) => mapa.lentes.find((l) => l.slug === slug);
// A prévia só aparece para quem ainda não ativou o card, e só em lente sem membro real.
const mostraPrevia = (slug) => !mapa.eu?.visivel && !reais[slug];
const previas = (slug) =>
  EXEMPLOS.filter((e) => (!slug || e.lente === slug) && mostraPrevia(e.lente) && (!filtro.area || e.area === filtro.area) && (!filtro.uf || e.uf === filtro.uf) &&
    (!filtro.cidade || e.cidade === filtro.cidade) && (!filtro.abertura || e.aberturas.includes(filtro.abertura)));

/* ---------- Barra de cima ---------- */
const badge = el("span", { class: "ag-badge", hidden: true });
const badgeFiltro = el("span", { class: "ag-badge", hidden: true });
const pontoCard = el("span", { class: "ag-ponto", hidden: true });
const ferramenta = (texto, traco, fazer, ...extra) => el("button", { type: "button", class: "ag-topo-bt", "aria-label": texto, title: texto, onClick: fazer }, icone(traco), el("span", { class: "ag-topo-txt", text: texto }), ...extra);
const btFiltro = ferramenta("Filtros", '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>', abrirFiltros, badgeFiltro);
const btCaixa = ferramenta("Sinais", '<path d="M4 13l2.5-8h11L20 13v6H4z"/><path d="M4 13h5l1 2.5h4L15 13h5"/>', abrirCaixa, badge);
const btCard = el("button", { type: "button", class: "ag-topo-bt destaque", onClick: abrirMeuCard }, icone('<rect x="4" y="5" width="16" height="14" rx="2.5"/><circle cx="9" cy="11" r="2"/><path d="M6.5 16c.5-1.6 1.4-2.3 2.5-2.3s2 .7 2.5 2.3M14 10h3.5M14 13.5h3.5"/>'), el("span", { text: "Meu Card" }), pontoCard);

/* ---------- Partes da página ---------- */
const trilho = el("div", { class: "ag-lentes", role: "group", "aria-label": "Filósofos" });
const bolinhas = el("div", { class: "ag-bolinhas", role: "group", "aria-label": "Ir para o filósofo" });
const dica = el("p", { class: "ag-dica", text: "‹ Deslize para explorar lentes ›" });
const seta = (texto, traco, passo) => el("button", { type: "button", class: `ag-seta ${passo < 0 ? "antes" : "depois"}`, "aria-label": texto, onClick: () => par.ir(par.indice + passo) }, icone(traco));
const palco = el("section", { class: "ag-palco", "aria-label": "Lentes" },
  el("div", { class: "ag-palco-trilho" }, trilho, seta("Filósofo anterior", '<path d="m15 5-7 7 7 7"/>', -1), seta("Próximo filósofo", '<path d="m9 5 7 7-7 7"/>', 1)),
  el("div", { class: "ag-conector", "aria-hidden": "true" }), bolinhas, dica);
const titulo = el("h2", { class: "ag-h2" });
const conta = el("span", { class: "ag-conta" });
const cabeca = el("header", { class: "ag-cabeca" }, titulo, conta);
const pager = el("div", { class: "ag-pager" });
const listaTodas = el("div", { class: "ag-todas", hidden: true });
let paineis = []; // um por lente, na mesma ordem do carrossel

/* ---------- Sub-abas: Lentes | Pares | Mesa ---------- */
const CHAVE_PARES_VISTOS = "cc-agora-pares-vistos";
let abaAtual = "lentes";
let novidade = ""; // o que há de novo em Pares (muda quando muda a semana ou o quórum fica perto)
const extras = criarExtras((n) => ((novidade = n), pontoPares()));
const badgeMesa = el("span", { class: "ag-seg-badge", hidden: true });
const pontoNovo = el("span", { class: "ag-seg-ponto", hidden: true });
const mesa = criarMesa((n) => ((badgeMesa.hidden = !n), (badgeMesa.textContent = String(n))));
const aba = (id, texto, ...extra) => el("button", { type: "button", role: "tab", "data-aba": id, "aria-selected": String(id === "lentes"), onClick: () => trocarAba(id) }, el("span", { text: texto }), ...extra);
const abas = el("div", { class: "ag-seg", role: "tablist", "aria-label": "Seções da Ágora" }, aba("lentes", "Lentes"), aba("pares", "Pares", pontoNovo), aba("mesa", "Mesa", badgeMesa));
const faixaAtivar = el("div", { class: "ag-ativar", hidden: true });
const vistaLentes = el("div", { class: "ag-vista esperando" }, faixaAtivar, palco, cabeca, pager, listaTodas);
const vistaPares = el("div", { class: "ag-pares-aba", hidden: true }, extras.pares, extras.quorum, extras.lendo, extras.recentes, extras.vazio);
const vistos = () => {
  try {
    return localStorage.getItem(CHAVE_PARES_VISTOS) || "";
  } catch (_) {
    return "";
  }
};
function pontoPares() {
  if (abaAtual === "pares")
    try {
      localStorage.setItem(CHAVE_PARES_VISTOS, novidade);
    } catch (_) {}
  pontoNovo.hidden = !novidade || abaAtual === "pares" || novidade === vistos();
}
function trocarAba(id) {
  if (id === abaAtual) return;
  abaAtual = id;
  for (const b of abas.children) b.setAttribute("aria-selected", String(b.dataset.aba === id));
  vistaLentes.hidden = id !== "lentes";
  vistaPares.hidden = id !== "pares";
  mesa.no.hidden = id !== "mesa";
  btFiltro.hidden = id !== "lentes";
  somNavegar();
  pontoPares();
  if (id === "mesa") mesa.carregar();
  else if (id === "lentes" && !todas && par) requestAnimationFrame(() => par.ir(par.indice, false)); // o trilho escondido perde a posição
}

function montar() {
  raiz.replaceChildren(
    el("header", { class: "ag-topo" }, el("div", { class: "ag-topo-nome" }, el("h1", { text: "Ágora" }), el("p", { class: "ag-sub", text: "Mapa das Lentes & Conexões" })),
      el("div", { class: "ag-topo-acoes" }, botaoSom(), btFiltro,
        ehAdmin() ? ferramenta("Radar", '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 12l6-6"/>', () => import("./agora-radar.js").then((m) => m.abrirRadar())) : null, btCaixa, btCard)),
    abas, vistaLentes, vistaPares, mesa.no
  );
}

/* ---------- Filtros (gaveta) ---------- */
function abrirFiltros() {
  // Lugares que existem de verdade, mais os das prévias ainda na tela.
  const locais = {};
  const chave = (uf, cidade) => JSON.stringify([uf, cidade || ""]);
  for (const x of [...mapa.locais, ...EXEMPLOS.filter((e) => mostraPrevia(e.lente)), ...(filtro.uf ? [filtro] : [])]) {
    locais[chave(x.uf)] = x.uf === "EX" ? "Exterior" : x.uf;
    if (x.cidade) locais[chave(x.uf, x.cidade)] = `${x.cidade}/${x.uf}`;
  }
  const ordenados = Object.fromEntries(Object.entries(locais).sort((a, b) => a[0].localeCompare(b[0], "pt-BR")));
  const campo = (opts, vazio, valor, mudar) => {
    const s = el("select", { onChange: () => (mudar(s.value), somNavegar(), carregar()) }, opcoes(opts, vazio));
    s.value = valor;
    return s;
  };
  const irE = (fazer) => () => (fecharFolha(), fazer());
  const minha = mapa.eu?.lente;
  abrirFolha(
    "Filtros",
    el("div", { class: "ag-atalhos" },
      minha ? el("button", { type: "button", class: "ag-chip", text: "Minha lente", onClick: irE(() => (trocarModo(false), par.ir(lentes.findIndex((l) => l.slug === minha)))) }) : null,
      el("button", { type: "button", class: "ag-chip", text: todas ? "Ver por lente" : "Ver todos", onClick: irE(() => trocarModo(!todas)) })),
    rotulo("Área de atuação", campo(AREAS, "Todas", filtro.area, (v) => (filtro.area = v))),
    rotulo("Cidade ou UF", campo(ordenados, "Todos os lugares", filtro.uf ? chave(filtro.uf, filtro.cidade) : "", (v) => ([filtro.uf, filtro.cidade] = v ? JSON.parse(v) : ["", ""]))),
    rotulo("Abertura", campo(ABERTURAS, "Todas", filtro.abertura, (v) => (filtro.abertura = v))),
    el("div", { class: "ag-dupla-bt" }, el("button", { type: "button", class: "ag-bt", text: "Ver resultado", onClick: fecharFolha }), el("button", { type: "button", class: "ag-bt-2", text: "Limpar filtros", onClick: irE(limpar) }))
  );
}
function limpar() {
  if (temFiltro()) somNavegar();
  Object.assign(filtro, { area: "", uf: "", cidade: "", abertura: "" });
  carregar();
}

/* ---------- Dados ---------- */
// Filtro ou dado novo: relê o mapa e refaz as listas. O filósofo ativo e o que estiver sendo digitado ficam.
async function carregar() {
  const minha = ++vez;
  raiz.classList.add("ag-carregando");
  try {
    const [m, geral] = await Promise.all([api.mapa(filtro), temFiltro() ? api.mapa({}) : null]);
    if (minha !== vez) return;
    const primeira = !mapa;
    mapa = m;
    reais = Object.fromEntries((geral || m).lentes.map((l) => [l.slug, l.membros]));
    definirMinhaLente(m.eu?.lente);
    definirEu(m.eu);
    if (primeira) api.presenca().catch(() => {});
    mesa.carregar();
    if (primeira) montarTrilhos();
    desenharTopo(); // a faixa de ativação nasce junto do carrossel: nada empurra depois
    for (const [i, l] of lentes.entries()) desenharLente(trilho.children[i], l, i);
    for (const p of paineis) {
      p.velho = true;
      if (p !== paineis[par.indice]) p.lista.replaceChildren(); // nada antigo espiando ao lado
    }
    if (todas) carregarTodas();
    else if (primeira) abrirNaLente();
    else {
      mostrar(par.indice);
      prepararVizinhos(par.indice);
    }
    vistaLentes.classList.remove("esperando");
    extras.carregar(m.eu).then((mudouLeitura) => {
      if (!mudouLeitura || minha !== vez) return;
      for (const p of paineis) p.velho = true;
      if (todas) carregarTodas();
      else {
        preparar(paineis[par.indice]);
        prepararVizinhos(par.indice);
      }
    });
  } catch (err) {
    if (minha !== vez) return;
    if (semAcesso(err)) estado("A Ágora abre quando o seu acesso à turma for aprovado.", el("a", { class: "ag-bt", href: "conteudos.html", text: "Ir para a Biblioteca" }));
    else if (!mapa) estado(mensagemErro(err), el("button", { type: "button", class: "ag-bt-2", text: "Tentar de novo", onClick: () => location.reload() }));
    else titulo.textContent = mensagemErro(err);
  } finally {
    if (minha === vez) raiz.classList.remove("ag-carregando");
  }
}
// Um sinal (Afinidade, fio, leitura) só mexe no contador; o resto da tela fica como está.
addEventListener("cc-agora-mudou", async (e) => {
  if (e.detail !== "sinais" || !mapa) return carregar();
  try {
    const m = await api.mapa(filtro);
    mapa.nao_lidos = m.nao_lidos;
    desenharTopo();
  } catch (_) {}
});

function desenharTopo() {
  const { eu, nao_lidos: n } = mapa;
  badge.hidden = !n;
  badge.textContent = n > 9 ? "9+" : String(n);
  btCaixa.setAttribute("aria-label", n ? `Sinais, ${n} não lidos` : "Sinais");
  const usados = [filtro.area, filtro.uf, filtro.abertura].filter(Boolean).length;
  badgeFiltro.hidden = !usados;
  badgeFiltro.textContent = String(usados);
  btFiltro.setAttribute("aria-label", usados ? `Filtros, ${usados} em uso` : "Filtros");
  pontoCard.hidden = Boolean(eu?.visivel);
  faixaAtivar.hidden = Boolean(eu?.visivel);
  if (!eu?.anamnese) faixaAtivar.replaceChildren(el("span", { text: "Modo leitura: a Anamnese libera o seu card" }), el("a", { class: "ag-link", href: "anamnese.html", text: "Fazer" }));
  else if (!eu.visivel) faixaAtivar.replaceChildren(el("span", { text: "Ative seu card em 30s para participar" }), el("button", { type: "button", class: "ag-link", text: "Ativar", onClick: () => comCard(() => {}) }));
}

/* ---------- Carrossel e pager ---------- */
function montarTrilhos() {
  // Sua lente primeiro; depois quem tem gente, do maior para o menor; as abertas por último.
  const minha = mapa.eu?.lente;
  lentes = LENTES.filter((l) => info(l.slug)).sort((a, b) => (b.slug === minha) - (a.slug === minha) || (reais[b.slug] || 0) - (reais[a.slug] || 0));
  trilho.replaceChildren(...lentes.map((l, i) => el("button", { type: "button", class: "ag-lente ag-tilt", onClick: () => i !== par.indice && par.ir(i) })));
  bolinhas.replaceChildren(...lentes.map((l, i) => el("button", { type: "button", "aria-label": l.nome, onClick: () => i !== par.indice && par.ir(i) })));
  paineis = lentes.map((l) => {
    const p = { slug: l.slug, velho: true, cards: [], haMais: false, pergunta: el("div"), lista: el("div", { class: "ag-grade" }), mais: el("button", { type: "button", class: "ag-bt-2 ag-mais", hidden: true, text: "Ver mais" }) };
    p.mais.addEventListener("click", () => verMais(p));
    p.el = el("section", { class: "ag-painel-lente", "aria-label": `Membros com ${l.nome}` }, p.pergunta, p.lista, p.mais);
    return p;
  });
  pager.replaceChildren(...paineis.map((p) => p.el));
  par = parear(trilho, pager, { aoMudar: mostrar, aoEncaixar: encaixou, aoRolar: (sim) => (rolando = sim), calmo });
  // A altura do pager é a do painel ativo: a página rola na vertical normalmente, sem uma rolagem dentro da outra.
  const medir = new ResizeObserver(() => !rolando && ajustarAltura());
  for (const p of paineis) medir.observe(p.el);
  trilho.addEventListener("keydown", (e) => {
    const passo = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!passo) return;
    e.preventDefault();
    par.ir(par.indice + passo);
    trilho.children[par.indice].focus({ preventScroll: true });
  });
  try {
    dica.classList.toggle("usada", Boolean(localStorage.getItem(CHAVE_DICA)));
  } catch (_) {}
}
// Onde o carrossel abre: o endereço, a minha lente ou a primeira com gente.
function indiceInicial() {
  const comGente = lentes.findIndex((l) => reais[l.slug]);
  return [daHash(), mapa.eu?.anamnese && mapa.eu.lente].map((s) => lentes.findIndex((l) => l.slug === s)).find((i) => i >= 0) ?? Math.max(0, comGente);
}
function desenharLente(b, l, i) {
  const x = info(l.slug);
  const minha = mapa.eu?.lente === l.slug;
  const selos = minha && mapa.eu.visivel ? `Sua lente • ${membros(x.membros)}` : x.membros ? membros(x.membros) : minha ? "Lente aberta" : "";
  if (!b.querySelector("img")) {
    // o ativo e os vizinhos já; os outros, quando chegarem perto
    const img = el("img", { loading: Math.abs(i - indiceInicial()) > 1 ? "lazy" : "eager", decoding: "async", alt: "", draggable: "false", src: imagemLente(l.slug) });
    img.addEventListener("error", () => ((img.hidden = true), b.classList.add("sem-retrato")));
    b.append(img, el("span", { class: "ag-lente-txt" }));
  }
  b.classList.toggle("minha", minha);
  b.querySelector(".ag-lente-selo")?.remove();
  if (selos) b.append(el("span", { class: "ag-lente-selo", text: selos }));
  b.querySelector(".ag-lente-txt").replaceChildren(el("strong", { text: l.nome }), el("span", { class: "ag-sintese", text: x.sintese }), el("small", { text: x.censo.length ? `Mais comuns: ${lista(x.censo)}` : !reais[l.slug] ? "Lente aberta — seja o primeiro" : l.subtitulo }));
}

let encaixada = -1; // última posição que já tocou o clique
function abrirNaLente() {
  const inicio = indiceInicial();
  encaixada = inicio; // abrir a página não faz barulho
  par.ir(inicio, false);
}

// O filósofo do centro mudou (talvez ainda sob o dedo): marca o card, o título e prepara a lista.
function mostrar(i) {
  const l = lentes[i];
  [...trilho.children].forEach((b, k) => {
    b.classList.toggle("ativa", k === i);
    b.setAttribute("aria-current", String(k === i));
  });
  [...bolinhas.children].forEach((b, k) => b.classList.toggle("ativa", k === i));
  palco.classList.toggle("no-inicio", i === 0);
  palco.classList.toggle("no-fim", i === lentes.length - 1);
  desenharTitulo();
  preparar(paineis[i]);
  ajustarAltura(true);
}
function encaixou(i) {
  if (todas) return;
  paineis.forEach((p, k) => (p.el.inert = k !== i)); // o Tab não passeia por painéis fora da tela
  ajustarAltura();
  prepararVizinhos(i);
  if (i === encaixada) return;
  encaixada = i;
  somNavegar();
  avisar("agora_filter_philosopher", lentes[i].slug);
  history.replaceState(null, "", `#lente=${lentes[i].slug}`);
  dica.classList.add("usada");
  try {
    localStorage.setItem(CHAVE_DICA, "1");
  } catch (_) {}
  // Trocou de lente no meio de uma lista longa: volta ao começo da nova.
  if (cabeca.getBoundingClientRect().top < 0) cabeca.scrollIntoView({ block: "start", behavior: calmo() ? "auto" : "smooth" });
}
// Prontos para o próximo arraste.
function prepararVizinhos(i) {
  for (const k of [i - 1, i + 1]) if (paineis[k]) preparar(paineis[k]);
}
function ajustarAltura(crescendo = false) {
  if (todas || !par) return;
  const nova = paineis[par.indice].el.offsetHeight;
  pager.style.height = `${crescendo ? Math.max(nova, pager.offsetHeight) : nova}px`;
}

function desenharTitulo() {
  const l = todas ? null : lentes[par.indice];
  const n = l ? info(l.slug).membros : mapa.lentes.reduce((s, x) => s + x.membros, 0);
  titulo.textContent = l ? `Quem está na Ágora com ${l.nome}` : "Quem está na Ágora, em todas as lentes";
  conta.hidden = !n;
  conta.textContent = membros(n);
}

/* ---------- Painel de uma lente ---------- */
const comOrdem = (c, i) => {
  const n = frenteDoCard(c);
  n.style.setProperty("--i", String(Math.min(i, 8)));
  return n;
};
async function buscar(p, pular) {
  const novos = await api.listar({ ...filtro, lente: p.slug }, pular);
  p.haMais = novos.length > POR_PAGINA;
  return novos.slice(0, POR_PAGINA);
}
async function preparar(p) {
  if (!p.velho) return;
  p.velho = false;
  const minha = vez;
  desenharPergunta(p);
  try {
    if (info(p.slug).membros) {
      if (!p.cards.length) p.lista.replaceChildren(el("p", { class: "ag-estado", role: "status", text: "Abrindo…" }));
      const novos = await buscar(p, 0);
      if (minha !== vez) return;
      p.cards = novos;
    } else {
      p.cards = [];
      p.haMais = false;
    }
    const ex = previas(p.slug);
    p.lista.replaceChildren(...(p.cards.length || ex.length ? [...p.cards, ...ex].map(comOrdem) : [vazio(p.slug)]));
    p.mais.hidden = !p.haMais;
  } catch (err) {
    if (minha !== vez) return;
    p.velho = true;
    p.lista.replaceChildren(el("p", { class: "ag-estado", role: "alert", text: mensagemErro(err) }), el("button", { type: "button", class: "ag-bt-2", text: "Tentar de novo", onClick: () => preparar(p) }));
  }
}
async function verMais(p) {
  const minha = vez;
  p.mais.disabled = true;
  try {
    const novos = (await buscar(p, p.cards.length)).filter((n) => !p.cards.some((c) => c.card_id === n.card_id));
    if (minha !== vez) return;
    p.cards.push(...novos);
    p.lista.append(...novos.map(comOrdem));
    p.mais.hidden = !p.haMais;
  } catch (err) {
    p.mais.textContent = `${mensagemErro(err)} Tentar de novo`;
  } finally {
    p.mais.disabled = false;
  }
}
function vazio(slug) {
  const l = lenteDe(slug);
  const eu = mapa.eu;
  if (temFiltro())
    return el("div", { class: "ag-vazio" }, el("p", { class: "ag-vazio-t", text: "Ninguém com esse recorte por aqui." }), el("p", { text: "Deslize para outra lente ou abra o filtro." }), el("button", { type: "button", class: "ag-bt-2", text: "Limpar filtros", onClick: limpar }));
  const meu = !eu?.visivel && (!l || eu?.lente === slug);
  return el("div", { class: "ag-vazio" },
    el("p", { class: "ag-vazio-t", text: l ? "Lente aberta — seja o primeiro" : "A praça ainda vai encher." }),
    el("p", { text: meu ? "Alguém precisa chegar primeiro. Pode ser você." : "Quem tirar esta lente e ativar o card aparece aqui." }),
    meu ? el("button", { type: "button", class: "ag-bt", text: "Ativar meu card", onClick: () => comCard(() => {}) }) : null);
}

/* ---------- Pergunta da Lente: recolhida, abre no lugar ---------- */
function desenharPergunta(p) {
  const chave = `${mapa.eu?.visivel}|${mapa.eu?.lente}|${reais[p.slug] || 0}`;
  if (p.chave === chave) return; // não redesenha por cima do que a pessoa está escrevendo
  p.chave = chave;
  const id = `ag-resp-${p.slug}`;
  const respostas = el("div", { class: "ag-respostas", id, hidden: true });
  const acao = el("span", { class: "ag-pergunta-bt", text: "Ver / Responder" });
  const contar = (n, itens) => (acao.textContent = n ? `Ver / Responder (${n})` : itens ? "Ver / Responder" : "Responder");
  const bt = el("button", { type: "button", class: "ag-pergunta-topo", "aria-expanded": "false", "aria-controls": id },
    el("span", {}, el("small", { text: "Pergunta da Lente" }), el("span", { class: "ag-pergunta-t", text: info(p.slug).pergunta })), acao);
  bt.addEventListener("click", () => {
    respostas.hidden = !respostas.hidden;
    bt.setAttribute("aria-expanded", String(!respostas.hidden));
    somToqueLeve();
  });
  p.pergunta.replaceChildren(el("section", { class: "ag-pergunta" }, bt, respostas));
  desenharRespostas(respostas, p.slug, contar);
}

async function desenharRespostas(caixa, lente, contar) {
  let r;
  try {
    r = await api.respostas(lente);
  } catch (err) {
    caixa.replaceChildren(el("p", { class: "ag-nota", text: mensagemErro(err) }));
    return;
  }
  if (!caixa.isConnected) return;
  const minha = r.find((x) => x.e_meu);
  const todas = [...r, ...(mostraPrevia(lente) ? respostasExemplo(lente) : [])];
  contar(r.filter((x) => !x.oculto).length, todas.length); // o número é só de respostas reais
  const status = el("p", { class: "ag-status", role: "status" });
  const itens = todas.map((x) =>
    el("li", { class: x.oculto ? "oculto" : null },
      el("p", { text: x.texto }),
      el("div", { class: "ag-resposta-pe" },
        el("button", { type: "button", class: "ag-autor", onClick: () => abrirCard(x.card_id), "aria-label": `Abrir o card de ${x.nome}` }, avatar(x.nome, x.avatar), el("span", { text: x.nome })),
        x.exemplo ? selo() : null, x.oculto ? el("span", { class: "ag-nota", text: "Oculta pela moderação" }) : null,
        ehAdmin() && !x.exemplo && !x.e_meu
          ? el("button", { type: "button", class: "ag-link", text: x.oculto ? "Reexibir" : "Ocultar", onClick: () => api.moderar("resposta", x.id, !x.oculto).then(() => desenharRespostas(caixa, lente, contar), (e) => dizer(status, mensagemErro(e), "erro")) })
          : null)));

  let forma = null;
  if (mapa.eu?.lente === lente && mapa.eu.visivel) {
    const txt = campoTexto(240, 3, minha?.texto || "");
    txt.setAttribute("aria-label", "Sua resposta");
    txt.placeholder = "Sua resposta, em até 240 caracteres";
    const enviar = async (texto) => {
      try {
        await api.responder(lente, texto);
        (texto ? somEnvio : somDesfazer)();
        await desenharRespostas(caixa, lente, contar);
      } catch (e) {
        dizer(status, mensagemErro(e), "erro");
      }
    };
    forma = el("form", { class: "ag-responder", onSubmit: (e) => (e.preventDefault(), txt.value.trim() ? enviar(txt.value) : txt.focus()) }, txt, contador(txt),
      el("div", { class: "ag-dupla-bt" }, el("button", { class: "ag-bt", text: minha ? "Salvar resposta" : "Publicar resposta" }), minha ? el("button", { type: "button", class: "ag-bt-2", text: "Apagar", onClick: () => enviar("") }) : null));
  } else if (mapa.eu?.lente === lente && mapa.eu.anamnese) {
    forma = el("p", { class: "ag-nota" }, "Ative o seu card para responder. ", el("button", { type: "button", class: "ag-link", text: "Ativar meu card", onClick: () => comCard(() => {}) }));
  }
  caixa.replaceChildren(...[forma, status, itens.length ? el("ul", {}, itens) : el("p", { class: "ag-nota", text: "Ninguém respondeu ainda." })].filter(Boolean));
}

/* ---------- Modo "Ver todos" ---------- */
function trocarModo(ligar, comHistorico = true) {
  if (ligar === todas) return;
  todas = ligar;
  if (comHistorico) history.pushState(null, "", ligar ? "#todas" : `#lente=${lentes[par.indice].slug}`);
  palco.hidden = pager.hidden = ligar;
  listaTodas.hidden = !ligar;
  if (ligar) {
    somNavegar();
    carregarTodas();
  } else par.ir(par.indice, false);
}
async function carregarTodas(pular = 0) {
  const minha = vez;
  desenharTitulo();
  try {
    const novos = await api.listar(filtro, pular);
    if (minha !== vez || !todas) return;
    const haMais = novos.length > POR_PAGINA;
    const cards = [...novos.slice(0, POR_PAGINA), ...(haMais ? [] : previas(""))];
    if (!pular) listaTodas.replaceChildren(el("button", { type: "button", class: "ag-link", text: "← Voltar às lentes", onClick: () => trocarModo(false) }), el("div", { class: "ag-grade" }));
    listaTodas.querySelector(".ag-mais")?.remove();
    listaTodas.querySelector(".ag-grade").append(...(cards.length || pular ? cards.map(comOrdem) : [vazio("")]));
    if (haMais) listaTodas.append(el("button", { type: "button", class: "ag-bt-2 ag-mais", text: "Ver mais", onClick: () => carregarTodas(pular + POR_PAGINA) }));
  } catch (err) {
    if (minha === vez) listaTodas.replaceChildren(el("p", { class: "ag-estado", role: "alert", text: mensagemErro(err) }));
  }
}
addEventListener("popstate", () => {
  if (!mapa) return;
  trocarModo(location.hash === "#todas", false);
  const i = lentes.findIndex((l) => l.slug === daHash());
  if (!todas && i >= 0 && i !== par.indice) par.ir(i);
});

/* ---------- Inclinação 3D: segue o mouse; no toque, só enquanto o dedo está parado no card, e nunca durante a rolagem ---------- */
if (!calmo()) {
  let alvo = null;
  const soltar = () => {
    if (alvo) for (const p of ["--rx", "--ry", "--mx", "--my"]) alvo.style.removeProperty(p);
    alvo = null;
  };
  const mover = (e) => {
    const t = (!rolando && e.target.closest?.(".ag-tilt:not(.ag-lente), .ag-lente.ativa")) || null;
    if (t !== alvo) soltar();
    if (!t) return;
    alvo = t;
    const r = t.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    t.style.setProperty("--ry", `${((x - 0.5) * 9).toFixed(2)}deg`);
    t.style.setProperty("--rx", `${((0.5 - y) * 7).toFixed(2)}deg`);
    t.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
    t.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
  };
  raiz.addEventListener("pointermove", mover, { passive: true });
  raiz.addEventListener("pointerdown", mover, { passive: true });
  raiz.addEventListener("pointerleave", soltar);
  for (const ev of ["pointerup", "pointercancel"]) addEventListener(ev, (e) => e.pointerType !== "mouse" && soltar(), { passive: true });
}

/* ---------- Início ---------- */
(async () => {
  await initAuth();
  const st = getState();
  if (!st.configured) return estado(st.configError || "Área de Membros indisponível no momento.");
  if (!st.user) return location.replace("conteudos.html#entrar");
  montar();
  avisar("agora_view");
  await carregar();
  if (mapa && location.hash === "#todas") trocarModo(true, false);
})();
