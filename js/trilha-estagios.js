// Trilha de Maturação do Meu Perfil: barra tátil entre o Palco e a Faixa Bento, checklist dos estágios e celebração.
// Os estágios (Raiz, Broto, Tronco e Copa) e as regras são os de ESTAGIOS, em js/perfil-dados.js, e quem decide
// o nível é o banco (função meu_estagio). Aqui só se mostra: nada é gravado fora do aparelho.
// O Fruto fica na ponta da barra, mas não é estágio: é o que a Copa dá a cada ciclo de 90 dias fechado.

import { ESTAGIOS, CICLO_DIAS, PROTOCOLO, calmo } from "./perfil-dados.js";
import { icone3d } from "./icones-3d.js";
import { somAba, somAcao, somConquista } from "./ui-sons.js";

const NOS = [...ESTAGIOS.map(({ k, t }) => ({ k, t })), { k: "fruto", t: "Fruto" }];
const COPA = ESTAGIOS.length;
const CHAVE_CELEBRADO = "fruto_estagio_celebrado_v1"; // { [user_id]: { n: nível, f: frutos } }, só neste aparelho

function el(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2).toLowerCase(), v);
    else n.setAttribute(k, v === true ? "" : String(v));
  }
  n.append(...filhos.filter((f) => f !== null && f !== undefined && f !== false));
  return n;
}
function icone(classe, html) {
  const s = el("span", { class: classe, "aria-hidden": "true" });
  s.innerHTML = html;
  return s;
}
const TRACO = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" focusable="false">${d}</svg>`;
const CHECK = TRACO('<path d="M5 12.5l4.2 4.2L19 7"/>');
const SETA = TRACO('<path d="M9 5.5l6.5 6.5L9 18.5"/>');
const FECHAR = TRACO('<path d="M6 6l12 12M18 6L6 18"/>');

/** Progresso rumo ao próximo estágio. `dia` = dia do ciclo (1 a 90). */
export function progressoTrilha({ nivel, passos }, dia) {
  const prox = ESTAGIOS[nivel] || null;
  if (!prox) return { prox: null, pct: 100, faltam: 0 };
  const faltam = prox.passos.filter(([k]) => !passos[k]).length;
  // A Copa tem um passo só, que abre no dia 90: sem contar os dias, a barra ficaria parada em 0% por semanas.
  const pct = prox.k === "copa" ? Math.min(99, Math.round((dia / CICLO_DIAS) * 100)) : Math.round(((prox.passos.length - faltam) / prox.passos.length) * 100);
  return { prox, pct, faltam };
}

/**
 * @param ctx.estado  () => { nivel, frutos, passos, previa } ou null
 * @param ctx.dia     () => dia do ciclo em curso
 * @param ctx.cofre   () => passos do Cofre feitos no ciclo em curso
 * @param ctx.acao    (passo) => { rotulo, ir }, o botão que leva até onde o passo se faz
 * @param ctx.verCard () => abre o Card para Stories
 * @param ctx.uid     () => id do membro
 */
