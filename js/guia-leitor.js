// Leitor único dos Guias de Leitura e Fricção: monta qualquer livro a partir do JSON (js/guia-esquema.js).
// Tudo entra por textContent; o JSON só aceita **negrito** e *itálico*, nunca HTML. Nenhuma IA roda aqui.
// - Escuro: uma aba por vez, com as pílulas. Modo Papel: fundo claro e leitura contínua.
// - Respostas vão para o Caderno de Fricção (dentro do Cofre), privadas de cada membro.
// - Progresso em progresso_conteudos, uma linha por guia. Terminar um guia não conta como concluir um debate.
import { getClient, getState, traduzirErro } from "./auth.js";
import { el, CATEGORIAS } from "./desafios-comum.js";
import { CCMET, ESCALA_CCMET, rotuloCriterio, semanaIso } from "./perfil-dados.js";
import { abrirCardDesafio } from "./card-desafio.js";
import { abrirRelacionado } from "./desafios.js";
import { registrarEvento, marcoGuia } from "./telemetria.js";
import { tocar } from "./sons.js";
import { ABAS } from "./guia-esquema.js";
import { CHAVE_LEVAR, MINIMO_REGISTRO, registroConta } from "./guia-regras.js";
import { montarAudio } from "./guia-audio.js";
import { descartarRascunho, fecharConvite, gravarMemoria, guardarConvite, guardarPosicao, guardarRascunho, posicaoDe, rascunhoDe } from "./memoria-leitura.js";
import { avisarDestino } from "./aviso-destino.js";
import { abrirCamada } from "./camadas.js";

const semAcento = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const escapar = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Marcos do guia guardados em progresso_conteudos.protocolo_passos: {abas:{resumo:true}, ultima, micro_inicial, confianca_inicial, chips:{lente:"cai"}, auditorias:{id:{notas:{clareza:3…}, confianca, em}}, concluido_em}. */
export function lidasDe(passos) {
  return ABAS.filter(([k]) => passos?.abas?.[k]).length;
}

// Uma linha por aba: o que é, e para onde vai o que a pessoa escreve ali.
const SUBTITULOS = {
  resumo: "Contexto, conceitos-chave e o fio da obra — para dominar o livro em si antes de testá-lo.",
  eixos: "Os argumentos centrais com citações e página. Alterne entre Essencial e Completo no seu ritmo.",
  friccao: "Onde o argumento da obra é posto à prova nos critérios da Régua, sem aceitar nada no automático.",
  disputas: "Dois lados fortes de um mesmo conflito na obra, sem veredito pronto — leia as fontes e forme seu juízo.",
  gancho: "Como a ideia do livro aparece no dia a dia, com desafios práticos e cards para puxar conversa.",
  espelho: "A lente da obra virada para seus próprios hábitos. Privado: fica salvo neste livro e no seu Cofre.",
  exercicio: "Prática guiada para tirar a ideia do papel. Privado: fica salvo aqui e no Caderno de Fricção.",
  fontes: "Edições, método, glossário e índice para conferir qualquer citação sem confiar no escuro.",
};
const SUB_MICRO = "Antes e depois da leitura: mede se sua certeza se moveu após cruzar os dois lados — não existe resposta “certa”.";
// Por que escrever ali. Fica acima de cada campo, junto da linha que diz onde o texto é guardado.
const PORQUE = {
  pausa: "Por que escrever: pôr a dúvida em palavras mostra se você concorda com o argumento ou só foi levado por ele.",
  espelho: "Por que escrever: um hábito escrito por você é mais difícil de disfarçar do que uma lente que você só leu.",
  exercicio: "Por que escrever: é usando a ideia em um caso seu que você descobre se ela ficou.",
};
const ABA_DA_CAIXA = { pausa: "friccao", espelho: "espelho", exercicio: "exercicio" };
const PRIVADO = "Privado · Fica salvo aqui no livro e no seu Caderno de Fricção (Cofre/Perfil).";
const CHIPS = [["cai", "Já caí nisso"], ["observar", "Preciso observar"], ["nao", "Não me pegou"]];
const COMO = [
  ["Presença", "o que conta é ler e ouvir de verdade. Passar pelas abas não rende Semente."],
  ["Calibração", "você marca sua resposta e sua confiança antes e depois da leitura, para ver o que se moveu."],
  ["Escrita honesta", "o guia se conclui com a pergunta final e uma prática sua, não com pontos a cada clique."],
];

/** Confiança de 0% a 100%, ao lado da escolha. Sem escrita e sem campo no JSON do livro. */
function termometro(valor, aoMudar) {
  const saida = el("output", { class: "micro-conf", text: `${valor}%` });
  const range = el("input", { type: "range", min: "0", max: "100", step: "5", value: String(valor), "aria-label": "Sua confiança nessa resposta, de 0% a 100%", "aria-valuetext": `${valor}%` });
  range.addEventListener("input", () => {
    saida.textContent = `${range.value}%`;
    range.setAttribute("aria-valuetext", saida.textContent);
    aoMudar(Number(range.value));
  });
  return el(
    "div",
    { class: "gl-termo-conf" },
    el("p", { class: "gl-termo-rot", text: "Quanta confiança você tem nessa resposta?" }),
    el("div", { class: "micro-range" }, range, saida),
    el("div", { class: "micro-range-legenda", "aria-hidden": "true" }, el("span", { text: "0% · nenhuma" }), el("span", { text: "100% · total" }))
  );
}

/**
 * @param {object} o
 * @param {HTMLElement} o.corpo  área de leitura (é ela que rola)
 * @param {HTMLElement} o.sync   faixa do audiobook
 * @param {HTMLElement} o.micro  gaveta da Microcalibração
 * @param {object} o.guia        JSON já conferido
 * @param {boolean} o.papel      começa em Modo Papel
 * @param {boolean} o.ensaio     prévia: nada é lido nem gravado
 * @param {() => Promise<object>} o.lerCaixas
 * @param {(caixa:string, lente:string, texto:string) => Promise<boolean>} o.salvarCaixa
 * @param {(faixa:object) => Promise<string>} o.enderecoDe
 * @param {(passos:object) => void} [o.aoProgresso]
 * @param {string} [o.alvo]  caixa do Caderno a mostrar ao abrir (só o id, como "espelho-l1")
 * @param {() => void} o.aoAbrirMicro
 * @param {() => boolean} o.vale  o leitor ainda está neste guia?
 */
