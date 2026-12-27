// Motor de gamificação epistêmica (PR C): Sementes, Poder de Pauta, Destaques da Mesa,
// Expedições de Fricção, selos reais, Próximo Passo dinâmico e painel admin "Pulso da Comunidade".
// Banco: supabase/migrations/20261221120000_gamificacao_epistemica.sql. Telemetria: js/telemetria.js.
//
// PRINCÍPIOS (inegociáveis):
// - Nenhuma nota somada, nenhum ranking de membros por volume, nenhum streak que zera.
// - Sementes: teto de 5 por debate, +1 por microcalibração, +3 por expedição, no máximo 10 por semana.
// - Nada de texto do Cofre ou do Caderno vai para telemetria ou para o admin.
// - Sem a migration no banco, tudo aqui fica escondido e o app segue funcionando.

import { getClient, getState, traduzirErro } from "./auth.js";
import { calmo, criteriosDoConteudo, lenteDe, microDe, rotuloCriterio, treinaPonto } from "./perfil-dados.js";
import { manterAcimaDoTeclado } from "./teclado-campo.js";
import { tocar } from "./sons.js";
import { somAba, somAcao, somConquista } from "./ui-sons.js";
import { gamificacaoDisponivel, registrarEvento, creditarSemente, SEMENTES_EXPEDICAO, TETO_SEMANAL } from "./telemetria.js";

function el(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else if (k === "hidden") n.hidden = Boolean(v);
    else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) n.setAttribute(k, "");
    else n.setAttribute(k, String(v));
  }
  for (const f of filhos) if (f !== null && f !== undefined && f !== false) n.append(typeof f === "string" ? document.createTextNode(f) : f);
  return n;
}

/* ===================== CATÁLOGOS ===================== */

// criterios_alvo e habitos_alvo (itens do Bloco B): o que cada Expedição treina na Trilha Adaptativa.
export const EXPEDICOES = [
  {
    slug: "advogado-objecao",
    t: "Advogado da Objeção",
    d: "Escreva a objeção mais forte contra uma posição que você defende, do jeito que o outro lado gostaria de ouvir.",
    pede: "A objeção, na voz de quem discorda de você:",
    criterios_alvo: ["relevancia", "clareza"],
    habitos_alvo: ["i7", "i6", "i8"],
  },
  {
    slug: "guardiao-fonte",
    t: "Guardião da Fonte Primária",
    d: "Escolha uma afirmação citada num debate e vá até a fonte original. Registre o que ela diz e o que ela não diz.",
    pede: "A fonte, o que ela diz e o que ela não diz:",
    criterios_alvo: ["exatidao"],
    habitos_alvo: ["i12"],
  },
  {
    slug: "luxo-ainda-nao-sei",
    t: "Luxo do “Ainda Não Sei”",
    d: "Escolha uma pergunta em que você suspende o juízo de propósito. Registre o que falta saber e o que mudaria a sua opinião.",
    pede: "A pergunta, o que falta saber e o que mudaria a sua opinião:",
    criterios_alvo: ["suficiencia"],
    habitos_alvo: ["i9", "i10"],
  },
  {
    slug: "possibilidade-garantia",
    t: "Da Possibilidade à Garantia",
    d: "Pegue uma afirmação que você acha possível e escreva o que precisaria aparecer para ela virar garantia.",
    pede: "A afirmação e o que faria dela uma garantia:",
    criterios_alvo: ["alcance", "forca_inferencial"],
    habitos_alvo: ["i11"],
  },
];
export const expedicaoDe = (slug) => EXPEDICOES.find((x) => x.slug === slug) || null;
export const SLUG_CADERNO_EXPEDICAO = (slug) => `expedicao-${slug}`;
const TEXTO_MIN_EXPEDICAO = 40;
const MSG_EXP = new Map(); // última mensagem de cada expedição (sobrevive a um redesenho)

export const CATEGORIAS_DESTAQUE = [
  { v: "melhor_objecao", t: "Melhor Objeção", d: "A objeção que mais fez a mesa pensar." },
  { v: "guardiao_fonte", t: "Guardião da Fonte", d: "Quem foi até a fonte primária e trouxe o que ela diz." },
  { v: "coragem_revisar", t: "Coragem de Revisar", d: "Quem revisou uma posição em público, com razões." },
  { v: "constancia_mesa", t: "Constância na Mesa", d: "Presença que sustenta a conversa da turma." },
];
const categoriaDe = (v) => CATEGORIAS_DESTAQUE.find((c) => c.v === v) || { t: v, d: "" };

// Marcos do debate na ordem do Percurso (nomes curtos para o Próximo Passo).
const ORDEM_MARCOS = [
  ["bloco_1_concluido", "o Bloco 1"],
  ["bloco_2_concluido", "o Bloco 2"],
  ["espelho_protocolo_ok", "o Espelho e o protocolo"],
  ["exercicio_transferencia_ok", "o Exercício de transferência"],
];

/* ===================== DADOS DA JORNADA ===================== */

