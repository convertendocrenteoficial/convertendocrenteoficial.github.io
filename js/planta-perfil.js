// Planta do ciclo de 90 regas, em volta do Palco da Lente (Meu Perfil).
// O ramo cresce por fora da borda do .pf-palco: do vaso, embaixo à esquerda, sobe pela lateral (até 40 regas),
// passa por cima (até 60), desce pela direita (até 80) e volta por baixo até o vaso (90, com o fruto).
// Regras: a planta nunca morre nem zera por ausência; 1 rega por dia de Brasília, liberada por uma prática de um dia
// anterior. Quem decide é o banco (planta_estado e registrar_rega_planta): aqui só se desenha.
// Sem a migration 20270101120000_planta_90_regas.sql, a planta fica escondida e o Palco segue como sempre.

import { getClient, traduzirErro } from "./auth.js";
import { calmo } from "./perfil-dados.js";
import { somAba, somConquista, somGota } from "./ui-sons.js";

export const REGAS = 90;

// Falas aprovadas pelo vivek: não reescrever. {acao} vira a prática mais recente (ACOES).
const FALAS = {
  socrates: {
    plantio: "Sua semente está na terra. Explore o app hoje — amanhã a gente testa o que brotou.",
    rega: "{acao}. Bora regar e ver qual segunda pergunta cresce disso?",
    fruto: "Noventa dias fazendo a segunda pergunta. O primeiro fruto está aí — e já tem broto novo pedindo exame.",
  },
  popper: {
    plantio: "Semente plantada — agora é hipótese em campo. Pratique hoje e volte amanhã para a primeira rega.",
    rega: "{acao}. Vamos regar o que resistiu ao teste?",
    fruto: "Noventa regas depois, o primeiro fruto se sustentou no teste do tempo. Pronto pro Ciclo 2?",
  },
  "tomas-de-aquino": {
    plantio: "A semente entrou na terra. Explore hoje e volte amanhã para a primeira rega.",
    rega: "{acao}. Vamos regar — uma ideia forte cresce quando encara boas objeções.",
    fruto: "Noventa dias ouvindo o melhor do outro lado deram fruto. O segundo ciclo já começou na borda.",
  },
  aristoteles: {
    plantio: "Primeira premissa no vaso: sua semente está plantada. Explore hoje e volte amanhã para regar.",
    rega: "{acao}. Constância vira hábito: vamos dar a rega de hoje?",
    fruto: "Excelência não foi um ato isolado — foram 90 regas. Seu primeiro fruto chegou.",
  },
  hume: {
    plantio: "Ainda é só uma semente — sem prometer floresta antes da hora. Pratique hoje e volte amanhã para regar.",
    rega: "{acao}. Um passo real por vez: vamos regar?",
    fruto: "Agora não é palpite, é evidência acumulada: 90 regas, 1 fruto real na moldura.",
  },
  arendt: {
    plantio: "Semente plantada fora do piloto automático. Explore o app hoje e volte amanhã para a primeira rega.",
    rega: "{acao}. Pensar por conta própria pede cuidado diário. Vamos regar?",
    fruto: "Noventa dias pensando sem copiar roteiro pronto. Olha o primeiro fruto aí.",
  },
  montaigne: {
    plantio: "Sem pressa: a semente já está no vaso. Caminhe pelo app hoje e volte amanhã para regar.",
    rega: "{acao}. Um pouco de água hoje, sem ansiedade pelo resultado. Vamos?",
    fruto: "Quem suporta o tempo da dúvida colhe sem pressa. Noventa regas e o primeiro fruto.",
  },
  nietzsche: {
    plantio: "Semente na terra. Ideia confortável não cria raiz — entre em atrito hoje e volte amanhã para regar.",
    rega: "{acao}. Cortando o enfeite, a raiz firma. Vamos regar?",
    fruto: "O que não cedeu ao conforto floresceu. Noventa dias de atrito real: eis o seu primeiro fruto.",
  },
  spinoza: {
    plantio: "Semente plantada de cabeça fria. Explore hoje sem armadura e volte amanhã para regar.",
    rega: "{acao}. Com calma e clareza a planta sobe. Vamos dar a rega de hoje?",
    fruto: "Noventa dias examinando ideias sem vestir armadura. O primeiro fruto amadureceu.",
  },
  beauvoir: {
    plantio: "Sua semente está no vaso — revisão também faz crescer. Pratique hoje e volte amanhã para regar.",
    rega: "{acao}. Ideia viva muda a prática: vamos regar?",
    fruto: "Você sustentou 90 dias pensando por conta própria. Primeiro fruto colhido — e o próximo broto já subiu.",
  },
  hipatia: {
    plantio: "Semente registrada na origem. Explore uma análise hoje e volte amanhã para a primeira rega.",
    rega: "{acao}. Raiz forte pede fonte boa. Vamos regar?",
    fruto: "Noventa dias indo à fonte sem atalho. Seu primeiro fruto está completo.",
  },
  peirce: {
    plantio: "Semente posta na mesa. Teste uma ideia hoje e volte amanhã para a primeira rega.",
    rega: "{acao}. A investigação avança passo a passo — vamos regar?",
    fruto: "Noventa dias colocando ideias à prova deram o primeiro fruto. O Ciclo 2 já abriu o caminho.",
  },
};
const FALA_SEMENTE = "Sua semente está pronta para o vaso.";
const FALA_OUTROS_FRUTOS = "Mais 90 regas, mais um fruto na moldura. Vamos ao próximo ciclo?";
const ACOES = {
  biblioteca: "você avançou na Biblioteca",
  atrito: "você registrou um atrito no Cofre",
  cofre: "você revisitou o seu Cofre",
  contraponto: "você respondeu ao Contraponto",
  expedicao: "você concluiu uma Expedição na Régua",
  agora: "você trocou na Ágora",
};
const DICAS = {
  praticou: "Prática de hoje registrada. Volte amanhã para regar.",
  regada: "Já regada hoje — volte amanhã após uma prática",
  livre: "Faça uma prática hoje na Biblioteca, Cofre, Régua ou Ágora para liberar a rega amanhã",
};