export function criarTrilha(ctx) {
  const barra = el("button", { type: "button", class: "pf-trilha", "aria-haspopup": "dialog", onClick: () => abrir() });

  function pintar() {
    const e = ctx.estado();
    barra.hidden = !e;
    if (!e) return;
    const { prox, pct } = progressoTrilha(e, ctx.dia());
    const atual = ESTAGIOS[e.nivel - 1];
    const pilula = prox ? `${pct}% para ${prox.t}` : "100% · Ciclo consolidado";
    // Cada trecho vale um intervalo entre dois nós. Na Copa, o primeiro fruto já veio: a trilha chega ao fim.
    const cheio = prox ? Math.max(0, e.nivel - 1 + (e.nivel ? pct / 100 : 0)) / (NOS.length - 1) : 1;
    barra.setAttribute("aria-label", `Trilha de maturação. Seu estágio: ${atual?.t || "ainda não começou"}. ${pilula}. Ver o que falta`);
    barra.style.setProperty("--cheio", cheio.toFixed(3));
    barra.replaceChildren(
      el(
        "span",
        { class: "pf-trilha-cab" },
        el("span", { class: "pf-trilha-rot", text: e.previa ? "Prévia de teste" : "Trilha de maturação" }),
        atual ? el("span", { class: "pf-trilha-badge", text: atual.t }) : null,
        el("span", { class: "pf-trilha-pilula" }, pilula, icone("pf-trilha-seta", SETA))
      ),
      el(
        "span",
        { class: "pf-trilha-nos" },
        el("span", { class: "pf-trilha-linha" }, el("i")),
        ...NOS.map((n, i) => {
          const fruto = n.k === "fruto";
          const feito = fruto ? e.frutos > 0 : i < e.nivel;
          const aqui = i === e.nivel - 1;
          return el(
            "span",
            { class: `pf-no no-${n.k}${feito ? " feito" : ""}${aqui ? " atual" : ""}` },
            icone("pf-no-ico", icone3d(n.k)),
            feito && !aqui ? (fruto ? el("b", { class: "pf-no-selo", text: String(e.frutos) }) : icone("pf-no-selo", CHECK)) : null,
            el("span", { class: "pf-no-nome", text: n.t })
          );
        })
      )
    );
  }

  /* ---------- checklist ---------- */
  function janela(classe, rotuladoPor) {
    const d = el("dialog", { class: `pf-dialog ${classe}`, "aria-labelledby": rotuladoPor });
    d.addEventListener("click", (ev) => ev.target === d && d.close());
    d.addEventListener("close", () => d.remove());
    return d;
  }

  function situacaoDe([k, t], ok, e) {
    if (ok) return { t, conta: "Feito", ok };
    if (k === "cofre") {
      const n = e.previa ? 3 : ctx.cofre();
      return { t, conta: `${n}/${PROTOCOLO.length}`, parte: n / PROTOCOLO.length };
    }
    if (k === "reavaliacao") {
      const dia = ctx.dia();
      return { t, conta: `Dia ${dia} de ${CICLO_DIAS}`, parte: dia / CICLO_DIAS };
    }
    return { t, conta: "Pendente" };
  }
  const item = ({ t, conta, ok, parte }) =>
    el(
      "li",
      { class: ok ? "ok" : null },
      icone("pf-item-ico", ok ? CHECK : ""),
      el("span", { class: "pf-item-t", text: t }),
      el("span", { class: "pf-item-n", text: conta }),
      parte === undefined ? null : el("span", { class: "pf-item-barra", "aria-hidden": "true", style: `--p:${(parte * 100).toFixed(1)}%` }, el("i"))
    );

  function corpoDo(i, e) {
    if (NOS[i].k === "fruto") {
      return [
        el("p", { text: "A copa é a parte da árvore que dá fruto. Quando você chega nela, cada ciclo de 90 dias fechado com a reavaliação gera um fruto. Só você vê esse número." }),
        el(
          "ul",
          { class: "pf-itens" },
          item({ t: "Chegar à Copa", conta: e.nivel >= COPA ? "Feito" : "Pendente", ok: e.nivel >= COPA }),
          item({ t: "Seus frutos", conta: String(e.frutos || 0), ok: e.frutos > 0 })
        ),
      ];
    }
    return [el("ul", { class: "pf-itens" }, ...ESTAGIOS[i].passos.map((p) => item(situacaoDe(p, i < e.nivel || Boolean(e.passos[p[0]]), e))))];
  }

  function abrir() {
    const e = ctx.estado();
    if (!e || document.querySelector(".pf-trilha-dlg")) return;
    somAba();
    const { prox, pct, faltam } = progressoTrilha(e, ctx.dia());
    const atual = ESTAGIOS[e.nivel - 1];
    const d = janela("pf-trilha-dlg", "pf-trilha-t");

    const painel = el("div", { class: "pf-trilha-painel", role: "tabpanel", id: "pf-trilha-painel", tabindex: "0" });
    const abas = NOS.map((n, i) =>
      el(
        "button",
        {
          type: "button",
          role: "tab",
          id: `pf-trilha-aba-${n.k}`,
          "aria-controls": "pf-trilha-painel",
          class: `pf-no no-${n.k}${(n.k === "fruto" ? e.frutos > 0 : i < e.nivel) ? " feito" : ""}`,
          onClick: () => (somAba(), escolher(i)),
        },
        icone("pf-no-ico", icone3d(n.k)),
        el("span", { class: "pf-no-nome", text: n.t })
      )
    );
    const escolher = (i, foco = false) => {
      abas.forEach((a, j) => {
        a.setAttribute("aria-selected", String(i === j));
        a.tabIndex = i === j ? 0 : -1;
      });
      if (foco) abas[i].focus();
      const situacao = i === e.nivel - 1 ? "Você está aqui" : i === e.nivel && i < COPA ? "Próximo" : i < e.nivel ? "Conquistado" : "";
      painel.setAttribute("aria-labelledby", abas[i].id);
      painel.replaceChildren(el("h3", {}, NOS[i].t, situacao ? el("small", { text: situacao }) : ""), ...corpoDo(i, e));
    };
    const lista = el("div", { class: "pf-trilha-abas", role: "tablist", "aria-label": "Estágios" }, ...abas);
    lista.addEventListener("keydown", (ev) => {
      const passo = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
      if (!passo) return;
      ev.preventDefault();
      const i = abas.findIndex((a) => a.getAttribute("aria-selected") === "true");
      somAba();
      escolher((i + passo + abas.length) % abas.length, true);
    });

    // O botão do rodapé leva ao primeiro passo que falta no próximo estágio.
    const pendente = prox ? prox.passos.find(([k]) => !e.passos[k])?.[0] : "reavaliacao";
    const acao = pendente ? ctx.acao(pendente) : null;
    const resumo = !prox
      ? "Você chegou à Copa. O próximo fruto vem na próxima reavaliação."
      : prox.k === "copa"
        ? "Falta 1 passo para Copa: a reavaliação do fim do ciclo."
        : `${faltam === 1 ? "Falta 1 passo" : `Faltam ${faltam} passos`} para ${prox.t}.`;

    d.append(
      el(
        "div",
        { class: "pf-trilha-topo" },
        el("div", {}, el("p", { class: "pf-trilha-rot", text: e.previa ? "Prévia de teste" : "Trilha de maturação" }), el("h2", { id: "pf-trilha-t", text: atual ? `Seu estágio: ${atual.t}` : "Seu estágio" })),
        (() => {
          const b = icone("pf-trilha-x-ico", FECHAR);
          return el("button", { type: "button", class: "pf-trilha-x", "aria-label": "Fechar", onClick: () => (somAba(), d.close()) }, b);
        })()
      ),
      el(
        "div",
        { class: "pf-trilha-rola" },
        el("div", { class: "pf-trilha-resumo" }, el("p", { text: resumo }), el("b", { text: `${pct}%` }), el("span", { class: "pf-trilha-barra", "aria-hidden": "true", style: `--p:${pct}%` }, el("i"))),
        lista,
        painel
      ),
      acao
        ? el(
            "div",
            { class: "pf-trilha-pe" },
            el("button", { type: "button", class: "an-btn pf-trilha-cta", onClick: () => { somAcao(); d.close(); acao.ir(); } }, acao.rotulo, icone("pf-trilha-seta", SETA))
          )
        : ""
    );
    escolher(prox ? e.nivel : COPA);
    document.body.append(d);
    d.showModal();
  }

  /* ---------- celebração ---------- */
  const lerCelebrados = () => {
    try {
      const v = JSON.parse(localStorage.getItem(CHAVE_CELEBRADO) || "{}");
      return v && typeof v === "object" ? v : {};
    } catch (_) {
      return {};
    }
  };
  const gravarCelebrado = (n, f) => {
    try {
      localStorage.setItem(CHAVE_CELEBRADO, JSON.stringify({ ...lerCelebrados(), [ctx.uid()]: { n, f } }));
    } catch (_) {}
  };

  function festejar(k, { frutos = 1 } = {}) {
    const no = NOS.find((n) => n.k === k);
    const titulo = k === "fruto" ? "Seu novo fruto" : `Você chegou ${k === "copa" ? "à" : "ao"} ${no.t}`;
    const texto = {
      broto: "Você salvou uma reflexão no Caderno e concluiu um debate.",
      tronco: "Você fez os 6 passos do Cofre, uma microcalibração e investigou a contribuição de um colega.",
      copa: "Você fechou o ciclo de 90 dias com a reavaliação. A sua Copa já deu o primeiro fruto.",
      fruto: `Mais um ciclo de 90 dias fechado com a reavaliação. ${frutos === 1 ? "Você tem 1 fruto" : `Você tem ${frutos} frutos`}.`,
    }[k];
    const d = janela(`pf-festa no-${k}${calmo() ? " parada" : ""}`, "pf-festa-t");
    const arte = el("div", { class: "pf-festa-arte", "aria-hidden": "true" }, icone("pf-festa-ico", icone3d(k)));
    if (k === "copa") arte.append(icone("pf-festa-fruto", icone3d("fruto")));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.26;
      const r = 78 + ((i * 29) % 34);
      arte.append(el("i", { style: `--x:${(Math.cos(a) * r).toFixed(0)}px;--y:${(Math.sin(a) * r * 0.8).toFixed(0)}px;--d:${(i * 47) % 260}ms` }));
    }
    d.append(
      arte,
      el("h2", { id: "pf-festa-t", text: titulo }),
      el("p", { text: texto }),
      el(
        "div",
        { class: "pf-festa-acoes" },
        el("button", { type: "button", class: "an-btn", text: "Continuar", onClick: () => (somAba(), d.close()) }),
        el("button", { type: "button", class: "an-btn-2", text: "Ver meu Card", onClick: () => { somAcao(); d.close(); ctx.verCard(); } })
      )
    );
    document.body.append(d);
    d.showModal();
    somConquista();
  }

  // Espera o vídeo da Lente, o tour, a festa da Semente e quem estiver escrevendo.
  const livre = () =>
    !document.hidden &&
    !document.querySelector("dialog[open],.nz-revela,.pf-chegando,.sf-festa") &&
    !document.activeElement?.matches("input:not([type=checkbox],[type=radio]),textarea,select");
  let esperando = false;
  function quandoLivre(fazer) {
    if (esperando) return;
    esperando = true;
    const tentar = () => {
      if (!livre()) return setTimeout(tentar, 400);
      esperando = false;
      fazer();
    };
    setTimeout(tentar, 900);
  }

  /** Compara com o último estágio celebrado neste aparelho e festeja se subiu. Só com o estágio que veio do banco. */
  function conferir() {
    const e = ctx.estado();
    if (!e || e.previa || !e.nivel) return;
    const antes = lerCelebrados()[ctx.uid()] || { n: 1, f: 0 }; // a Raiz não tem festa: a Anamnese já revela a Lente
    if (e.nivel <= antes.n && e.frutos <= antes.f) {
      if (e.nivel < antes.n || e.frutos < antes.f) gravarCelebrado(e.nivel, e.frutos); // "Apagar tudo" recalcula o estágio
      return;
    }
    quandoLivre(() => {
      const agora = ctx.estado() || e;
      gravarCelebrado(agora.nivel, agora.frutos);
      festejar(agora.nivel > antes.n ? ESTAGIOS[agora.nivel - 1].k : "fruto", { frutos: agora.frutos });
    });
  }

  pintar();
  return { barra, pintar, abrir, conferir, testarFesta: (k) => quandoLivre(() => festejar(k)) };
}