function inicioSemana() {
  // Segunda-feira 00:00 no horário de Brasília (o mesmo do banco).
  const agora = new Date();
  const br = new Date(agora.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  const dif = (br.getDay() + 6) % 7;
  const seg = new Date(br);
  seg.setHours(0, 0, 0, 0);
  seg.setDate(seg.getDate() - dif);
  return new Date(agora.getTime() - (br.getTime() - seg.getTime()));
}

/**
 * Tudo o que o Meu Perfil precisa da camada de gamificação. Falha em silêncio: sem a migration,
 * devolve { disponivel: false } e listas vazias.
 */
export async function carregarJornada() {
  const vazio = { disponivel: false, eventos: [], ledger: [], saldo: 0, semana: 0, recebidasSemana: 0, expedicoes: [], ciclos: [], destaquesMeus: [], pautasAbertas: 0 };
  const uid = getState().user?.id;
  const client = getClient();
  if (!uid || !client || !(await gamificacaoDisponivel())) return vazio;
  const [ev, lg, ex, ci, de, pa] = await Promise.all([
    client.from("eventos_jornada").select("tipo,alvo,meta,criado_em").eq("user_id", uid).order("criado_em", { ascending: false }).limit(400),
    client.from("sementes_ledger").select("delta,motivo,referencia,criado_em").eq("user_id", uid).order("criado_em", { ascending: false }).limit(500),
    client.from("expedicoes_membro").select("*").eq("user_id", uid),
    client.from("ciclos_historico").select("*").eq("user_id", uid).order("numero_ciclo", { ascending: true }),
    client.rpc("destaques_mesa_listar"),
    client.from("pautas_votacao").select("id", { count: "exact", head: true }).eq("ativa", true),
  ]);
  const ledger = lg.error ? [] : lg.data || [];
  const ini = inicioSemana().getTime();
  const daSemana = ledger.filter((l) => l.delta > 0 && new Date(l.criado_em).getTime() >= ini);
  return {
    disponivel: true,
    eventos: ev.error ? [] : ev.data || [],
    ledger,
    saldo: ledger.reduce((s, l) => s + (Number(l.delta) || 0), 0),
    semana: daSemana.reduce((s, l) => s + l.delta, 0),
    recebidasSemana: daSemana.filter((l) => l.motivo === "semente_recebida").length,
    expedicoes: ex.error ? [] : ex.data || [],
    ciclos: ci.error ? [] : ci.data || [],
    destaquesMeus: de.error ? [] : (de.data || []).filter((d) => d.e_meu),
    pautasAbertas: pa.error ? 0 : pa.count || 0,
  };
}

export const temEvento = (j, tipo, alvo = null) => (j?.eventos || []).some((e) => e.tipo === tipo && (alvo == null || e.alvo === alvo));

/** Guias publicados e ainda não concluídos que treinam o ponto de treino. `guias`: [{slug, titulo, criterios_alvo, comecado}]. */
const guiasDoPonto = (guias, ponto) => guias.filter((g) => treinaPonto({ criterios_alvo: criteriosDoConteudo(g) }, ponto)).sort((a, b) => Number(b.comecado) - Number(a.comecado));

/* ===================== PRÓXIMO PASSO DINÂMICO (Zeigarnik) =====================
   Ordem: 1) debate ou microcalibração pela metade  2) Cofre parado há 14+ dias
          3) Contraponto sem resposta ou Expedição ativa
          4) Trilha Adaptativa: Expedição do ponto de treino, depois debate novo que treina esse ponto
          e guia que treina esse ponto
          5) outro debate novo  6) votação aberta  7) outra Expedição  8) Atrito do dia.
   Devolve null quando nada se aplica (o perfil mostra o passo fixo da anamnese). */
export function proximoPassoDinamico(ctx) {
  const { prog = {}, calibrados = new Set(), debates = [], guias = [], titulo = (s) => s, temCofre = false, diasDesdeAnamnese = 0,
    cofreVistoRecente = false, contraponto = null, jornada = null, pontoTreino = null } = ctx;

  // 1) Debate começado e não fechado (ou fechado sem a microcalibração).
  const iniciados = Object.entries(prog)
    .filter(([, d]) => d?.checkpoints && Object.keys(d.checkpoints).length)
    .sort((a, b) => String(b[1].atualizado || "").localeCompare(String(a[1].atualizado || "")));
  for (const [slug, d] of iniciados) {
    const cps = d.checkpoints || {};
    const falta = ORDEM_MARCOS.find(([k]) => !cps[k]);
    if (falta) {
      return {
        kicker: "Feche o ciclo · 1 toque",
        t: `Falta pouco em “${titulo(slug)}”`,
        d: `Você parou antes de ${falta[1]}. Volte direto para lá e feche o debate.`,
        cta: "Continuar de onde parei",
        href: `conteudos.html#ler=${encodeURIComponent(slug)}`,
      };
    }
    if (microDe(slug) && !calibrados.has(slug)) {
      return {
        kicker: "Microcalibração · ~60s",
        t: `Calibre “${titulo(slug)}”`,
        d: "Falta só a microcalibração deste debate para fechar o ciclo. Leva um minuto.",
        cta: "Fazer a microcalibração",
        href: `conteudos.html#ler=${encodeURIComponent(slug)}`,
      };
    }
  }

  // 2) Cofre: 14+ dias desde a anamnese sem revisitar a convicção.
  if (temCofre && diasDesdeAnamnese >= 14 && !cofreVistoRecente) {
    const nome = contraponto?.nome || "seu Contraponto";
    return {
      kicker: "Cofre da Convicção",
      t: `Sua convicção no Cofre ainda aguenta a pergunta de ${nome}?`,
      d: "Faz pelo menos duas semanas que ela está trancada. Releia com a pergunta do seu Contraponto em mente.",
      cta: "Abrir o Cofre",
      acao: "cofre",
    };
  }

  // 3) Contraponto do ciclo sem resposta, ou Expedição ativa.
  if (contraponto && !contraponto.respondido) {
    return {
      kicker: "Contraponto do ciclo",
      t: `${contraponto.nome} ainda espera a sua resposta`,
      d: "", // o card mostra a própria pergunta e o campo de resposta
      cta: "Responder agora",
      acao: "contraponto",
    };
  }
  const ativa = (jornada?.expedicoes || []).find((x) => x.status === "ativa" && expedicaoDe(x.slug));
  if (ativa) {
    return {
      kicker: "Expedição em andamento",
      t: expedicaoDe(ativa.slug).t,
      d: `Seu desafio está aberto. Termine com um registro no Caderno e ganhe +${SEMENTES_EXPEDICAO} Sementes.`,
      cta: "Continuar a expedição",
      acao: "expedicoes",
      expedicao: ativa.slug,
    };
  }

  // 4) Expedição ainda não feita que treina o ponto de treino atual.
  const motivo = pontoTreino?.rotulo ? `Recomendado para o seu ponto de treino: ${pontoTreino.rotulo}` : "";
  const livres = jornada?.disponivel ? EXPEDICOES.filter((x) => !(jornada.expedicoes || []).some((y) => y.slug === x.slug)) : [];
  const sugerir = (x, porque) => ({ kicker: "Expedição sugerida", t: x.t, d: x.d, motivo: porque, cta: "Ver a expedição", acao: "expedicoes", expedicao: x.slug });
  const alinhada = livres.find((x) => treinaPonto(x, pontoTreino));
  if (alinhada) return sugerir(alinhada, motivo);

  // 5) Debate ainda não aberto (primeiro o que treina o ponto de treino), ou votação de pauta aberta.
  const novos = debates.filter((d) => !prog[d.slug]);
  const novoAlinhado = novos.find((d) => treinaPonto({ criterios_alvo: criteriosDoConteudo(d) }, pontoTreino));
  const guia = novoAlinhado ? null : guiasDoPonto(guias, pontoTreino)[0];
  if (guia) {
    return {
      kicker: "Guia sugerido",
      t: guia.titulo || titulo(guia.slug),
      d: "Este guia treina o ponto em que você está. Dá para fazer em partes.",
      motivo,
      cta: guia.comecado ? "Continuar o guia" : "Abrir o guia",
      href: `conteudos.html#ler=${encodeURIComponent(guia.slug)}`,
    };
  }
  const novo = novoAlinhado || novos[0];
  if (novo) {
    return {
      kicker: "Próximo debate",
      t: novo.titulo || titulo(novo.slug),
      d: "Você ainda não abriu este debate. Comece pelo Bloco 1: dá para fazer em partes.",
      motivo: novoAlinhado ? motivo : "",
      cta: "Abrir o debate",
      href: `conteudos.html#ler=${encodeURIComponent(novo.slug)}`,
    };
  }
  if (jornada?.pautasAbertas) {
    return {
      kicker: "Poder de Pauta",
      t: "A votação do próximo debate está aberta",
      d: "Use suas Sementes para escolher o próximo debate temático.",
      cta: "Votar agora",
      href: "conteudos.html#pautas",
    };
  }

  // 6) Tudo em dia: outra Expedição ou, no fim, o Atrito do dia (que nunca acaba).
  if (livres.length) return sugerir(livres[0], "");
  if (debates.length) {
    return {
      kicker: "Caderno de Fricção",
      t: "Seu critério foi testado hoje?",
      d: "Registre em poucas linhas um momento real do seu dia.",
      cta: "Registrar um atrito do dia",
      acao: "atrito",
    };
  }
  return null;
}

/* ===================== MEU PERFIL · SEMENTES & PODER DE PAUTA (aba Lente) ===================== */

function cardBase(classe, ...filhos) {
  const c = el("section", { class: `pf-card ${classe}` }, ...filhos);
  if (!calmo()) c.classList.add("pf-entra");
  return c;
}

const REGRAS_SEMENTES = [
  ["Boas-vindas à turma", 1],
  ["Bloco 1 do debate", 1],
  ["Bloco 2 do debate", 1],
  ["Espelho + Protocolo", 1],
  ["Exercício de transferência", 2],
  ["Microcalibração", 1],
  ["Expedição concluída", SEMENTES_EXPEDICAO],
];
let regrasAbertas = false; // "? Como ganhar" aberto (sobrevive a um redesenho)
/** Conteúdo do slot "sementes-pauta": saldo, semana e atalho para votar; as regras ficam em "? Como ganhar". */
export function desenharSementes(slot, j) {
  if (!slot) return;
  if (!j?.disponivel) {
    slot.hidden = true;
    slot.replaceChildren();
    return;
  }
  const avisos = [];
  for (const d of j.destaquesMeus || []) {
    avisos.push(el("p", { class: "gm-aviso" }, el("strong", { text: "Destaque da Mesa: " }), `uma contribuição sua entrou em “${categoriaDe(d.categoria).t}”. Só você vê este aviso.`));
  }
  if (j.recebidasSemana) {
    avisos.push(
      el("p", { class: "gm-aviso", text: j.recebidasSemana === 1 ? "Um colega semeou uma contribuição sua no Mural nesta semana." : `Colegas semearam ${j.recebidasSemana} contribuições suas no Mural nesta semana.` })
    );
  }
  const comoGanhar = el("button", {
    type: "button",
    class: "gm-como-bt",
    "aria-expanded": String(regrasAbertas),
    "aria-controls": "gm-regras",
    text: "? Como ganhar",
    onClick: () => {
      regrasAbertas = !regrasAbertas;
      somAcao();
      comoGanhar.setAttribute("aria-expanded", String(regrasAbertas));
      slot.querySelector("#gm-regras").hidden = !regrasAbertas;
    },
  });
  slot.hidden = false;
  slot.replaceChildren(
    cardBase(
      "gm-sementes",
      el("p", { class: "pf-rotulo", text: "Sementes & Poder de Pauta" }),
      el(
        "div",
        { class: "gm-saldo" },
        el("strong", { text: `${j.saldo} ${j.saldo === 1 ? "Semente" : "Sementes"}` })
      ),
      el(
        "div",
        { class: "gm-sementes-acoes" },
        j.pautasAbertas
          ? el("a", { class: "an-btn-2 gm-votar", href: "conteudos.html#pautas", text: "Votar no próximo debate temático" })
          : el("p", { class: "gm-como", text: "Nenhuma votação aberta agora. Suas Sementes ficam guardadas para a próxima." }),
        comoGanhar
      ),
      el(
        "div",
        { class: "gm-regras", id: "gm-regras", hidden: !regrasAbertas },
        el("ul", {}, ...REGRAS_SEMENTES.map(([t, n]) => el("li", {}, el("span", { text: t }), el("b", { text: `+${n}` })))),
        el("p", { class: "gm-como", text: `Até ${TETO_SEMANAL} por semana; o que passar entra na semana seguinte.` })
      ),
      ...avisos
    )
  );
}

/* ===================== MEU PERFIL · EXPEDIÇÕES DE FRICÇÃO (aba Régua) ===================== */

/**
 * Catálogo funcional das 4 Expedições. Concluir = um registro real no Caderno (caderno_friccao)
 * + +3 Sementes. `ctx`: { jornada, caderno, pontoTreino, guias, aoMudar(linhaCaderno) }.
 */
export function desenharExpedicoes(caixa, ctx) {
  if (!caixa) return;
  const { jornada, caderno = [], pontoTreino = null } = ctx;
  if (!jornada?.disponivel) {
    caixa.replaceChildren(el("p", { class: "pf-rotulo", text: "Expedições de Fricção" }), el("p", { text: "Em breve." }));
    return;
  }
  const uid = getState().user?.id;
  const client = getClient();
  const estadoDe = (slug) => jornada.expedicoes.find((x) => x.slug === slug) || null;

  const itens = EXPEDICOES.map((x, i) => {
    const linha = estadoDe(x.slug);
    const status = linha?.status === "concluida" ? "concluida" : linha ? "ativa" : "livre";
    const alinhada = status !== "concluida" && treinaPonto(x, pontoTreino);
    const msg = el("p", { class: "gm-msg", role: "status", text: MSG_EXP.get(x.slug) || "" });
    const corpo = el("div", { class: "gm-exp-corpo" });
    const art = el(
      "article",
      { class: `gm-exp ${status}${alinhada ? " alinhada" : ""}`, "data-expedicao": x.slug },
      el("span", { class: "gm-exp-num", text: `Expedição ${i + 1} de ${EXPEDICOES.length}` }),
      el(
        "div",
        { class: "gm-exp-topo" },
        el("strong", { text: x.t }),
        el("span", { class: "gm-exp-estado", text: status === "concluida" ? "Concluída" : status === "ativa" ? "Em andamento" : `+${SEMENTES_EXPEDICAO} Sementes` })
      ),
      el("p", { text: x.d }),
      el(
        "div",
        { class: "gm-exp-tags" },
        el("span", { class: "vh", text: "Treina:" }),
        ...x.criterios_alvo.map((k) => el("span", { class: "gm-exp-tag", text: rotuloCriterio(k) })),
        alinhada ? el("span", { class: "gm-exp-alinhada", text: "Alinhada ao seu ponto de treino" }) : null
      ),
      corpo,
      msg
    );

    if (status === "livre") {
      corpo.append(
        el("button", {
          type: "button",
          class: "an-btn-2",
          text: "Aceitar expedição",
          onClick: async (e) => {
            const bt = e.currentTarget;
            bt.disabled = true;
            const { data, error } = await client.from("expedicoes_membro").insert({ user_id: uid, slug: x.slug }).select().maybeSingle();
            if (error) {
              bt.disabled = false;
              msg.textContent = traduzirErro(error);
              return;
            }
            somConquista();
            jornada.expedicoes = [...jornada.expedicoes.filter((y) => y.slug !== x.slug), data || { slug: x.slug, status: "ativa" }];
            desenharExpedicoes(caixa, ctx);
            ctx.aoMudar?.();
            caixa.querySelector(`[data-expedicao="${x.slug}"] textarea`)?.focus({ preventScroll: true });
          },
        })
      );
    } else if (status === "ativa") {
      const slugCad = SLUG_CADERNO_EXPEDICAO(x.slug);
      const existente = caderno.find((r) => r.conteudo_slug === slugCad && r.caixa_id === "registro");
      const area = el("textarea", { rows: "4", maxlength: "4000", "aria-label": x.pede, placeholder: "Escreva com calma. Fica só no seu Caderno." });
      area.value = existente?.texto || "";
      const concluir = el("button", { type: "button", class: "an-btn", text: "Concluir e guardar no Caderno" });
      manterAcimaDoTeclado(area, concluir);
      const desistir = el("button", { type: "button", class: "pf-mini-bt", text: "Desistir por agora" });
      concluir.addEventListener("click", async () => {
        const texto = area.value.trim();
        if (texto.length < TEXTO_MIN_EXPEDICAO) {
          msg.textContent = `Escreva pelo menos ${TEXTO_MIN_EXPEDICAO} caracteres para fechar a expedição.`;
          return;
        }
        concluir.disabled = true;
        msg.textContent = "Guardando no seu Caderno…";
        const linhaCad = { user_id: uid, conteudo_slug: slugCad, caixa_id: "registro", lente: `Expedição · ${x.t}`.slice(0, 160), texto };
        const cad = await client.from("caderno_friccao").upsert(linhaCad, { onConflict: "user_id,conteudo_slug,caixa_id" }).select().maybeSingle();
        if (cad.error || !cad.data?.id) {
          concluir.disabled = false;
          msg.textContent = `Não deu para salvar agora. ${traduzirErro(cad.error || "")}`;
          return;
        }
        const agora = new Date().toISOString();
        const up = await client.from("expedicoes_membro").update({ status: "concluida", concluida_em: agora, caderno_id: cad.data.id }).eq("user_id", uid).eq("slug", x.slug).select().maybeSingle();
        if (up.error) {
          concluir.disabled = false;
          msg.textContent = `O registro foi guardado no Caderno, mas a expedição não fechou. ${traduzirErro(up.error)}`;
          ctx.aoMudar?.(cad.data);
          return;
        }
        await registrarEvento("expedicao_concluida", x.slug);
        const r = await creditarSemente("expedicao", x.slug, SEMENTES_EXPEDICAO);
        somConquista();
        jornada.expedicoes = jornada.expedicoes.map((y) => (y.slug === x.slug ? up.data || { ...y, status: "concluida", concluida_em: agora } : y));
        MSG_EXP.set(
          x.slug,
          r?.creditada
            ? `Expedição concluída. +${SEMENTES_EXPEDICAO} Sementes e o registro está no seu Caderno.`
            : r?.motivo === "teto_semanal"
              ? "Expedição concluída e guardada no Caderno. As Sementes entram quando o teto da semana abrir."
              : "Expedição concluída e guardada no seu Caderno."
        );
        desenharExpedicoes(caixa, ctx);
        ctx.aoMudar?.(cad.data);
      });
      desistir.addEventListener("click", async () => {
        desistir.disabled = true;
        const { error } = await client.from("expedicoes_membro").delete().eq("user_id", uid).eq("slug", x.slug);
        if (error) {
          desistir.disabled = false;
          msg.textContent = traduzirErro(error);
          return;
        }
        somAba();
        jornada.expedicoes = jornada.expedicoes.filter((y) => y.slug !== x.slug);
        desenharExpedicoes(caixa, ctx);
        ctx.aoMudar?.();
      });
      corpo.append(el("label", { class: "gm-exp-campo" }, el("span", { text: x.pede }), area), el("div", { class: "gm-exp-acoes" }, desistir, concluir));
    } else {
      corpo.append(el("a", { class: "link-seta", href: "#cofre", "data-ir-aba": "cofre", text: "Ver o registro no Caderno" }));
    }
    return art;
  });

  const rolagem = caixa.querySelector(".gm-exps")?.scrollLeft || 0;
  const trilha = el("div", { class: "gm-exps" }, ...itens);
  const pontos = pontosDoCarrossel(trilha, itens);
  caixa.replaceChildren(
    el("p", { class: "pf-rotulo", text: "Expedições de Fricção" }),
    el("p", { text: `Desafios curtos fora do debate. Cada um termina com um registro real no seu Caderno e vale +${SEMENTES_EXPEDICAO} Sementes.` }),
    trilha,
    pontos,
    ...listaDeGuias(guiasDoPonto(ctx.guias || [], pontoTreino).slice(0, 3))
  );
  trilha.scrollLeft = rolagem;
}

// Guias da Biblioteca que treinam o mesmo ponto: só o convite, sem Sementes a mais.
function listaDeGuias(guias) {
  if (!guias.length) return [];
  return [
    el("p", { class: "pf-rotulo gm-guias-rot", text: "Guias que treinam este ponto" }),
    el("ul", { class: "gm-guias" }, ...guias.map((g) => el("li", {}, el("a", { class: "link-seta", href: `conteudos.html#ler=${encodeURIComponent(g.slug)}`, text: g.titulo || g.slug })))),
  ];
}

// Bolinhas do carrossel (só aparecem no celular; no computador a trilha vira grade 2x2).
function pontosDoCarrossel(trilha, itens) {
  const pontos = itens.map((art, i) =>
    el("button", {
      type: "button",
      class: "gm-ponto",
      "aria-label": `Ir para a expedição ${i + 1} de ${itens.length}`,
      onClick: () => trilha.scrollTo({ left: art.offsetLeft - itens[0].offsetLeft, behavior: calmo() ? "auto" : "smooth" }),
    })
  );
  const marcar = () => {
    // No fim da trilha o último card não chega à borda esquerda: conta como o ativo.
    const noFim = trilha.scrollLeft > 0 && trilha.scrollLeft + trilha.clientWidth >= trilha.scrollWidth - 4;
    const passo = itens[1].offsetLeft - itens[0].offsetLeft || 1;
    const ativo = noFim ? itens.length - 1 : Math.min(itens.length - 1, Math.round(trilha.scrollLeft / passo));
    pontos.forEach((p, i) => (i === ativo ? p.setAttribute("aria-current", "true") : p.removeAttribute("aria-current")));
  };
  let quadro = 0;
  trilha.addEventListener("scroll", () => {
    if (!quadro) quadro = requestAnimationFrame(() => ((quadro = 0), marcar()));
  }, { passive: true });
  pontos[0].setAttribute("aria-current", "true");
  return el("div", { class: "gm-pontos" }, ...pontos);
}

/* ===================== ACERVO · DESTAQUES DA MESA ===================== */

export async function montarDestaquesMesa(caixa, { tituloDe = (s) => s } = {}) {
  if (!caixa) return;
  caixa.hidden = true;
  if (!(await gamificacaoDisponivel())) return;
  const { data, error } = await getClient().rpc("destaques_mesa_listar");
  if (error || !data?.length) return;
  // Agrupa por categoria, na ordem fixa do catálogo (sem pódio e sem números).
  const grupos = CATEGORIAS_DESTAQUE.map((c) => ({ c, itens: data.filter((d) => d.categoria === c.v).slice(0, 3) })).filter((g) => g.itens.length);
  caixa.replaceChildren(
    el(
      "div",
      { class: "gm-destaques-topo" },
      el("p", { class: "gm-kicker", text: "Destaques da Mesa" }),
      el("p", { class: "gm-sub", text: "Contribuições que a mediação quer que a turma veja. Sem ordem e sem placar." })
    ),
    el(
      "div",
      { class: "gm-destaques" },
      ...grupos.map(({ c, itens }) =>
        el(
          "section",
          { class: `gm-destaque cat-${c.v}`, "aria-label": c.t },
          el("p", { class: "gm-destaque-cat", text: c.t }),
          el("p", { class: "gm-destaque-desc", text: c.d }),
          ...itens.map((d) =>
            el(
              "figure",
              { class: "gm-destaque-item" },
              d.trecho ? el("blockquote", { text: `“${d.trecho}”` }) : null,
              el("figcaption", {}, el("strong", { text: d.autor_exibicao }), el("span", { text: ` · ${tituloDe(d.debate_slug)}` }))
            )
          )
        )
      )
    )
  );
  caixa.hidden = false;
}

/* ===================== ACERVO · VOTAÇÃO COM SEMENTES ===================== */

const MOTIVO_VOTO = {
  saldo_insuficiente: "Você não tem Sementes suficientes para isso.",
  pauta_encerrada: "Esta votação já foi encerrada.",
  quantidade_invalida: "Escolha de 1 a 10 Sementes.",
};

export async function montarPautas(caixa, { turmaDe = () => "" } = {}) {
  if (!caixa) return;
  caixa.hidden = true;
  if (!(await gamificacaoDisponivel())) return;
  const client = getClient();
  const uid = getState().user?.id;
  const [p, v, l] = await Promise.all([
    client.from("pautas_votacao").select("*").eq("ativa", true).order("criado_em", { ascending: false }),
    client.from("pautas_votos").select("pauta_id,sementes").eq("user_id", uid),
    client.from("sementes_ledger").select("delta").eq("user_id", uid),
  ]);
  if (p.error || !p.data?.length) return;
  let saldo = (l.data || []).reduce((s, x) => s + (Number(x.delta) || 0), 0);
  const minhas = new Map();
  for (const x of v.data || []) minhas.set(x.pauta_id, (minhas.get(x.pauta_id) || 0) + x.sementes);

  const rotSaldo = el("p", { class: "gm-sub" });
  const pintarSaldo = () => (rotSaldo.textContent = saldo > 0 ? `Você tem ${saldo} ${saldo === 1 ? "Semente" : "Sementes"} para distribuir.` : "Você ainda não tem Sementes. Elas chegam conforme você fecha os marcos dos debates.");
  pintarSaldo();

  const cards = p.data.map((pauta) => {
    let qtd = 1;
    const meu = el("small", { class: "gm-pauta-minha" });
    const pintarMeu = () => (meu.textContent = minhas.get(pauta.id) ? `Você já colocou ${minhas.get(pauta.id)} aqui.` : "");
    pintarMeu();
    const saida = el("output", { class: "gm-qtd", text: "1" });
    const menos = el("button", { type: "button", class: "gm-passo", "aria-label": "Menos uma Semente", text: "−" });
    const mais = el("button", { type: "button", class: "gm-passo", "aria-label": "Mais uma Semente", text: "+" });
    const votar = el("button", { type: "button", class: "btn-admin gm-votar-bt", text: "Colocar Sementes" });
    const msg = el("p", { class: "gm-msg", role: "status" });
    const ajustar = (n) => {
      qtd = Math.max(1, Math.min(10, Math.min(Math.max(saldo, 1), n)));
      saida.textContent = String(qtd);
      menos.disabled = qtd <= 1;
      mais.disabled = qtd >= Math.min(10, saldo);
      votar.disabled = saldo < 1;
    };
    menos.addEventListener("click", () => (tocar("toque"), ajustar(qtd - 1)));
    mais.addEventListener("click", () => (tocar("toque"), ajustar(qtd + 1)));
    votar.addEventListener("click", async () => {
      votar.disabled = true;
      msg.textContent = "";
      const { data, error } = await client.rpc("votar_pauta_com_sementes", { p_pauta_id: pauta.id, p_qtd: qtd });
      if (error || !data?.ok) {
        msg.textContent = error ? traduzirErro(error) : MOTIVO_VOTO[data?.motivo] || "Não deu para votar agora.";
        tocar("erro");
        ajustar(qtd);
        return;
      }
      tocar("completo");
      saldo = Number(data.saldo) || 0;
      dispatchEvent(new CustomEvent("cc-sementes-saldo", { detail: saldo })); // pílula de Sementes da Biblioteca
      minhas.set(pauta.id, (minhas.get(pauta.id) || 0) + qtd);
      msg.textContent = `Pronto: ${qtd} ${qtd === 1 ? "Semente" : "Sementes"} nesta pauta.`;
      pintarMeu();
      pintarSaldo();
      caixa.querySelectorAll(".gm-pauta").forEach((c) => c.dispatchEvent(new Event("gm-saldo")));
    });
    const art = el(
      "article",
      { class: "gm-pauta" },
      el("span", { class: "gm-pauta-tipo", text: turmaDe(pauta.turma_id) || (pauta.tipo === "livro" ? "Livro" : "Debate") }),
      el("h3", { text: pauta.titulo }),
      pauta.descricao ? el("p", { text: pauta.descricao }) : null,
      meu,
      el("div", { class: "gm-pauta-acoes" }, el("div", { class: "gm-stepper", role: "group", "aria-label": "Quantas Sementes" }, menos, saida, mais), votar),
      msg
    );
    art.addEventListener("gm-saldo", () => ajustar(qtd));
    ajustar(1);
    return art;
  });

  caixa.replaceChildren(
    el(
      "div",
      { class: "gm-destaques-topo" },
      el("p", { class: "gm-kicker", text: "Votação do Próximo Debate Temático" }),
      el("p", { class: "gm-sub", text: "Cada Semente é um voto. Não existe placar público: a mediação vê a soma e anuncia a pauta escolhida." }),
      rotSaldo
    ),
    el("div", { class: "gm-pautas" }, ...cards)
  );
  caixa.hidden = false;
}

/* ===================== ADMIN · PULSO DA COMUNIDADE + PAUTAS + DESTAQUES ===================== */

function numeroCard(valor, rotulo, nota = "") {
  return el("div", { class: "gm-num" }, el("b", { text: String(valor ?? 0) }), el("span", { text: rotulo }), nota ? el("small", { text: nota }) : null);
}

const ETAPAS_FUNIL = [
  ["bloco_1", "Bloco 1"],
  ["bloco_2", "Bloco 2"],
  ["espelho_protocolo", "Espelho + Protocolo"],
  ["exercicio_transferencia", "Exercício"],
  ["micro_concluida", "Microcalibração"],
  ["mural_postado", "Mural"],
];

function pulso(r, tituloDe) {
  const a = r.anamnese || {};
  const funis = (r.funil || []).map((f) => {
    const base = Math.max(1, ...ETAPAS_FUNIL.map(([k]) => Number(f[k]) || 0));
    return el(
      "div",
      { class: "gm-funil" },
      el("p", { class: "gm-funil-t", text: tituloDe(f.debate) }),
      ...ETAPAS_FUNIL.map(([k, t]) =>
        el(
          "div",
          { class: "gm-funil-linha" },
          el("span", { text: t }),
          el("span", { class: "gm-funil-barra", "aria-hidden": "true" }, el("i", { style: `width:${(((Number(f[k]) || 0) / base) * 100).toFixed(1)}%` })),
          el("b", { text: String(f[k] || 0) })
        )
      )
    );
  });
  const lista = (itens, vazioTxt) =>
    itens?.length
      ? el("ul", { class: "gm-lista" }, ...itens.map((x) => el("li", {}, el("span", { text: lenteDe(x.lente)?.nome || x.lente }), el("b", { text: `${x.total} · ${x.membros} ${x.membros === 1 ? "membro" : "membros"}` }))))
      : el("p", { class: "gm-sub", text: vazioTxt });
  return el(
    "section",
    { class: "gm-admin-bloco", "aria-labelledby": "gm-pulso-t" },
    el("h3", { id: "gm-pulso-t", text: "Pulso da Comunidade (30 dias)" }),
    el("p", { class: "gm-sub", text: "Só números agregados. Nenhum texto do Cofre, do Caderno ou do Mural entra aqui." }),
    el(
      "div",
      { class: "gm-nums" },
      numeroCard(`${a.concluidas || 0}/${a.perfis || 0}`, "Anamneses concluídas", `${a.concluidas_30d || 0} nos últimos 30 dias · ${a.reavaliadas || 0} reavaliadas`),
      numeroCard(r.membros_ativos_30d, "Membros com atividade"),
      numeroCard(r.sem_retorno_14d, "Sem retorno há mais de 14 dias"),
      numeroCard(r.sementes_30d, "Sementes distribuídas")
    ),
    el("h4", { text: "Funil por debate (membros por etapa)" }),
    funis.length ? el("div", { class: "gm-funis" }, ...funis) : el("p", { class: "gm-sub", text: "Ainda sem marcos de debate nos últimos 30 dias." }),
    el(
      "div",
      { class: "gm-duas" },
      el("div", {}, el("h4", { text: "Lentes mais ouvidas" }), lista(r.lentes_audio, "Ninguém ouviu uma frase de lente ainda.")),
      el("div", {}, el("h4", { text: "Lentes mais levadas aos Stories" }), lista(r.lentes_stories, "Nenhum card de Stories gerado ainda."))
    ),
    el("h4", { text: "Pautas votadas com Sementes" }),
    r.pautas?.length
      ? el("ul", { class: "gm-lista" }, ...r.pautas.map((p) => el("li", {}, el("span", { text: `${p.titulo}${p.ativa ? "" : " (encerrada)"}` }), el("b", { text: `${p.sementes} Sementes · ${p.votantes} ${p.votantes === 1 ? "votante" : "votantes"}` }))))
      : el("p", { class: "gm-sub", text: "Nenhuma pauta publicada." })
  );
}

function blocoPautasAdmin(client, turmas, recarregar) {
  const turma = el("select", { "aria-label": "Turma que vota" }, ...turmas.map((t) => el("option", { value: t.id, text: t.nome })));
  const titulo = el("input", { type: "text", maxlength: "160", required: true, "aria-label": "Título da pauta", placeholder: "Ex.: Debate 04 · Milagres e evidência" });
  const desc = el("textarea", { rows: "2", maxlength: "600", "aria-label": "Descrição curta (opcional)", placeholder: "Descrição curta (opcional)" });
  const msg = el("p", { class: "gm-msg", role: "status" });
  const publicar = el("button", { type: "submit", class: "btn-admin btn-aprovar", text: "Publicar pauta" });
  const form = el("form", { class: "gm-form" }, turmas.length > 1 ? turma : null, titulo, desc, publicar, msg);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (titulo.value.trim().length < 3) return (msg.textContent = "Escreva um título.");
    publicar.disabled = true;
    const { error } = await client.from("pautas_votacao").insert({ titulo: titulo.value.trim(), tipo: "debate", descricao: desc.value.trim() || null, turma_id: Number(turma.value) || null });
    publicar.disabled = false;
    if (error) return (msg.textContent = traduzirErro(error));
    titulo.value = "";
    desc.value = "";
    recarregar();
  });
  return form;
}