// Vídeo curto do filósofo regando: quando existir, pôr o arquivo em assets/filosofos-planta/<slug>-regar.mp4 e o slug
// aqui (o Safari não mostra a transparência do .webm). Sem o slug na lista, ou se o vídeo falhar, fica o retrato.
const COM_MIDIA = new Set([]);

/* ---------- estado (o do banco e o da prévia do admin, que é só memória) ---------- */
let estado = null; // null = sem a camada de banco: planta escondida
let previa = null;
let lidoEm = 0;
const vigente = () => previa || estado;

/** Lê a planta no banco. Nunca lança: sem a migration (ou sem conexão na 1ª leitura), a planta fica escondida. */
export async function carregarPlanta() {
  try {
    const { data, error } = await getClient().rpc("planta_estado");
    if (!error && typeof data?.regas_no_ciclo === "number") {
      estado = data;
      lidoEm = Date.now();
    }
  } catch (_) {}
}

/** Depois de "Apagar tudo da sua jornada" (LGPD): o vaso volta a esperar a semente. */
export function esquecerPlanta() {
  if (!estado) return;
  estado = estadoNovo();
  montada?.pintarTudo();
}

const estadoNovo = (mais = {}) => ({
  plantada: false, ciclo_numero: 1, regas_no_ciclo: 0, frutos_colhidos: 0, regada_hoje: false, praticou_hoje: false,
  rega_liberada: false, acao_origem: null, acao_ontem: null, ...mais,
});

// As mesmas ações do banco, só na memória (prévia do admin).
function simular(acao) {
  const p = previa;
  if (acao === "plantar") return { ...p, plantada: true, ok: true };
  if (acao === "novo_ciclo") return { ...p, ciclo_numero: p.ciclo_numero + 1, regas_no_ciclo: 1, regada_hoje: true, ok: true };
  const n = p.regas_no_ciclo + 1;
  return { ...p, regas_no_ciclo: n, frutos_colhidos: p.frutos_colhidos + (n === REGAS ? 1 : 0), regada_hoje: true, rega_liberada: false, ok: true };
}

