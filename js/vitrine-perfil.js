// Vitrine Embaçada: o que aparece em Perfil, Régua e Cofre para quem escolheu "Explorar primeiro" e ainda não fez a Anamnese.
// O fundo é uma silhueta fixa, igual para todo mundo: nada aqui lê ou grava dado do membro, no banco ou no aparelho.
// Os guias reais dessas salas não abrem nem contam como vistos; "? Como funciona" mostra só um balão de prévia.
// Visual: css/vitrine-perfil.css (cartão e desfoque) e perfil.css (os mesmos blocos do Perfil de verdade).

import { calmo, CCMET, PROTOCOLO } from "./perfil-dados.js";
import { icone3d, seloVerificado } from "./icones-3d.js";
import { somAcao } from "./ui-sons.js";
import { abrirPrevia, linhaComo } from "./tour-onboarding.js";

/* ---------- Textos (escritos pelo dono da página: não reescrever) ---------- */
const SALAS = {
  perfil: {
    titulo: "Sua Lente e seu painel central nascem aqui",
    texto: "Assim que você concluir a Anamnese (~3 min), este espaço libera seu Selo de Verificado, seu filósofo à mesa, seu Contraponto de treino e seu mapa de evolução.",
  },
  regua: {
    titulo: "Seu espelho de evolução nas 12 semanas",
    texto: "A Régua compara seu ponto de partida com suas práticas na Biblioteca em 5 critérios — sem nota escolar nem ranking. Faça a Anamnese para registrar o seu Dia 1 e destravar este painel.",
  },
  cofre: {
    titulo: "Sua memória privada contra o autoengano",
    texto: "Aqui ficam uma convicção sua trancada para revisar no fim do ciclo, o Protocolo de 6 passos e todas as anotações que você fizer nos debates e nos atritos do dia. Faça a Anamnese para abrir o seu Cofre.",
  },
};
const DO_HASH = { "#regua": "regua", "#cofre": "cofre" };

/* ---------- Silhuetas: os blocos reais, com barras no lugar dos dados ---------- */
const varias = (n, fazer) => Array.from({ length: n }, (_, i) => fazer(i)).join("");
const barra = (largura, classe = "") => `<i class="vt-barra ${classe}" style="width:${largura}%"></i>`;
const linhas = (...larguras) => larguras.map((l) => barra(l)).join("");
const cartao = (classe, ...dentro) => `<div class="pf-card ${classe}">${barra(38, "rotulo")}${dentro.join("")}</div>`;

const FUNDOS = {
  perfil: () =>
    `<div class="vt-topo"><span class="pf-avatar"></span>${barra(34, "titulo")}<span class="vt-selo">${seloVerificado()}</span></div>` +
    `<div class="pf-palco vt-lente"><svg class="vt-filosofo" viewBox="0 0 120 150"><circle cx="60" cy="42" r="27"/><path d="M36 48c0 34 10 44 24 44s24-10 24-44zM8 150c2-42 22-58 52-58s50 16 52 58z"/></svg><div>${barra(50, "rotulo")}${barra(86, "titulo")}${linhas(94, 80, 62)}</div></div>` +
    `<div class="vt-trilha">${varias(4, () => "<span></span>")}</div>` +
    `<div class="pf-bento">${["semente", "ciclo", "selo", "protocolo"].map((k) => `<div class="pf-bento-card tom-${k}"><span class="pf-bento-ico">${icone3d(k)}</span>${linhas(58, 40)}</div>`).join("")}</div>` +
    cartao("pf-passo", barra(74, "titulo"), linhas(96, 88, 52)) +
    cartao("", linhas(92, 84, 90, 48)),
  regua: () =>
    cartao("pf-cadencia-card", linhas(70), `<div class="pf-cadencia acesa">${varias(12, (i) => `<span class="pf-semana${i < 5 ? " ativa" : ""}"><i></i></span>`)}</div>`, linhas(94, 60)) +
    cartao("pf-regua-card", `<div class="pf-regua viva">${CCMET.map((c, i) => `<div class="pf-crit"><div class="pf-crit-bt"><span class="pf-crit-topo"><span>${c.t}</span></span><span class="pf-regua-trilho" style="--hoje:${[62, 80, 46, 72, 55][i]}%"><i class="pf-regua-fill"></i></span></div></div>`).join("")}</div>`) +
    cartao("pf-selos-card", `<div class="pf-selos">${varias(4, (i) => `<div class="pf-selo${i < 2 ? " ativo" : ""}"><span class="pf-selo-icone">${icone3d("selo")}</span>${linhas(70, 46)}</div>`)}</div>`) +
    cartao("", `<div class="gm-exp">${barra(60, "titulo")}${linhas(92, 78)}</div>`),
  cofre: () =>
    cartao(
      "pf-cofre",
      `<div class="vt-trancado"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>${linhas(88, 72, 50)}</div>`,
      `<div class="pf-protocolo">${PROTOCOLO.map((p, i) => `<div class="pf-passo-item"><span class="pf-check"></span><div><strong>${i + 1}. ${p.t}</strong>${linhas(82)}</div></div>`).join("")}</div>`
    ) + cartao("pf-caderno", barra(56, "titulo"), linhas(94, 88, 70), `<div class="gm-exp">${linhas(90, 64)}</div>`),
};

const CADEADO = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3M12 15v2.4"/></svg>';

/** Monta a Vitrine em `raiz` e troca de sala com a barra do app, sem recarregar. */
export function montarVitrine(raiz) {
  document.documentElement.classList.add("vt-pagina");
  let atual = "";
  function desenhar(sala) {
    if (sala === atual) return;
    atual = sala;
    const { titulo, texto } = SALAS[sala];
    const palco = document.createElement("div");
    palco.className = "vt-palco";
    palco.innerHTML =
      `<div class="vt-fundo" aria-hidden="true" inert>${FUNDOS[sala]()}</div>` +
      `<section class="vt-cartao" aria-labelledby="vt-titulo"><span class="vt-cadeado">${CADEADO}</span>` +
      `<h1 id="vt-titulo">${titulo}</h1><p>${texto}</p>` +
      '<a class="vt-cta" href="anamnese.html">Fazer minha Anamnese (~3 min) <span aria-hidden="true">→</span></a>' +
      '<a class="vt-seguir" href="conteudos.html#analises">Continuar explorando</a></section>';
    palco.querySelector(".vt-cta").addEventListener("click", somAcao);
    const como = linhaComo(sala, () => abrirPrevia(sala, { alvo: ".vt-cartao", aoCalibrar: () => setTimeout(() => (location.href = "anamnese.html"), 180) }));
    raiz.dataset.vtSala = sala;
    raiz.replaceChildren(como, palco);
    scrollTo({ top: 0, behavior: calmo() ? "auto" : "smooth" });
  }
  const daHash = (h) => desenhar(DO_HASH[h] || "perfil");
  addEventListener("cc-perfil-aba", (e) => daHash(e.detail)); // toque na barra do app (navegacao.js)
  addEventListener("hashchange", () => daHash(location.hash));
  daHash(location.hash);
}