function blocoDestaquesAdmin(client, debates, recarregar) {
  const deb = el("select", { "aria-label": "Debate" }, ...debates.map((d) => el("option", { value: d.slug, text: d.titulo || d.slug })));
  const cat = el("select", { "aria-label": "Categoria" }, ...CATEGORIAS_DESTAQUE.map((c) => el("option", { value: c.v, text: c.t })));
  const post = el("select", { "aria-label": "Contribuição do Mural (opcional)" }, el("option", { value: "", text: "Escrever à mão (sem vincular ao Mural)" }));
  const autor = el("input", { type: "text", maxlength: "80", "aria-label": "Nome exibido", placeholder: "Nome exibido (ex.: Ana P.)" });
  const trecho = el("textarea", { rows: "3", maxlength: "400", "aria-label": "Trecho (opcional)", placeholder: "Trecho curto da contribuição (opcional)" });
  const msg = el("p", { class: "gm-msg", role: "status" });
  const publicar = el("button", { type: "submit", class: "btn-admin btn-aprovar", text: "Publicar destaque" });
  let posts = new Map();

  async function carregarPosts() {
    post.replaceChildren(el("option", { value: "", text: "Escrever à mão (sem vincular ao Mural)" }));
    posts = new Map();
    const slug = deb.value;
    if (!slug) return;
    const { data, error } = await client.from("mural_posts").select("id,user_id,turma_id,texto,oculto_moderacao").eq("conteudo_slug", slug).eq("oculto_moderacao", false).order("created_at", { ascending: false }).limit(80);
    if (error || !data?.length) return;
    // Nomes de exibição pela mesma leitura segura do Mural (nome, nunca e-mail).
    const nomes = new Map();
    for (const t of [...new Set(data.map((d) => d.turma_id))]) {
      const r = await client.rpc("cc_mural_listar", { p_turma_id: Number(t), p_conteudo_slug: slug });
      for (const x of r.data || []) nomes.set(x.id, x.autor_nome);
    }
    for (const d of data) {
      const nome = nomes.get(d.id) || "Membro";
      posts.set(d.id, { ...d, nome });
      post.append(el("option", { value: d.id, text: `${nome}: ${String(d.texto).slice(0, 70)}${d.texto.length > 70 ? "…" : ""}` }));
    }
  }
  deb.addEventListener("change", carregarPosts);
  post.addEventListener("change", () => {
    const p = posts.get(post.value);
    if (!p) return;
    autor.value = p.nome.slice(0, 80);
    trecho.value = String(p.texto).slice(0, 400);
  });

  const form = el("form", { class: "gm-form" }, deb, cat, post, autor, trecho, publicar, msg);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!autor.value.trim()) return (msg.textContent = "Escreva o nome exibido.");
    publicar.disabled = true;
    const p = posts.get(post.value);
    const { error } = await client.from("destaques_mesa").insert({
      debate_slug: deb.value,
      categoria: cat.value,
      autor_exibicao: autor.value.trim(),
      trecho: trecho.value.trim() || null,
      autor_user_id: p?.user_id || null,
    });
    publicar.disabled = false;
    if (error) return (msg.textContent = traduzirErro(error));
    autor.value = "";
    trecho.value = "";
    post.value = "";
    recarregar();
  });
  carregarPosts();
  return form;
}