async function agir(acao) {
  if (previa) return (previa = simular(acao));
  const { data, error } = await getClient().rpc("registrar_rega_planta", { acao });
  if (error) throw error;
  estado = data;
  lidoEm = Date.now();
  return data;
}

/* ---------- peças ---------- */
function el(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "text") n.textContent = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2).toLowerCase(), v);
    else n.setAttribute(k, v === true ? "" : String(v));
  }
  n.append(...filhos.filter(Boolean));
  return n;
}
const NS = "http://www.w3.org/2000/svg";
function svg(tag, attrs = {}, ...filhos) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  n.append(...filhos);
  return n;
}
const entre = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));

const VASO = `<svg viewBox="0 0 48 50" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="pl-barro" x1="0" x2="1"><stop offset="0" stop-color="#3A4258"/><stop offset=".38" stop-color="#232A3C"/><stop offset="1" stop-color="#10141F"/></linearGradient>
    <radialGradient id="pl-luz"><stop offset="0" stop-color="#FFD98A" stop-opacity=".85"/><stop offset="1" stop-color="#E5B85B" stop-opacity="0"/></radialGradient>
  </defs>
  <ellipse cx="24" cy="47" rx="14" ry="2.4" fill="#000" opacity=".35"/>
  <path d="M10.5 17h27l-3.4 25.2a4.4 4.4 0 0 1-4.4 3.8H18.3a4.4 4.4 0 0 1-4.4-3.8z" fill="url(#pl-barro)" stroke="#E5B85B" stroke-opacity=".5" stroke-width=".9"/>
  <path d="M12.6 29.5c7 2.2 15.8 2.2 22.8 0" fill="none" stroke="#D9A441" stroke-opacity=".7" stroke-width=".9"/>
  <ellipse cx="24" cy="16" rx="15.5" ry="4.6" fill="#2B3246" stroke="#E5B85B" stroke-opacity=".75" stroke-width="1"/>
  <ellipse cx="24" cy="16.2" rx="12.6" ry="3.2" fill="#1D130B"/>
  <path d="M14.5 16.600c2-1.3 4-.6 6-1.200s5 .2 7-.3 4 .5 6 1.2" fill="none" stroke="#6B4A28" stroke-width=".8" stroke-linecap="round"/>
  <g class="pl-semente"><circle cx="24" cy="15" r="9" fill="url(#pl-luz)"/><path d="M24 11.600c2 1.2 2.6 2.7 2.2 4.3-.4 1.3-1.2 1.9-2.2 1.900s-1.8-.6-2.2-1.900c-.4-1.6.2-3.1 2.2-4.300z" fill="#E5B85B"/></g>
  <ellipse class="pl-onda" cx="24" cy="16" rx="12" ry="3" fill="none" stroke="#9BD3F5" stroke-width="1"/>
</svg>`;

/* ---------- o traço ---------- */
const FOLGA = 8; // distância entre a borda do Palco e o ramo
const RAIO = 20 + FOLGA; // raio do canto do Palco (perfil.css) + folga
const TERRA = 28; // da borda de baixo do Palco até a terra do vaso
const VASO_X = 14; // centro do vaso, contado da lateral esquerda do Palco