export async function montarGuia(o) {
  const { corpo, sync, micro, guia, ensaio = false } = o;
  const { slug, abas } = guia;
  const uid = getState().user?.id;
  const client = getClient();
  let papel = o.papel;
  let vivo = true;
  let ativa = "resumo";

  /* ---------- o que já está guardado ---------- */
  let passos = { abas: {} };
  let podeGravar = !ensaio;
  let caixas = {};
  let calibrada = null;
  let praticou = false; // já participou do Mural deste livro ou respondeu um desafio relacionado
  if (!ensaio) {
    const relacionadosDoLivro = abas.gancho.desafiosRelacionados;
    const [p, c, m, mural, feitos, acervo] = await Promise.all([
      client.from("progresso_conteudos").select("*").eq("user_id", uid).eq("conteudo_slug", slug).maybeSingle(),
      o.lerCaixas(),
      client.from("calibracoes").select("*").eq("user_id", uid).eq("conteudo_slug", slug).maybeSingle(),
      client.from("mural_posts").select("id,oculto_moderacao").eq("user_id", uid).eq("conteudo_slug", slug).eq("oculto_moderacao", false).limit(1),
      relacionadosDoLivro.length ? client.from("desafios_respostas").select("desafio_id").eq("user_id", uid) : { data: [] },
      relacionadosDoLivro.length ? client.from("desafios_acervo").select("id,slug").in("slug", relacionadosDoLivro) : { data: [] },
    ]);
    if (!o.vale()) return null;
    podeGravar = !p.error; // sem saber o que já existe, não arrisca gravar por cima
    passos = { ...p.data?.protocolo_passos, abas: { ...p.data?.protocolo_passos?.abas } };
    caixas = c;
    calibrada = m.data || null;
    praticou = Boolean(mural.data?.length) || (feitos.data || []).some((r) => (acervo.data || []).some((d) => d.id === r.desafio_id));
    // Este aparelho sabe o ponto mais recente; o banco traz a última aba de outro aparelho.
    const aba = ABA_DA_CAIXA[o.alvo?.split("-")[0]] || posicaoDe(slug).aba || passos.ultima;
    if (ABAS.some(([k]) => k === aba)) ativa = aba;
  }
  let gravando = 0;
  const gravarJa = async () => {
    clearTimeout(gravando);
    gravando = 0;
    if (!podeGravar) return;
    const linha = { user_id: uid, conteudo_slug: slug, concluido: Boolean(passos.concluido_em), protocolo_passos: passos };
    const { error } = await client.from("progresso_conteudos").upsert(linha, { onConflict: "user_id,conteudo_slug" });
    if (error) console.warn("[guia]", error.message);
  };
  const gravar = () => {
    if (!podeGravar) return;
    clearTimeout(gravando);
    gravando = setTimeout(gravarJa, 1200);
  };

  /* ---------- conclusão honesta: pergunta final da Microcalibração + 1 prática (40 letras no Caderno, Mural ou desafio) ---------- */
  const quadros = [];
  const temFinal = () => Boolean(calibrada?.respostas_json?.final);
  const temPratica = () => praticou || Object.values(caixas).some(registroConta);
  const aoPraticar = () => {
    praticou = true;
    conferirConclusao();
  };
  function quadroConclusao() {
    const q = el("section", { class: "gl-conclusao", "aria-live": "polite" });
    quadros.push(q);
    pintarQuadro(q);
    return q;
  }
  function pintarQuadro(q) {
    if (passos.concluido_em) return q.replaceChildren(el("p", { class: "gl-concluido", text: "✓ Guia concluído" }));
    const item = (feito, t) => el("li", { class: feito ? "feito" : null }, el("span", { "aria-hidden": "true", text: feito ? "✓" : "○" }), el("span", { text: t }), el("span", { class: "vh", text: feito ? " (feito)" : " (falta)" }));
    q.replaceChildren(
      el("p", { class: "gl-rot", text: "Para concluir este guia" }),
      el("ul", {}, item(temFinal(), "Pergunta final da Microcalibração"), item(temPratica(), `1 prática: um registro de ${MINIMO_REGISTRO} letras, uma participação no Mural ou um desafio relacionado respondido`))
    );
  }
  function conferirConclusao() {
    if (!ensaio && podeGravar && !passos.concluido_em && temFinal() && temPratica()) {
      passos.concluido_em = new Date().toISOString();
      gravarJa();
      fecharConvite(slug);
      marcoGuia(slug, Boolean(abas.friccao.casosAuditoria?.length)); // o banco confere as duas coisas antes de aceitar
      o.aoProgresso?.(passos);
    }
    quadros.forEach(pintarQuadro);
  }

  /* ---------- texto com **negrito**, *itálico* e termos do glossário ---------- */
  const glossario = new Map(abas.fontes.glossario.map((g) => [semAcento(g.termo), g]));
  const termos = [...abas.fontes.glossario].map((g) => escapar(g.termo)).sort((a, b) => b.length - a.length);
  const rxTermo = termos.length ? new RegExp(`(?<![\\p{L}\\p{N}])(${termos.join("|")})(?![\\p{L}\\p{N}])`, "iu") : null;
  let vistos = new Set(); // cada termo só é marcado na primeira vez de cada aba

  function mostrarDefinicao(botao, g) {
    const pai = botao.closest("p, li, dd, blockquote, td") || botao.parentElement;
    const aberta = pai.querySelector(":scope > .gl-def");
    const mesma = aberta?.dataset.termo === g.termo;
    aberta?.remove();
    pai.querySelectorAll(".gl-termo").forEach((b) => b.setAttribute("aria-expanded", "false"));
    if (mesma) return;
    if (matchMedia("(max-width: 700px)").matches) return gavetaDoTermo(botao, g);
    botao.setAttribute("aria-expanded", "true");
    pai.append(el("span", { class: "gl-def", "data-termo": g.termo, role: "note" }, el("strong", { text: `${g.termo}: ` }), ...rico(g.definicao, false)));
  }
  // Celular: a definição sobe em uma gaveta na base da tela. Toque fora, Fechar ou Esc fecham.
  const gavetaDoTermo = (botao, g) => gaveta(botao, `Definição: ${g.termo}`, el("p", { class: "gl-rot", text: "Glossário" }), el("h3", { text: g.termo }), el("p", {}, ...rico(g.definicao, false)));
  function gaveta(botao, nome, ...nos) {
    const dlg = el(
      "dialog",
      { class: "gl-gaveta", "aria-label": nome },
      el("div", { class: "gl-gaveta-corpo" }, ...nos, el("button", { type: "button", class: "gl-bt", text: "Fechar", onclick: () => dlg.close() }))
    );
    dlg.addEventListener("click", (e) => e.target === dlg && dlg.close());
    dlg.addEventListener("cancel", (e) => e.stopPropagation());
    dlg.addEventListener("close", (e) => {
      e.stopPropagation();
      sairDaCamada();
      dlg.remove();
      botao.focus({ preventScroll: true });
    });
    raiz.append(dlg);
    dlg.showModal();
    const sairDaCamada = abrirCamada(() => dlg.close());
  }
  function comTermos(t) {
    const m = rxTermo?.exec(t);
    if (!m) return [t];
    const g = glossario.get(semAcento(m[1]));
    const antes = t.slice(0, m.index);
    const resto = t.slice(m.index + m[1].length);
    if (!g || vistos.has(g.termo)) return [antes + m[1], ...comTermos(resto)];
    vistos.add(g.termo);
    const b = el("button", { type: "button", class: "gl-termo", "aria-expanded": "false", text: m[1], onclick: () => (tocar("toque"), mostrarDefinicao(b, g)) });
    return [antes, b, ...comTermos(resto)];
  }
  function rico(t, marcar = true) {
    const nos = marcar ? comTermos : (x) => [x];
    return String(t)
      .split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/)
      .filter(Boolean)
      .flatMap((x) => (/^\*\*[^*]+\*\*$/.test(x) ? [el("strong", {}, ...nos(x.slice(2, -2)))] : /^\*[^*]+\*$/.test(x) ? [el("em", {}, ...nos(x.slice(1, -1)))] : nos(x)));
  }
  const p = (t, classe) => el("p", { class: classe }, ...rico(t));
  const rot = (t) => el("p", { class: "gl-rot", text: t });
  const itens = (l, classe) => el("ul", { class: classe }, ...l.map((t) => el("li", {}, ...rico(t))));

  /* ---------- campo que vai para o Caderno, dentro do Cofre ---------- */
  // Rascunho = digitado e ainda não salvo. Fica só no aparelho (js/memoria-leitura.js); nada vai ao Caderno sem o toque em Salvar.
  function campoCofre(caixa, lente, rotulo, { minimo = 1, levar = "", porque } = {}) {
    const idc = `gl-${caixa}`;
    let salvo = caixas[caixa] || "";
    const area = el("textarea", { id: idc, class: "gl-area", rows: "4", maxlength: "20000", "aria-label": rotulo });
    const rascunho = ensaio ? null : rascunhoDe(slug, caixa);
    area.value = rascunho ?? salvo;
    const st = el("p", { class: "gl-st", role: "status" });
    const guardado = () => [
      "Salvo aqui e no Caderno de Fricção · ",
      el("button", { type: "button", class: "gl-link", text: "Abrir Caderno ↗", onclick: async () => ((await prepararSaida()), (location.href = "meu-perfil.html?ver=caderno")) }),
      passos.concluido_em || temPratica() ? "" : el("span", { class: "gl-falta", text: `Com ${MINIMO_REGISTRO} letras, conta para concluir o guia.` }),
    ];
    const mudou = () => area.value.trim() !== salvo.trim();
    const pintarSt = () => st.replaceChildren(...(mudou() ? ["Ainda não salvo."] : salvo ? guardado() : []));
    const recuperado = el(
      "p",
      { class: "gl-rascunho", role: "status" },
      "Rascunho recuperado neste aparelho. Toque em Salvar para guardar no Cofre. ",
      el("button", {
        type: "button",
        class: "gl-link",
        text: "Descartar",
        onclick: () => {
          descartarRascunho(slug, caixa);
          area.value = salvo;
          recuperado.remove();
          pintarSt();
          area.focus();
        },
      })
    );
    const temRascunho = rascunho !== null && mudou();
    if (rascunho !== null && !temRascunho) descartarRascunho(slug, caixa);
    pintarSt();
    const bt = el("button", { type: "button", class: "gl-bt gl-bt-forte", text: "Salvar no livro e no Cofre" });
    bt.addEventListener("click", async () => {
      const texto = area.value;
      if (ensaio) return void (st.textContent = "Prévia: nada é guardado.");
      if (texto.trim() && texto.trim().length < minimo) return void (st.textContent = `Escreva pelo menos ${minimo} letras para salvar.`);
      if (!mudou()) return;
      bt.disabled = true;
      st.textContent = "Salvando…";
      const ok = await o.salvarCaixa(caixa, lente.slice(0, 160), texto);
      bt.disabled = false;
      if (!ok) {
        st.textContent = "Não deu para salvar agora. Seu texto continua aqui; tente de novo em instantes.";
        return void (vivo && tocar("erro"));
      }
      salvo = caixas[caixa] = texto;
      if (!mudou()) {
        descartarRascunho(slug, caixa);
        recuperado.remove();
      }
      conferirConclusao();
      if (texto.trim() || mudou()) pintarSt();
      else st.textContent = "Apagado daqui e do seu Caderno.";
      if (vivo && texto.trim()) avisarDestino({ destino: "cofre", de: bt, texto: "Salvo aqui no guia e no seu Cofre (Caderno de Fricção). Só você vê — reencontre sempre que reabrir este livro ou na aba Cofre." });
    });
    area.addEventListener("input", () => {
      pintarSt();
      if (!ensaio) guardarRascunho(slug, caixa, mudou() ? area.value : "");
    });
    // Ponte voluntária: leva uma cópia para o formulário do Cofre. Nada entra lá sem a pessoa autorizar e confirmar.
    const ponte = levar
      ? el("button", {
          type: "button",
          class: "gl-link gl-levar",
          text: "Levar para Convicção em Exame",
          onclick: async () => {
            const texto = area.value.trim();
            if (!texto) return void ((st.textContent = "Escreva a sua reflexão primeiro."), area.focus());
            if (ensaio) return void (st.textContent = "Prévia: nada é guardado.");
            await prepararSaida();
            try {
              sessionStorage.setItem(CHAVE_LEVAR, JSON.stringify({ uid, texto: texto.slice(0, 600), livro: guia.titulo, lente: levar, guia: slug, caixa }));
            } catch (_) {
              return void (st.textContent = "Não deu para levar agora. O seu texto continua aqui.");
            }
            location.href = "meu-perfil.html#cofre";
          },
        })
      : null;
    return el("div", { class: "gl-campo" }, el("p", { class: "gl-porque", text: porque }), el("p", { class: "gl-destino", text: PRIVADO }), temRascunho ? recuperado : null, area, el("div", { class: "gl-campo-pe" }, bt, st), ponte ? el("div", { class: "gl-ponte" }, ponte, el("p", { class: "gl-destino", text: "Só este botão envia algo para a Convicção em Exame." })) : null);
  }
  // Antes de sair da página: o ponto da leitura, os rascunhos e as marcas de leitura ficam guardados.
  async function prepararSaida() {
    guardarPonto();
    gravarMemoria();
    if (gravando) await gravarJa();
  }

  /* ---------- Espelho: 1 toque por lente ---------- */
  function chipsDaLente(lente) {
    const grupo = el("div", { class: "gl-chips", role: "group", "aria-label": `Como esta lente te pegou: ${lente.titulo}` });
    const pintar = () => {
      for (const b of grupo.children) b.setAttribute("aria-pressed", String(passos.chips?.[lente.id] === b.dataset.chip));
    };
    grupo.append(
      ...CHIPS.map(([v, t]) =>
        el("button", {
          type: "button",
          class: "gl-chip",
          "data-chip": v,
          text: t,
          onclick: () => {
            const { [lente.id]: antes, ...outras } = passos.chips || {};
            passos.chips = antes === v ? outras : { ...outras, [lente.id]: v };
            tocar(antes === v ? "desmarcar" : "check");
            gravar();
            pintar();
          },
        })
      )
    );
    pintar();
    return grupo;
  }

  /* ---------- Fricção: micro-auditoria de um trecho nos 5 critérios (opcional no JSON) ---------- */
  // Mesma escala da microcalibração do debate. A mais recente vai para a Régua e para o Contraponto da Lente.
  function casoAuditoria(caso, n) {
    const miolo = el("div", { "aria-live": "polite" });
    const ob = guia.obras.find((x) => x.id === caso.obraId);
    const fonte = [ob?.autor, ob?.titulo, caso.pagina].filter(Boolean).join(", ");
    const feita = () => passos.auditorias?.[caso.id];
    const perguntar = () => {
      const notas = { ...feita()?.notas };
      let confianca = feita()?.confianca ?? 50;
      const erro = el("p", { class: "gl-st", role: "alert" });
      const bt = el("button", { type: "button", class: "gl-bt gl-bt-forte", text: "Ver a devolutiva", onclick: enviar });
      const conferir = () => (bt.disabled = !CCMET.every((c) => notas[c.k]));
      const linhas = CCMET.map((c) => {
        const grupo = el("div", { class: "gl-notas", role: "group", "aria-label": `${c.t}, de 1 a 5` });
        const pintar = () => [...grupo.children].forEach((b, i) => b.setAttribute("aria-pressed", String(notas[c.k] === i + 1)));
        grupo.append(...ESCALA_CCMET.map((v) => el("button", { type: "button", class: "gl-chip", text: String(v), onclick: () => (tocar("toque"), (notas[c.k] = v), pintar(), conferir()) })));
        pintar();
        return el("div", { class: "gl-nota-linha" }, el("p", {}, el("strong", { text: c.t }), el("span", { text: c.avalia })), grupo);
      });
      async function enviar() {
        const em = new Date().toISOString();
        const auditoria = { caso: caso.id, titulo: guia.titulo, referencia: caso.referencia, em };
        const linha = { user_id: uid, conteudo_slug: slug, semana: semanaIso(), confianca_pct: confianca, ...notas, respostas_json: { ...calibrada?.respostas_json, tipo: "guia", versao: 1, auditoria } };
        bt.disabled = true;
        erro.textContent = "";
        if (!ensaio) {
          const { error } = await client.from("calibracoes").upsert(linha, { onConflict: "user_id,conteudo_slug" });
          if (error) {
            bt.disabled = false;
            erro.textContent = `Não deu para salvar agora. ${traduzirErro(error)}`;
            return tocar("erro");
          }
        }
        calibrada = { ...calibrada, ...linha };
        passos.auditorias = { ...passos.auditorias, [caso.id]: { notas, confianca, em } };
        gravar();
        tocar("completo");
        responder();
      }
      conferir();
      miolo.replaceChildren(p("Quanto este trecho sustenta em cada critério, de 1 (pouco) a 5 (muito)?", "gl-forte"), ...linhas, termometro(confianca, (v) => (confianca = v)), bt, erro);
    };
    const responder = () => {
      const { notas, confianca } = feita();
      miolo.replaceChildren(
        el(
          "div",
          { class: "gl-comparar" },
          ...CCMET.map((c) =>
            el(
              "div",
              {},
              el("p", {}, el("strong", { text: c.t }), el("span", { text: `Você: ${notas[c.k]} · Referência: ${caso.referencia[c.k]}` })),
              el("span", { class: "gl-regua", "aria-hidden": "true" }, el("i", { style: `width:${notas[c.k] * 20}%` }), el("b", { style: `left:${caso.referencia[c.k] * 20}%` }))
            )
          )
        ),
        p(caso.devolutiva),
        el("p", { class: "gl-destino", text: `Confiança marcada: ${confianca}%. Diferença não é erro: é um ponto para reler. Sua auditoria mais recente aparece na Régua e orienta o Contraponto da sua Lente.` }),
        el("button", { type: "button", class: "gl-link", text: "Responder de novo", onclick: () => (tocar("voltar"), perguntar()) })
      );
    };
    if (feita()?.notas) responder();
    else perguntar();
    return el("section", { class: "gl-card gl-auditoria" }, rot(`Micro-auditoria ${n}`), el("blockquote", { class: "gl-cit" }, ...rico(caso.trecho), fonte ? el("cite", { text: fonte }) : null), miolo);
  }

  /* ---------- abas ---------- */
  const obraDe = new Map(guia.obras.map((x) => [x.id, x]));
  const eixoDe = new Map(abas.eixos.itens.map((x, i) => [x.id, { ...x, n: i + 1 }]));
  const [eMin, eMax] = guia.tempo.essencial;
  const [cMin, cMax] = guia.tempo.completo;

  const DESENHO = {
    resumo(a) {
      const regras = el("section", { class: "gl-regras" }, rot("Três regras de honestidade"), el("ol", {}, ...a.regrasHonestidade.map((t) => el("li", {}, ...rico(t)))));
      const como = el(
        "details",
        { class: "gl-det gl-det-leve" },
        el("summary", { text: "Como usar e fontes" }),
        el("div", {}, ...a.comoUsar.map((t) => p(t)), ...guia.obras.map(linhaObra), el("button", { type: "button", class: "gl-link", text: "Ver todas as fontes", onclick: () => ir("fontes") }))
      );
      const modo = (completo, titulo, tempo) =>
        el("button", { type: "button", class: "gl-modo-bt", "aria-pressed": String(!completo), onclick: () => aprofundar(completo) }, el("strong", { text: titulo }), el("span", { text: tempo }));
      return [
        el("p", { class: "gl-selo", text: "Guia de Leitura e Fricção" }),
        el("h1", { class: "gl-h1", text: guia.titulo }),
        guia.subtitulo ? el("p", { class: "gl-sub", text: guia.subtitulo }) : null,
        el("div", { class: "gl-modo", role: "group", "aria-label": "Profundidade da leitura" }, modo(false, "Essencial", `${eMin}–${eMax} min`), modo(true, "Completo", `${cMin}–${cMax} min`)),
        regras,
        como,
        titulo("resumo"),
        ...a.paragrafos.map((t, i) => p(t, i ? "" : "gl-lede")),
        a.tese ? el("aside", { class: "gl-tese" }, rot("Tese central"), p(a.tese)) : null,
      ];
    },
    eixos: (a) => [
      titulo("eixos"),
      ...a.itens.map((x, i) =>
        el(
          "article",
          { class: "gl-card gl-eixo", id: `gl-eixo-${x.id}` },
          el("p", { class: "gl-eixo-n", text: `Eixo ${i + 1}` }),
          el("h3", { text: x.titulo }),
          rot("Tese"),
          p(x.tese, "gl-forte"),
          rot("Mecanismos de prova"),
          itens(x.mecanismosDeProva, "gl-lista"),
          ...(x.citacoes || []).map((c) => {
            const ob = obraDe.get(c.obraId);
            return el("blockquote", { class: "gl-cit" }, `“${c.trecho}”`, el("cite", { text: [ob.autor, ob.titulo, c.pagina].filter(Boolean).join(", ") }));
          }),
          el("div", { class: "gl-hoje" }, rot("Aplicação prática (leitura atual)"), p(x.aplicacaoPratica)),
          x.paraAprofundar?.length ? el("details", { class: "gl-det", "data-aprofundar": "" }, el("summary", { text: "Para aprofundar" }), el("div", {}, ...x.paraAprofundar.map((t) => p(t)))) : null
        )
      ),
    ],
    friccao(a) {
      const comLimite = a.criterios.some((c) => c.limite);
      const td = (rotulo, t) => el("td", { "data-rot": rotulo }, el("div", {}, ...rico(t || "—")));
      return [
        titulo("friccao"),
        a.introducao ? p(a.introducao) : null,
        el(
          "table",
          { class: "gl-tab" },
          el("thead", {}, el("tr", {}, ...["Critério", "Pergunta", "Avaliação", ...(comLimite ? ["Limite"] : [])].map((t) => el("th", { scope: "col", text: t })))),
          el(
            "tbody",
            {},
            ...a.criterios.map((c) => el("tr", {}, el("th", { scope: "row", text: rotuloCriterio(c.criterio) }), td("Pergunta", c.pergunta), td("Avaliação", c.avaliacao), comLimite ? td("Limite", c.limite) : null))
          )
        ),
        ...(a.casosAuditoria || []).map((x, i) => casoAuditoria(x, i + 1)),
        ...(a.pausas || []).map((x, i) => el("section", { class: "gl-pausa" }, rot("Pausa antes de avançar"), p(x.pergunta, "gl-forte"), campoCofre(`pausa-${x.id}`, `Fricção · Pausa ${i + 1}`, `Resposta da pausa ${i + 1}`, { porque: PORQUE.pausa }))),
      ];
    },
    disputas: (a) => [
      titulo("disputas"),
      ...a.itens.map((d) =>
        el(
          "article",
          { class: "gl-card" },
          el("h3", {}, ...rico(d.questao)),
          el(
            "div",
            { class: "gl-posicoes" },
            ...d.posicoes.map((x) =>
              el("div", { class: "gl-pos" }, el("p", { class: "gl-quem", text: x.quem }), p(x.argumento), x.fonteId ? el("button", { type: "button", class: "gl-link", text: "Ver a fonte", onclick: () => ir("fontes", `gl-ref-${x.fonteId}`) }) : null)
            )
          ),
          d.emAberto ? el("div", { class: "gl-aberto" }, rot("O que permanece em aberto"), p(d.emAberto)) : null
        )
      ),
    ],
    gancho(a) {
      const caixaRel = el("section", { hidden: true });
      if (a.desafiosRelacionados.length) relacionados(caixaRel, a.desafiosRelacionados);
      return [
        titulo("gancho"),
        ...a.paragrafos.map((t) => p(t)),
        a.storyCards.length
          ? el(
              "section",
              {},
              rot("Leve para os Stories"),
              el(
                "div",
                { class: "gl-stories" },
                ...a.storyCards.map((t) =>
                  el(
                    "div",
                    { class: "gl-story" },
                    el("p", { text: t }),
                    el("button", {
                      type: "button",
                      class: "gl-bt",
                      text: "Gerar Card para Stories",
                      onclick: () =>
                        abrirCardDesafio(t, (acao) => !ensaio && registrarEvento("stories_gerado", null, { modo: "guia", acao, guia: slug }), {
                          nota: "Só a frase do guia: sem o seu nome e sem as suas respostas.",
                          arquivo: "fRuto-guia.png",
                        }),
                    })
                  )
                )
              )
            )
          : null,
        caixaRel,
      ];
    },
    espelho: (a) => [
      titulo("espelho"),
      ...a.lentes.map((x) => el("section", { class: "gl-card" }, el("h3", { text: x.titulo }), p(x.texto), p(x.pergunta, "gl-forte"), chipsDaLente(x), campoCofre(`espelho-${x.id}`, `Espelho · ${x.titulo}`, `Reflexão: ${x.titulo}`, { levar: x.titulo, porque: PORQUE.espelho }))),
    ],
    exercicio: (a) => [
      titulo("exercicio"),
      el("p", { class: "gl-convite", text: "Escolha pelo menos 1 proposta abaixo para registrar no livro e no seu Cofre." }),
      ...a.itens.map((x) =>
        el(
          "section",
          { class: "gl-card" },
          el("h3", { text: x.titulo }),
          p(x.enunciado),
          x.dica ? el("details", { class: "gl-det gl-det-leve" }, el("summary", { text: "Dica" }), el("div", {}, p(x.dica))) : null,
          campoCofre(`exercicio-${x.id}`, `Exercício · ${x.titulo}`, `Resposta: ${x.titulo}`, { minimo: x.minimoLetras || 1, porque: PORQUE.exercicio })
        )
      ),
      quadroConclusao(),
    ],
    fontes(a) {
      vistos = new Set(glossario.size ? [...glossario.values()].map((g) => g.termo) : []); // aqui o glossário já está à vista
      return [
        titulo("fontes"),
        el("section", { class: "gl-card" }, el("p", { class: "gl-selo", text: a.notaMetodologica.versao }), el("h3", { text: "Nota metodológica" }), ...a.notaMetodologica.texto.map((t) => p(t))),
        el("h3", { text: "Obras" }),
        el("div", { class: "gl-obras" }, ...guia.obras.map(cartaoObra)),
        el("h3", { text: "Referências" }),
        el("ol", { class: "gl-refs" }, ...a.referencias.map((r) => el("li", { id: `gl-ref-${r.id}` }, ...rico(r.texto), r.url ? el("a", { href: r.url, target: "_blank", rel: "noopener noreferrer", text: " Abrir fonte" }) : null))),
        ...(a.glossario.length ? blocoGlossario(a.glossario) : []),
        ...(a.indice.length ? blocoIndice(a.indice) : []),
      ];
    },
  };

  function linhaObra(x) {
    return el("p", { class: "gl-obra-linha" }, el("strong", { text: x.titulo }), ` · ${[x.autor, x.ano].filter(Boolean).join(", ")}`);
  }
  function cartaoObra(x) {
    return el(
      "article",
      { class: "gl-obra" },
      x.capaUrl ? el("img", { src: x.capaUrl, alt: "", loading: "lazy", referrerpolicy: "no-referrer", onerror: (e) => e.target.remove() }) : null,
      el("div", {}, el("p", { class: "gl-rot", text: x.papel === "principal" ? "Obra principal" : "Obra comparada" }), el("h4", { text: x.titulo }), el("p", { text: [x.autor, x.ano, x.edicao].filter(Boolean).join(" · ") }), x.nota ? p(x.nota) : null)
    );
  }
  function titulo(k) {
    const i = ABAS.findIndex(([a]) => a === k);
    return el("header", { class: "gl-cab" }, el("p", { class: "gl-kick" }, el("span", { class: "gl-no", text: String(i + 1) }), `≈ ${abas[k].minutos} min`), el("h2", { tabindex: "-1", text: ABAS[i][1] }), el("p", { class: "gl-sub-aba", text: SUBTITULOS[k] }));
  }
  function blocoGlossario(lista) {
    const dl = el("dl", { class: "gl-glos" });
    const nada = el("p", { class: "gl-nota", hidden: true, text: "Nenhum termo com essa busca." });
    const linhas = [...lista].sort((x, y) => x.termo.localeCompare(y.termo, "pt-BR")).map((g) => ({ alvo: semAcento(`${g.termo} ${g.definicao}`), no: el("div", {}, el("dt", { text: g.termo }), el("dd", {}, ...rico(g.definicao))) }));
    dl.append(...linhas.map((l) => l.no));
    const busca = el("input", { type: "search", class: "gl-busca", placeholder: "Buscar no glossário", "aria-label": "Buscar no glossário", autocomplete: "off" });
    busca.addEventListener("input", () => {
      const q = semAcento(busca.value.trim());
      let n = 0;
      for (const l of linhas) {
        l.no.hidden = !l.alvo.includes(q);
        if (!l.no.hidden) n++;
      }
      nada.hidden = n > 0;
    });
    return [el("h3", { text: "Glossário" }), busca, dl, nada];
  }
  function blocoIndice(lista) {
    const ul = el("ul", { class: "gl-indice" });
    const usados = [...eixoDe.values()].filter((e) => lista.some((x) => x.eixoIds.includes(e.id)));
    const pintar = (eixo) => {
      filtros.forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.eixo || null) === eixo)));
      ul.replaceChildren(
        ...lista
          .filter((x) => !eixo || x.eixoIds.includes(eixo))
          .map((x) => {
            const alvo = x.aba === "eixos" && x.eixoIds.length ? `gl-eixo-${eixo || x.eixoIds[0]}` : null;
            const onde = [ABAS.find(([k]) => k === x.aba)[1], ...x.eixoIds.map((e) => `Eixo ${eixoDe.get(e).n}`)].join(" · ");
            return el("li", {}, el("button", { type: "button", onclick: () => ir(x.aba, alvo) }, el("span", { text: x.assunto }), el("small", { text: onde })));
          })
      );
    };
    const filtro = (eixo, t) => el("button", { type: "button", class: "gl-filtro", "data-eixo": eixo, text: t, onclick: () => (tocar("toque"), pintar(eixo)) });
    const filtros = [filtro(null, "Todos"), ...usados.map((e) => filtro(e.id, `Eixo ${e.n}`))];
    pintar(null);
    return [el("h3", { text: "Índice de consulta rápida" }), usados.length > 1 ? el("div", { class: "gl-filtros", role: "group", "aria-label": "Filtrar por eixo" }, ...filtros) : null, ul];
  }
  async function relacionados(caixa, slugs) {
    const { data, error } = await client.from("desafios_acervo").select("slug,titulo_curto,categoria").eq("status", "aprovado");
    const achados = error ? [] : slugs.map((s) => (data || []).find((d) => d.slug === s)).filter(Boolean);
    if (!achados.length) return;
    caixa.append(
      rot("Desafios relacionados"),
      el(
        "div",
        { class: "gl-rels" },
        ...achados.map((d) => el("button", { type: "button", class: "gl-rel", onclick: () => (tocar("abrir"), abrirRelacionado(d.slug, ensaio, slug, aoPraticar)) }, el("small", { text: CATEGORIAS[d.categoria] || "Desafio" }), el("span", { text: d.titulo_curto })))
      )
    );
    caixa.hidden = false;
  }

  /* ---------- montagem ---------- */
  const secoes = new Map();
  const pilulas = new Map();
  const barra = el("i");
  const progresso = el("div", { class: "gl-prog", role: "progressbar", "aria-label": "Progresso da leitura", "aria-valuemin": "0", "aria-valuemax": String(ABAS.length) }, barra);
  const pularPara = (n) => (tocar(n > 0 ? "avancar" : "voltar"), ir(ABAS[ABAS.findIndex(([k]) => k === ativa) + n][0]));
  ABAS.forEach(([k, nome], i) => {
    vistos = new Set();
    const fim = el("span", { class: "gl-fim", "data-fim": k, "aria-hidden": "true" });
    const ant = ABAS[i - 1];
    const prox = ABAS[i + 1];
    secoes.set(
      k,
      el(
        "section",
        { class: "gl-sec", "data-sec": k, "aria-label": nome },
        ...DESENHO[k](abas[k]).filter(Boolean),
        fim,
        el(
          "div",
          { class: "gl-pe" },
          ant ? el("button", { type: "button", class: "gl-bt", text: `← ${ant[1]}`, onclick: () => pularPara(-1) }) : el("span"),
          prox ? el("button", { type: "button", class: "gl-bt gl-bt-forte", text: `Próxima: ${prox[1]} →`, onclick: () => pularPara(1) }) : null
        )
      )
    );
    pilulas.set(k, el("button", { type: "button", class: "gl-pil", onclick: () => (tocar("toque"), ir(k, null, true)) }, el("span", { class: "gl-pil-n", text: String(i + 1) }), el("span", { text: nome }), el("small", { text: `≈ ${abas[k].minutos} min` })));
  });
  const trilho = el("div", { class: "gl-trilho" }, ...pilulas.values());
  const btComo = el("button", {
    type: "button",
    class: "gl-como",
    "aria-label": "Como funciona?",
    title: "Como funciona?",
    text: "?",
    onclick: () => (tocar("abrir"), gaveta(btComo, "Como funciona?", el("h3", { text: "Como funciona?" }), ...COMO.map(([t, d]) => el("p", {}, el("strong", { text: `${t}: ` }), d)))),
  });
  const raiz = el(
    "div",
    { class: "gl" },
    el("nav", { class: "gl-nav", "aria-label": "Partes do guia" }, el("div", { class: "gl-topo" }, trilho, btComo), progresso),
    el("div", { class: "gl-miolo" }, ensaio ? el("p", { class: "gl-ensaio", text: "Prévia: nada do que você fizer aqui é guardado." }) : null, ...secoes.values())
  );
  corpo.replaceChildren(raiz);

  function aprofundar(completo) {
    tocar("toque");
    raiz.querySelectorAll(".gl-modo-bt").forEach((b, i) => b.setAttribute("aria-pressed", String((i === 1) === completo)));
    raiz.querySelectorAll("details[data-aprofundar]").forEach((d) => (d.open = completo));
  }
  function pintarProgresso() {
    const n = lidasDe(passos);
    o.aoProgresso?.(passos);
    barra.style.width = `${(n / ABAS.length) * 100}%`;
    progresso.setAttribute("aria-valuenow", String(n));
    progresso.setAttribute("aria-valuetext", `${n} de ${ABAS.length} partes lidas`);
    for (const [k, b] of pilulas) {
      b.classList.toggle("lida", Boolean(passos.abas[k]));
      if (k === ativa) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    }
  }
  function marcarAtiva(k) {
    if (k !== ativa) {
      ativa = k;
      passos.ultima = k;
      gravar();
      anotarPonto();
    }
    pintarProgresso();
    const b = pilulas.get(k);
    trilho.scrollTo({ left: b.offsetLeft - (trilho.clientWidth - b.offsetWidth) / 2, behavior: calmo() ? "auto" : "smooth" });
  }
  const mostrarSecoes = () => secoes.forEach((s, k) => (s.hidden = !papel && k !== ativa));

  const topoDe = (no) => no.getBoundingClientRect().top - corpo.getBoundingClientRect().top + corpo.scrollTop - raiz.firstElementChild.offsetHeight - 12;
  let rolandoAte = 0; // enquanto a rolagem do toque acontece, o destino manda na pílula
  // `retomar`: pela pílula, a aba reabre onde estava; tocar na pílula da aba atual volta ao começo dela.
  function ir(k, alvoId = null, retomar = false) {
    guardarPonto();
    const antes = retomar && !papel && k !== ativa ? posicaoDe(slug).topos?.[k] || 0 : 0;
    marcarAtiva(k);
    mostrarSecoes();
    const alvo = (alvoId && raiz.querySelector(`#${CSS.escape(alvoId)}`)) || secoes.get(k);
    rolandoAte = Date.now() + 900;
    corpo.scrollTo({ top: !papel && !alvoId ? antes : topoDe(alvo), behavior: papel && !calmo() ? "smooth" : "auto" });
    if (!alvoId) secoes.get(k).querySelector("h2")?.focus({ preventScroll: true });
    else if (!calmo()) alvo.animate?.([{ outline: "2px solid #FBA94C", outlineOffset: "6px" }, { outline: "2px solid transparent", outlineOffset: "6px" }], 1600);
  }
  /* ---------- ponto da leitura neste aparelho: aba, rolagem de cada aba e do Modo Papel ---------- */
  const lembra = !ensaio;
  let espera = 0;
  let audioTocando = false;
  function guardarPonto() {
    clearTimeout(espera);
    espera = 0;
    if (!lembra || !vivo || !corpo.isConnected || !corpo.clientHeight) return;
    const y = Math.round(corpo.scrollTop);
    guardarPosicao(slug, { aba: ativa, ...(papel ? { papel: y } : { topos: { ...posicaoDe(slug).topos, [ativa]: y } }) });
  }
  // Abriu o guia ou mudou de aba: atualiza o convite da Biblioteca (menos enquanto só escuta).
  function anotarPonto() {
    if (!lembra || passos.concluido_em || audioTocando) return;
    guardarConvite({ slug, titulo: guia.titulo, modo: "ler", onde: ABAS.find(([k]) => k === ativa)[1] });
  }
  function devolverPonto() {
    const { topos, papel: noPapel } = posicaoDe(slug);
    const y = papel ? (noPapel ?? (ativa === "resumo" ? 0 : topoDe(secoes.get(ativa)))) : topos?.[ativa] || 0;
    corpo.scrollTo({ top: y });
    const campo = o.alvo && raiz.querySelector(`#gl-${CSS.escape(o.alvo)}`);
    if (!campo) return;
    const r = campo.getBoundingClientRect();
    const c = corpo.getBoundingClientRect();
    if (r.top < c.top + 90 || r.bottom > c.bottom - 40) corpo.scrollTo({ top: Math.max(0, topoDe(campo) - 90) });
  }
  let quadro = 0;
  const aoRolar = () => {
    if (!espera) espera = setTimeout(guardarPonto, 200);
    if (!papel || quadro) return;
    quadro = requestAnimationFrame(() => {
      quadro = 0;
      if (Date.now() < rolandoAte || !vivo) return;
      const linha = corpo.getBoundingClientRect().top + corpo.clientHeight * 0.35;
      let k = ABAS[0][0];
      for (const [nome, s] of secoes) if (s.getBoundingClientRect().top <= linha) k = nome;
      if (corpo.scrollTop + corpo.clientHeight >= corpo.scrollHeight - 4) k = ABAS[ABAS.length - 1][0];
      if (k !== ativa) marcarAtiva(k);
    });
  };
  corpo.addEventListener("scroll", aoRolar, { passive: true });

  // Parte lida = o fim dela ficou na tela por um instante (passar correndo não conta).
  const esperas = new Map();
  const olho = new IntersectionObserver(
    (entradas) => {
      for (const e of entradas) {
        const k = e.target.dataset.fim;
        clearTimeout(esperas.get(k));
        if (!e.isIntersecting || passos.abas[k]) continue;
        esperas.set(
          k,
          setTimeout(() => {
            passos.abas[k] = true;
            pintarProgresso();
            gravar();
          }, 1200)
        );
      }
    },
    { root: corpo }
  );
  raiz.querySelectorAll("[data-fim]").forEach((n) => olho.observe(n));

  /* ---------- audiobook e microcalibração ---------- */
  const principal = guia.obras.find((x) => x.papel === "principal");
  const audio = montarAudio(sync, { slug, obra: principal.titulo, faixas: guia.audiobook.faixas, enderecoDe: o.enderecoDe, guardar: !ensaio, aoPraticar: ensaio ? null : () => registrarEvento("leitura_engajada", slug), aoAndar: ensaio ? null : aoOuvir });
  function aoOuvir(ponto, tocando) {
    audioTocando = tocando;
    if (!passos.concluido_em) guardarConvite({ slug, titulo: guia.titulo, modo: "ouvir", onde: ponto });
  }
  const microCtl = montarMicroGuia();

  function montarMicroGuia() {
    const { inicial, final } = guia.microcalibracao;
    const estado = el("small", { class: "micro-estado" });
    const barraMicro = el("button", { type: "button", class: "micro-barra", "aria-expanded": "false", "aria-controls": "micro-painel" }, el("span", { class: "micro-titulo", text: "Microcalibração · ~60s" }), estado);
    const painel = el("section", { class: "micro-painel", id: "micro-painel", hidden: true, "aria-label": "Microcalibração do guia" });
    const miolo = el("div");
    painel.append(el("p", { class: "gl-sub-micro", text: SUB_MICRO }), miolo);
    const quadroMicro = quadroConclusao();
    const opcaoDe = (q, v) => q.opcoes.find((x) => x.id === v)?.texto || "—";
    const pintar = () => (estado.textContent = temFinal() ? "Feita · ver resumo" : passos.micro_inicial ? "Falta a pergunta final" : "Responda antes de ler");
    const abrirFechar = (abrir) => {
      painel.hidden = !abrir;
      barraMicro.setAttribute("aria-expanded", String(abrir));
      micro.classList.toggle("aberta", abrir);
    };
    const pergunta = (kicker, q, marcada, confiancaAntes, rotuloBt, aoResponder) => {
      let escolha = marcada;
      let confianca = confiancaAntes ?? 50;
      const erro = el("p", { class: "micro-erro", role: "alert" });
      const bt = el("button", { type: "button", class: "micro-bt", text: rotuloBt, disabled: !escolha });
      bt.addEventListener("click", async () => {
        bt.disabled = true;
        erro.textContent = "";
        const aviso = await aoResponder(escolha, confianca);
        if (aviso) {
          bt.disabled = false;
          erro.textContent = aviso;
          tocar("erro");
        }
      });
      const grupo = el("div", { class: "micro-pilulas gl-opcoes", role: "radiogroup", "aria-label": q.pergunta });
      for (const x of q.opcoes) {
        const input = el("input", { type: "radio", name: "gl-micro", value: x.id, class: "vh" });
        input.checked = x.id === escolha;
        input.addEventListener("change", () => (tocar("toque"), (escolha = x.id), (bt.disabled = false)));
        grupo.append(el("label", { class: "micro-pilula" }, input, el("span", { text: x.texto })));
      }
      miolo.replaceChildren(el("p", { class: "micro-kicker", text: kicker }), el("p", { class: "gl-micro-p", text: q.pergunta }), grupo, termometro(confianca, (v) => (confianca = v)), erro, el("div", { class: "micro-acoes" }, bt));
      painel.scrollTop = 0;
    };
    const passoInicial = () =>
      pergunta("Antes de ler", inicial, passos.micro_inicial, passos.confianca_inicial, "Guardar resposta", async (v, confianca) => {
        passos.micro_inicial = v;
        passos.confianca_inicial = confianca;
        gravar();
        pintar();
        tocar("avancar");
        espera();
      });
    const passoFinal = () =>
      pergunta("Depois de ler", final, calibrada?.respostas_json?.final, calibrada?.respostas_json?.confianca_final, "Ver a devolutiva", async (v, confianca) => {
        const antes = calibrada?.respostas_json || {};
        const linha = { user_id: uid, conteudo_slug: slug, semana: semanaIso(), respostas_json: { ...antes, tipo: "guia", versao: 1, inicial: passos.micro_inicial || antes.inicial || null, final: v, confianca_inicial: passos.confianca_inicial ?? antes.confianca_inicial ?? null, confianca_final: confianca } };
        if (!ensaio) {
          const { error } = await client.from("calibracoes").upsert(linha, { onConflict: "user_id,conteudo_slug" });
          if (error) return `Não deu para salvar agora. ${traduzirErro(error)}`;
        }
        calibrada = { ...calibrada, ...linha };
        conferirConclusao();
        pintar();
        tocar("completo");
        resumo();
      });
    const espera = () =>
      miolo.replaceChildren(
        el("p", { class: "micro-kicker", text: "Resposta guardada" }),
        el("p", {}, "Antes de ler, você marcou: ", el("strong", { text: opcaoDe(inicial, passos.micro_inicial) }), comConfianca(passos.confianca_inicial), "."),
        el("p", { class: "micro-sub", text: "Leia o guia e volte aqui para a pergunta final." }),
        el("div", { class: "micro-acoes" }, el("button", { type: "button", class: "micro-bt", text: "Já li: ir para a pergunta final", onclick: () => (tocar("avancar"), passoFinal()) }))
      );
    // Respostas de antes do termômetro não têm confiança: a linha só some.
    const comConfianca = (v) => (Number.isFinite(v) ? `, com ${v}% de confiança` : "");
    const movimento = (a, b) => {
      if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
      const d = b - a;
      const marca = (t, v) => el("div", { class: "gl-conf-linha" }, el("span", { text: t }), el("span", { class: "gl-conf-trilho", "aria-hidden": "true" }, el("i", { style: `width:${v}%` })), el("strong", { text: `${v}%` }));
      return el("section", { class: "micro-bloco gl-conf" }, el("p", { class: "gl-termo-rot", text: "Sua confiança" }), marca("Antes", a), marca("Depois", b), el("p", { text: d ? `${d > 0 ? "Subiu" : "Desceu"} ${Math.abs(d)} pontos depois da leitura.` : "Ficou igual depois da leitura." }));
    };
    const resumo = () => {
      const r = calibrada.respostas_json || {};
      miolo.replaceChildren(
        el("h3", { class: "micro-h", text: "Sua devolutiva" }),
        el(
          "section",
          { class: "micro-bloco" },
          r.inicial ? el("p", {}, "Antes: ", el("strong", { text: opcaoDe(inicial, r.inicial) })) : null,
          el("p", {}, "Depois: ", el("strong", { text: opcaoDe(final, r.final) })),
          final.gabarito ? el("p", {}, "Leitura de referência: ", el("strong", { text: opcaoDe(final, final.gabarito) })) : null
        ),
        movimento(r.confianca_inicial, r.confianca_final) || "",
        el("section", { class: "micro-bloco" }, p(final.devolutiva)),
        quadroMicro,
        el("div", { class: "micro-rodape" }, el("button", { type: "button", class: "micro-link", text: "Revisar minha resposta final", onclick: () => (tocar("voltar"), passoFinal()) }))
      );
      painel.scrollTop = 0;
    };
    barraMicro.addEventListener("click", () => {
      const abrir = painel.hidden;
      abrirFechar(abrir);
      tocar(abrir ? "abrir" : "fechar");
      if (!abrir) return;
      o.aoAbrirMicro?.();
      if (temFinal()) resumo();
      else if (passos.micro_inicial) espera();
      else passoInicial();
    });
    pintar();
    micro.replaceChildren(barraMicro, painel);
    micro.hidden = false;
    return { fechar: () => abrirFechar(false) };
  }

  mostrarSecoes();
  marcarAtiva(ativa);
  conferirConclusao(); // quem já tinha feito as duas coisas antes desta regra
  devolverPonto();
  requestAnimationFrame(() => vivo && devolverPonto()); // de novo depois que a tela assenta
  if (o.ouvir) audio?.abrir();
  else anotarPonto();
  addEventListener("pagehide", guardarPonto);

  return {
    micro: microCtl,
    aoPraticar,
    guardarPonto,
    /** Modo Papel = fundo claro + leitura contínua; Modo Escuro = uma aba por vez. */
    modo(novo) {
      if (novo === papel) return;
      guardarPonto();
      papel = novo;
      mostrarSecoes();
      rolandoAte = Date.now() + 300;
      corpo.scrollTo({ top: papel ? topoDe(secoes.get(ativa)) : 0 });
    },
    destruir() {
      guardarPonto();
      removeEventListener("pagehide", guardarPonto);
      if (gravando) gravarJa();
      vivo = false;
      olho.disconnect();
      esperas.forEach((t) => clearTimeout(t));
      corpo.removeEventListener("scroll", aoRolar);
      audio?.destruir();
    },
  };
}