/**
 * Painel do admin no topo da aba #admin. `debates`: [{slug, titulo}] de public.conteudos.
 */
export async function montarPainelAdmin(caixa, { debates = [], turmas = [], tituloDe = (s) => s } = {}) {
  if (!caixa || getState().role !== "admin") return;
  const client = getClient();
  caixa.replaceChildren(el("p", { class: "vazio", text: "Carregando o Pulso da Comunidade…" }));
  if (!(await gamificacaoDisponivel())) {
    caixa.replaceChildren(
      el("p", { class: "vazio", text: "Pulso, Pautas e Destaques ficam ativos depois de rodar a migration 20261221120000_gamificacao_epistemica.sql no Supabase." })
    );
    return;
  }
  const recarregar = () => montarPainelAdmin(caixa, { debates, turmas, tituloDe });
  const [r, p, d] = await Promise.all([
    client.rpc("resumo_retencao_admin"),
    client.from("pautas_votacao").select("*").order("criado_em", { ascending: false }).limit(30),
    client.from("destaques_mesa").select("*").order("criado_em", { ascending: false }).limit(40),
  ]);

  // Com mais de uma turma, o Pulso mostra de quem é cada pauta.
  if (turmas.length > 1)
    for (const x of r.data?.pautas || []) {
      const t = turmas.find((y) => y.id === (p.data || []).find((z) => z.id === x.id)?.turma_id);
      if (t) x.titulo = `${x.titulo} · ${t.nome}`;
    }

  const alternar = (tabela, linha, campo) =>
    el("button", {
      type: "button",
      class: "btn-secundario",
      text: tabela === "pautas_votacao" ? (linha.ativa ? "Encerrar votação" : "Reabrir") : linha.ativo ? "Tirar da Biblioteca" : "Mostrar de novo",
      onClick: async (e) => {
        const bt = e.currentTarget;
        bt.disabled = true;
        const { error } = await client.from(tabela).update({ [campo]: !linha[campo] }).eq("id", linha.id);
        if (error) {
          bt.disabled = false;
          bt.textContent = traduzirErro(error);
          return;
        }
        recarregar();
      },
    });

  const listaPautas = (p.data || []).map((x) =>
    el("li", { class: "gm-admin-item" }, el("div", {}, el("strong", { text: x.titulo }), el("small", { text: `${turmas.find((t) => t.id === x.turma_id)?.nome || "Todas as turmas"} · ${x.ativa ? "votação aberta" : "encerrada"}` })), alternar("pautas_votacao", x, "ativa"))
  );
  const listaDestaques = (d.data || []).map((x) =>
    el(
      "li",
      { class: "gm-admin-item" },
      el("div", {}, el("strong", { text: `${categoriaDe(x.categoria).t} · ${x.autor_exibicao}` }), el("small", { text: `${tituloDe(x.debate_slug)} · ${x.ativo ? "na Biblioteca" : "fora da Biblioteca"}` })),
      alternar("destaques_mesa", x, "ativo")
    )
  );

  caixa.replaceChildren(
    r.error ? el("p", { class: "vazio", text: traduzirErro(r.error) }) : pulso(r.data || {}, tituloDe),
    el(
      "section",
      { class: "gm-admin-bloco", "aria-labelledby": "gm-pautas-t" },
      el("h3", { id: "gm-pautas-t", text: "Pautas de votação" }),
      el("p", { class: "gm-sub", text: "Cada turma escolhe o próximo debate temático com Sementes, sem ver placar. O tema do livro sai da enquete no Avisos, com voto de toda a comunidade." }),
      blocoPautasAdmin(client, turmas, recarregar),
      listaPautas.length ? el("ul", { class: "gm-admin-lista" }, ...listaPautas) : null
    ),
    el(
      "section",
      { class: "gm-admin-bloco", "aria-labelledby": "gm-dest-t" },
      el("h3", { id: "gm-dest-t", text: "Destaques da Mesa" }),
      el("p", { class: "gm-sub", text: "Quatro categorias qualitativas, sem ordem. Quem for vinculado a um post do Mural recebe um aviso privado no Perfil." }),
      debates.length ? blocoDestaquesAdmin(client, debates, recarregar) : el("p", { class: "gm-sub", text: "Nenhum debate publicado para destacar." }),
      listaDestaques.length ? el("ul", { class: "gm-admin-lista" }, ...listaDestaques) : null
    )
  );
}