// Pontos a cada ~5 px, no sentido em que a planta cresce, com uma ondulação leve de ramo.
function tracado(L, A) {
  const cru = [[VASO_X, A + TERRA], [VASO_X - 0.4, A + TERRA - 7], [VASO_X - 1.4, A + 13]];
  const canto = (cx, cy, de, ate) => {
    for (let i = 0; i <= 9; i++) {
      const t = ((de + ((ate - de) * i) / 9) * Math.PI) / 180;
      cru.push([cx + RAIO * Math.cos(t), cy + RAIO * Math.sin(t)]);
    }
  };
  const reta = (x1, y1, x2, y2) => {
    const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / 5));
    for (let i = 1; i < n; i++) cru.push([x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n]);
  };
  const [e, d, c, b] = [20, L - 20, 20, A - 20];
  const marcos = {};
  canto(e, b, 112, 180);
  reta(-FOLGA, b, -FOLGA, c);
  canto(e, c, 180, 270);
  marcos.topo = cru.length - 1;
  reta(e, -FOLGA, d, -FOLGA);
  canto(d, c, 270, 360);
  marcos.direita = cru.length - 1;
  reta(L + FOLGA, c, L + FOLGA, b);
  marcos.pe = cru.length;
  canto(d, b, 0, 90);
  reta(d, A + FOLGA, VASO_X + 12, A + FOLGA);
  cru.push([VASO_X + 8, A + FOLGA + 1.5], [VASO_X + 3, A + FOLGA + 5]);

  let s = 0;
  const pts = cru.map(([x, y], i) => {
    const [ax, ay] = cru[Math.max(0, i - 1)];
    const [bx, by] = cru[Math.min(cru.length - 1, i + 1)];
    const ang = Math.atan2(by - ay, bx - ax);
    if (i) s += Math.hypot(x - ax, y - ay);
    return { x, y, ang, s };
  });
  for (const p of pts) {
    const o = 1.3 * Math.sin(p.s / 8.5) * entre(p.s, 30, 60) * entre(s - p.s, 0, 30);
    p.x += o * Math.sin(p.ang);
    p.y -= o * Math.cos(p.ang);
  }
  // De quantas regas até onde o ramo vai.
  const nos = [[0, 0], [1, 14], [10, 58], [40, pts[marcos.topo].s], [60, pts[marcos.direita].s], [80, pts[marcos.pe].s], [REGAS, s]];
  const onde = (v) => {
    const i = Math.max(1, nos.findIndex(([n]) => v <= n));
    const [[n0, s0], [n1, s1]] = [nos[i - 1], nos[i]];
    return s0 + ((s1 - s0) * (v - n0)) / (n1 - n0);
  };
  const em = (alvo) => {
    const i = Math.max(1, pts.findIndex((p) => p.s >= alvo));
    const [a, z] = [pts[i - 1], pts[i]];
    const t = entre(alvo, a.s, z.s);
    return { x: a.x + (z.x - a.x) * t, y: a.y + (z.y - a.y) * t, ang: z.ang, s: alvo };
  };
  let dTraco = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [p, q] = [pts[i], pts[i + 1]];
    dTraco += `Q${p.x.toFixed(1)} ${p.y.toFixed(1)} ${((p.x + q.x) / 2).toFixed(1)} ${((p.y + q.y) / 2).toFixed(1)}`;
  }
  const fim = pts[pts.length - 1];
  dTraco += `L${fim.x.toFixed(1)} ${fim.y.toFixed(1)}`;
  return { d: dTraco, total: s, onde, em, direita: pts[marcos.direita].s, pe: pts[marcos.pe].s };
}

const FOLHA = "M0 0C2.6-4 7.6-4.8 12 0 7.8 2 3 2.2 0 0z";
const lugar = (p, giro, escala) => `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${((p.ang * 180) / Math.PI + giro).toFixed(1)}) scale(${escala.toFixed(3)})`;

// Desenha a planta de um Palco de L x A px. pintar(v) aceita frações: é isso que faz o traço crescer aos poucos.
function desenhar(camada, L, A, sobra) {
  const t = tracado(L, A);
  const traco = (classe) => svg("path", { class: classe, d: t.d, pathLength: t.total.toFixed(1), "stroke-dasharray": `${t.total.toFixed(1)} ${(t.total + 40).toFixed(1)}` });
  const auras = [14, 9, 5].map((larg) => {
    const a = traco("pl-aura"); // três traços sobrepostos fazem o brilho suave sem filtro (o Safari falha com blur em SVG)
    a.style.strokeWidth = larg;
    return a;
  });
  const [ramo, luz] = [traco("pl-ramo"), traco("pl-ramo-luz")];
  const folhas = [];
  const grupo = svg("g", { class: "pl-folhas" });
  for (let s = 74, i = 0; s < t.total - 16; s += 25, i++) {
    if (Math.abs(s - t.direita - 6) < 20 || Math.abs(s - t.pe - 22) < 24) continue; // lugar do fruto e do broto dourado
    const fora = i % 2 === 0;
    const no = svg("path", { d: FOLHA });
    folhas.push({ no, p: t.em(s), giro: fora ? -40 : 24, max: fora ? 0.95 : 0.6 });
    grupo.append(no);
  }
  const ponta = [svg("path", { d: FOLHA }), svg("path", { d: FOLHA, class: "pl-espelho" })];
  const gPonta = svg("g", { class: "pl-ponta" }, ...ponta);

  // Botão (perto das 80) e fruto (90): pendurados na curva de cima, à direita, do lado de fora.
  const g = t.em(t.direita + 2);
  const halo = Math.min(16, sobra - FOLGA - 0.5);
  const pendente = svg("g", { transform: `translate(${(g.x + 1).toFixed(1)} ${g.y.toFixed(1)})` });
  const botao = svg("g", { class: "pl-botao" });
  botao.innerHTML = '<path d="M0 0v5" /><path class="pl-carmesim" d="M0 4.500c4.2 2.6 5 7.4 0 12.5-5-5.1-4.2-9.9 0-12.500z"/><path class="pl-sepala" d="M0 4c-3 .8-4.4 3-4.3 6C-2.4 9.4-.7 7.4 0 4zM0 4c3 .8 4.4 3 4.3 6C2.4 9.4.7 7.4 0 4z"/>';
  const fruto = svg("g", { class: "pl-fruto" });
  fruto.innerHTML = `<radialGradient id="pl-halo"><stop offset=".3" stop-color="#FF4358" stop-opacity=".75"/><stop offset="1" stop-color="#FF4358" stop-opacity="0"/></radialGradient><ellipse class="pl-fruto-halo" fill="url(#pl-halo)" cx="0" cy="14" rx="${halo}" ry="17"/><path d="M0 0v7"/><circle class="pl-carmesim" cx="0" cy="14" r="7"/><path class="pl-brilho" d="M-3.8 12.400c.4-1.7 1.5-2.7 3-3"/><path class="pl-sepala" d="M0 6.400c-2.8-.6-4.2.3-5 2 2 .8 3.8.3 5-2zM0 6.400c2.8-.6 4.2.3 5 2-2 .8-3.8.3-5-2z"/>`;
  pendente.append(fruto, botao);

  // Broto dourado das 90 regas, no canto de baixo à direita.
  const pe = t.em(t.pe + 22);
  const broto = svg("g", { class: "pl-broto" }, svg("path", { d: "M0 0C2-2 3-4 3.5-7" }), svg("path", { d: FOLHA, transform: "translate(3.5 -6.5) rotate(-118) scale(.62)" }), svg("path", { d: FOLHA, transform: "translate(3.5 -6.5) rotate(-22) scale(.62)" }));

  camada.replaceChildren(...auras, ramo, luz, grupo, gPonta, pendente, broto);

  return function pintar(v) {
    const s = t.onde(v);
    for (const x of [...auras, ramo, luz]) x.setAttribute("stroke-dashoffset", (t.total - s).toFixed(1));
    for (const f of folhas) {
      const k = entre(s, f.p.s + 4, f.p.s + 34);
      f.no.setAttribute("transform", lugar(f.p, f.giro, f.max * k));
      f.no.style.display = k ? "" : "none";
    }
    // As duas folhinhas da ponta: nascem no broto e seguem na frente do ramo até a moldura fechar.
    const p = t.em(s);
    const cresce = v < 0.05 ? 0 : (0.4 + 0.5 * entre(v, 1, 10)) * (1 - 0.35 * entre(v, 10, 16)) * (1 - entre(v, 88.5, REGAS));
    gPonta.style.display = cresce ? "" : "none";
    ponta[0].setAttribute("transform", lugar(p, -42, cresce));
    ponta[1].setAttribute("transform", `${lugar(p, 42, cresce)} scale(1 -1)`);
    const bot = entre(v, 66, 80) * (1 - entre(v, 89, REGAS));
    botao.setAttribute("transform", `scale(${bot.toFixed(3)})`);
    botao.style.display = bot ? "" : "none";
    const fr = entre(v, 89, REGAS);
    fruto.setAttribute("transform", `scale(${fr.toFixed(3)})`);
    fruto.style.display = broto.style.display = fr ? "" : "none";
    broto.setAttribute("transform", `translate(${pe.x.toFixed(1)} ${pe.y.toFixed(1)}) rotate(58) scale(${(1.35 * fr).toFixed(3)})`);
    for (const a of auras) a.style.opacity = (0.025 + 0.085 * fr).toFixed(3);
  };
}

/* ---------- montagem ---------- */
let montada = null; // a planta que está na tela (o dossiê pode ser remontado na prévia de lente)

const contagem = (e) => `${e.regas_no_ciclo}/${REGAS}`;
const frutosTexto = (n) => `${n} ${n === 1 ? "fruto da planta colhido" : "frutos da planta colhidos"}`;

/**
 * Abraça o Palco com a planta. `retrato` é uma função que devolve o retrato pequeno do filósofo da Lente.
 * Devolve sempre a moldura com o Palco dentro; sem estado do banco (e sem prévia), só o Palco aparece.
 */
export function molduraPlanta(palco, { lente, retrato, admin = false }) {
  const falas = FALAS[lente.slug] || FALAS.socrates;
  const camada = svg("svg", { class: "pl-ramos", "aria-hidden": "true", focusable: "false" });
  const contador = el("p", { class: "pl-contador" });
  const vaso = el("button", { type: "button", class: "pl-vaso", onClick: tocarVaso });
  vaso.innerHTML = VASO;
  const balao = el("div", { class: "pl-balao", role: "group", "aria-label": "A planta do seu ciclo" });
  const dobra = el("div", { class: "pl-dobra" }, el("div", {}, balao));
  const avisos = el("p", { class: "pl-voz", role: "status", "aria-live": "polite" });
  const base = el("div", { class: "pl-base" }, vaso, el("div", { class: "pl-linha" }, contador, admin ? seletorPrevia() : null), dobra, avisos);
  const caixa = el("div", { class: "pl-moldura" }, el("div", { class: "pl-quadro" }, palco, camada), base);

  let pintar = null;
  let mostrado = 0; // regas desenhadas agora (com fração durante o crescimento)
  let quadro = 0;
  let ocupado = false;
  let dica = false;
  let sumir = 0;

  function medir() {
    const [L, A] = [palco.offsetWidth, palco.offsetHeight];
    if (!L || !A || !vigente()) return;
    const sobra = Math.max(17, Math.min(28, Math.floor(caixa.getBoundingClientRect().left)));
    const alto = A + sobra + TERRA + 2;
    camada.setAttribute("viewBox", `${-sobra} ${-sobra} ${L + 2 * sobra} ${alto}`);
    camada.style.cssText = `left:${-sobra}px;top:${-sobra}px;width:${L + 2 * sobra}px;height:${alto}px`;
    pintar = desenhar(camada, L, A, sobra);
    pintar(mostrado);
  }
  function crescer(ate, ms) {
    cancelAnimationFrame(quadro);
    const de = mostrado;
    if (calmo() || !ms || !pintar) {
      mostrado = ate;
      pintar?.(ate);
      return;
    }
    const t0 = performance.now();
    const passo = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / ms));
      mostrado = de + (ate - de) * (1 - (1 - k) ** 3);
      pintar?.(mostrado);
      if (k < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
  }

  function pintarBase() {
    const e = vigente();
    caixa.classList.toggle("sem-planta", !e);
    if (!e) return;
    caixa.classList.toggle("pl-plantada", e.plantada);
    caixa.classList.toggle("pl-completa", e.regas_no_ciclo >= REGAS);
    caixa.classList.toggle("pl-brotou", e.regas_no_ciclo > 0);
    contador.replaceChildren(el("b", { text: contagem(e) }), ` ${e.regas_no_ciclo ? "regas" : ""}`.trimEnd());
    if (e.frutos_colhidos) contador.append(el("span", { class: "pl-frutos", role: "img", "aria-label": frutosTexto(e.frutos_colhidos), title: frutosTexto(e.frutos_colhidos), text: String(e.frutos_colhidos) }));
    vaso.setAttribute("aria-label", `Planta do seu ciclo: ${e.regas_no_ciclo} de ${REGAS} regas`);
  }

  const rosto = () => {
    const box = el("span", { class: "pl-rosto", "aria-hidden": "true" });
    if (!COM_MIDIA.has(lente.slug)) return box.append(retrato()), box;
    const v = el("video", { muted: true, playsinline: true, autoplay: !calmo(), preload: "auto", src: `assets/filosofos-planta/${lente.slug}-regar.mp4` });
    v.muted = true;
    v.addEventListener("error", () => box.replaceChildren(retrato()));
    box.append(v);
    return box;
  };
  function abrir(texto, botao = null, tipo = "acao") {
    clearTimeout(sumir);
    dica = tipo === "dica";
    balao.className = `pl-balao pl-balao-${tipo}`;
    balao.replaceChildren(...(tipo === "dica" ? [] : [rosto()]), el("p", { text: texto }), ...(botao ? [botao] : []));
    dobra.classList.add("aberta");
    dobra.inert = false;
  }
  function fechar() {
    dica = false;
    dobra.classList.remove("aberta");
    dobra.inert = true;
  }
  const botaoAcao = (texto, fazer) => {
    const b = el("button", { type: "button", class: "pl-bt", text: texto });
    b.addEventListener("click", async (ev) => {
      if (ocupado) return;
      peloTeclado = ev.detail === 0;
      ocupado = true;
      b.disabled = true;
      try {
        await fazer();
      } catch (err) {
        abrir(traduzirErro(err), botaoAcao(texto, fazer));
      }
      ocupado = false;
    });
    return b;
  };

  // O balão só fica aberto quando há algo a fazer.
  function pintarBalao() {
    const e = vigente();
    if (!e) return;
    if (!e.plantada) return abrir(FALA_SEMENTE, botaoAcao("Plantar semente", plantar));
    if (e.regas_no_ciclo >= REGAS) return abrir(e.frutos_colhidos > 1 ? FALA_OUTROS_FRUTOS : falas.fruto, botaoAcao("Iniciar próximo ciclo da planta", novoCiclo), "acao pl-balao-fruto");
    if (e.rega_liberada) {
      const acao = `${e.acao_ontem ? "Ontem" : "Na última vez"} ${ACOES[e.acao_origem] || ACOES.biblioteca}`;
      return abrir(falas.rega.replace("{acao}", acao), botaoAcao("Regar", regar));
    }
    fechar();
  }
  function pintarTudo() {
    cancelAnimationFrame(quadro);
    mostrado = vigente()?.regas_no_ciclo || 0;
    pintarBase();
    medir();
    pintarBalao();
  }

  // Classe de animação de uma vez só no vaso.
  const animarVaso = (classe, ms) => {
    if (calmo()) return;
    vaso.classList.add(classe);
    setTimeout(() => vaso.classList.remove(classe), ms);
  };
  const anunciar = (texto) => (avisos.textContent = texto);
  // O botão do balão some depois do uso: quem usa teclado ou leitor de tela continua no vaso (no toque, nada muda).
  let peloTeclado = false;
  const devolverFoco = () => peloTeclado && vaso.focus({ preventScroll: true });

  async function plantar() {
    await agir("plantar");
    pintarBase();
    animarVaso("pl-plantando", 1500);
    somGota();
    abrir(falas.plantio, null, "fala");
    anunciar(falas.plantio);
    devolverFoco();
    sumir = setTimeout(fechar, 12000);
  }
  async function regar() {
    const r = await agir("regar");
    if (!r.ok) return pintarTudo(); // já regada em outro aparelho, por exemplo
    if (!calmo()) {
      vaso.append(...[0, 1, 2, 3, 4].map((i) => el("i", { class: "pl-gota", style: `--i:${i}` })));
      setTimeout(() => vaso.querySelectorAll(".pl-gota").forEach((x) => x.remove()), 1700);
    }
    animarVaso("pl-regando", 1900);
    somGota();
    pintarBase();
    crescer(r.regas_no_ciclo, 1900);
    const feito = `Regada! ${contagem(r)} no ciclo`;
    abrir(feito, null, "fala");
    anunciar(feito);
    devolverFoco();
    sumir = setTimeout(() => {
      if (r.regas_no_ciclo < REGAS) return fechar();
      somConquista();
      pintarBalao();
    }, 3000);
  }
  async function novoCiclo() {
    const r = await agir("novo_ciclo");
    if (!r.ok) return pintarTudo();
    somGota();
    pintarBase();
    crescer(r.regas_no_ciclo, 1600);
    fechar();
    devolverFoco();
  }

  function textoDica() {
    const e = vigente();
    return e.praticou_hoje ? DICAS.praticou : e.regada_hoje ? DICAS.regada : DICAS.livre;
  }
  async function tocarVaso() {
    if (ocupado) return;
    somAba();
    const acao = balao.querySelector(".pl-bt");
    if (acao && dobra.classList.contains("aberta")) return acao.focus();
    if (dica) return fechar();
    const antes = JSON.stringify(vigente());
    if (!previa) await carregarPlanta(); // a prática de agora há pouco já conta na dica
    if (JSON.stringify(vigente()) !== antes) pintarTudo();
    if (!balao.querySelector(".pl-bt") || !dobra.classList.contains("aberta")) {
      abrir(textoDica(), null, "dica");
      anunciar(textoDica());
    }
  }

  // Só admin: todos os estágios, só na memória desta página. Nada vai para o banco.
  function seletorPrevia() {
    const sel = el(
      "select",
      { class: "pl-previa", "aria-label": "Modo de teste (só admin): prévia da planta", title: "Modo de teste (só admin): prévia nesta página; não grava nada." },
      el("option", { value: "", text: "Teste: minha planta" }),
      ...[0, 10, 30, 60, 80, 90].map((n) => el("option", { value: n, text: `Dia ${n}` })),
      el("option", { value: "rega", text: "Rega liberada" }),
      el("option", { value: "89", text: "Rega do Dia 90" })
    );
    sel.value = previa?.opcao || "";
    sel.addEventListener("change", () => {
      const o = sel.value;
      const liberada = { plantada: true, rega_liberada: true, acao_origem: "biblioteca", acao_ontem: true };
      if (!o) previa = null;
      else if (o === "rega") previa = estadoNovo({ ...liberada, regas_no_ciclo: previa?.regas_no_ciclo < 89 ? previa.regas_no_ciclo || 13 : 13, opcao: o });
      else if (o === "89") previa = estadoNovo({ ...liberada, regas_no_ciclo: 89, opcao: o });
      else previa = estadoNovo({ plantada: o !== "0", regas_no_ciclo: Number(o), frutos_colhidos: o === "90" ? 1 : 0, regada_hoje: o !== "0", opcao: o });
      somAba();
      pintarTudo();
    });
    return sel;
  }

  montada = { caixa, pintarTudo, dicaAberta: () => dica, fechar, livre: () => !ocupado && !dobra.classList.contains("aberta") };
  dobra.inert = true;
  pintarTudo();
  if ("ResizeObserver" in window) new ResizeObserver(medir).observe(palco);
  addEventListener("resize", () => caixa.isConnected && medir());
  return caixa;
}

// A dica fecha no toque fora e no Esc.
document.addEventListener("click", (e) => {
  if (montada?.dicaAberta() && !e.target.closest(".pl-base")) montada.fechar();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && montada?.dicaAberta()) montada.fechar();
});
// App reaberto no dia seguinte sem recarregar (comum no iPhone): confere se a rega já foi liberada.
document.addEventListener("visibilitychange", async () => {
  if (document.visibilityState !== "visible" || previa || !estado || !montada?.livre() || Date.now() - lidoEm < 60e3) return;
  await carregarPlanta();
  if (montada.livre()) montada.pintarTudo();
});
