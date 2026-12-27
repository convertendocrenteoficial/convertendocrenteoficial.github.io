// Mural da Turma · Investigação Recíproca (PR 3). Usado pela página Conteúdos, embaixo do leitor.
// Regras de método (CC-MET): ordem sempre cronológica; nunca ordenar por reações; reações sem números
// (mostra só quais tipos existem e destaca os meus). Privacidade: a listagem vem da função
// cc_mural_listar, que devolve só nome de exibição, foto e estágio do autor. Nunca e-mail, anamnese,
// Cofre, Caderno ou calibrações. Toda escrita passa pela RLS e pelas travas do banco
// (supabase/migrations/20261220150000_mural_turma.sql); este arquivo só organiza a experiência.

import { getClient, getState, traduzirErro } from "./auth.js";
import { MURAL_TAGS, MURAL_REACOES, MURAL_TEXTO_MIN, MURAL_TEXTO_MAX, iniciais, lenteDe, nomeEstagio } from "./perfil-dados.js";
import { tocar } from "./sons.js";
import { registrarEvento, gamificacaoDisponivel } from "./telemetria.js";
import { descartarRascunho, guardarRascunho, rascunhoDe } from "./memoria-leitura.js";
import { avisarDestino } from "./aviso-destino.js";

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

const tagDe = (v) => MURAL_TAGS.find((t) => t.v === v) || { t: v, d: "" };
const ehAdmin = () => getState().role === "admin";
const quando = (v) => {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
};
const fotoSegura = (u) => (/^https:\/\//i.test(String(u || "")) ? String(u) : null);

const CHAVE_TURMA = "cc-membros-mural-turma"; // última turma escolhida no seletor

/**
 * Monta o Mural dentro de `caixa` (faixa recolhível com painel).
 * @param {HTMLElement} caixa
 * @param {{slug:string, turmas:{id:string, nome:string}[], turmaId?:string, aoAbrir?:Function, aoPublicar?:Function, livro?:boolean}} opcoes  com mais de uma turma, aparece o seletor; livro = Mural de um guia
 */
export function montarMural(caixa, { slug, turmas = [], turmaId, aoAbrir, aoPublicar, livro = false }) {
  const client = getClient();
  const uid = getState().user?.id;
  if (!caixa || !client || !uid || !slug || !turmas.length) return null;
  if (turmaId == null) {
    try {
      turmaId = turmas.find((t) => t.id === localStorage.getItem(CHAVE_TURMA))?.id;
    } catch (_) {}
    turmaId ??= turmas[0].id;
  }

  let posts = [];
  let filtro = "todos";
  let carregado = false;
  let respondendo = null; // id do post que está recebendo resposta
  let editando = null; // id do post em edição
  let apagando = null; // id do post aguardando confirmação
  // "Semear (+1)" (PR C): só aparece com a camada de gamificação no banco. Sem contador público.
  let podeSemear = false;
  const semeados = new Set(); // posts que eu já semeei
  let semearMsg = { id: null, texto: "" };

  const estado = el("small", { class: "micro-estado", text: "Perguntas e objeções da turma" });
  const barra = el(
    "button",
    { type: "button", class: "micro-barra", "aria-expanded": "false", "aria-controls": "mural-painel" },
    el("span", { class: "micro-titulo mural-titulo", text: "Mural da Turma" }),
    estado
  );
  const painel = el("section", { class: "micro-painel mural-painel", id: "mural-painel", hidden: true, "aria-label": "Mural da Turma · Investigação Recíproca" });
  const lista = el("div", { class: "mural-lista", "aria-live": "polite" });
  const filtros = el("div", { class: "mural-filtros", role: "group", "aria-label": "Filtrar o Mural" });

  function abrirFechar(abrir) {
    painel.hidden = !abrir;
    barra.setAttribute("aria-expanded", String(abrir));
    caixa.classList.toggle("aberta", abrir);
    if (abrir) {
      aoAbrir?.();
      if (!carregado) carregar();
    }
  }
  barra.addEventListener("click", () => {
    const abrir = painel.hidden;
    tocar(abrir ? "abrir" : "fechar");
    abrirFechar(abrir);
  });

  /* ---------- dados ---------- */
  // A função do banco devolve e_meu / reacoes_presentes / minhas_reacoes; aqui viram eh_meu / reacoes / minhas.
  const listar = async () => {
    const { data, error } = await client.rpc("cc_mural_listar", { p_turma_id: Number(turmaId), p_conteudo_slug: slug });
    const linhas = (data || []).map((r) => ({ ...r, eh_meu: Boolean(r.e_meu), reacoes: r.reacoes_presentes || [], minhas: r.minhas_reacoes || [] }));
    return { data: linhas, error };
  };

  async function carregar() {
    lista.replaceChildren(el("p", { class: "mural-vazio", text: "Carregando o Mural…" }));
    const desta = turmaId;
    const { data, error } = await listar();
    if (desta !== turmaId) return; // trocou de turma enquanto carregava
    if (error) {
      lista.replaceChildren(el("p", { class: "mural-vazio", text: `Não deu para abrir o Mural agora. ${traduzirErro(error)}` }));
      return;
    }
    carregado = true;
    posts = data || [];
    if (await gamificacaoDisponivel()) {
      const r = await client.from("mural_sementes_envios").select("post_id").eq("remetente_id", uid);
      if (!r.error) {
        podeSemear = true;
        for (const x of r.data || []) semeados.add(x.post_id);
      }
    }
    pintar();
  }

  async function publicar({ tag, texto, parentId = null, caixa: caixaRascunho }) {
    const { error } = await client.from("mural_posts").insert({ user_id: uid, turma_id: turmaId, conteudo_slug: slug, parent_id: parentId, tag, texto });
    if (error) return traduzirErro(error);
    registrarEvento("mural_postado", slug, { tag, resposta: Boolean(parentId) });
    descartarRascunho(slug, caixaRascunho);
    aoPublicar?.();
    respondendo = null;
    await carregar();
    return null;
  }

  // Resposta otimista: a pílula muda na hora; se o banco recusar, volta ao que era.
  const reagindo = new Set();
  async function reagir(post, tipo) {
    const chave = post.id + "|" + tipo;
    if (reagindo.has(chave)) return; // o pedido desta mesma pílula ainda está em andamento
    reagindo.add(chave);
    const minha = (post.minhas || []).includes(tipo);
    const antes = { minhas: post.minhas, reacoes: post.reacoes };
    post.minhas = minha ? (post.minhas || []).filter((x) => x !== tipo) : [...(post.minhas || []), tipo];
    // "Presente" = alguém da turma usou. Sem a minha, só recarregando para saber se outra pessoa usou.
    if (!minha && !(post.reacoes || []).includes(tipo)) post.reacoes = [...(post.reacoes || []), tipo];
    tocar(minha ? "desmarcar" : "check");
    pintar();
    const q = client.from("mural_reacoes");
    try {
      const { error } = minha
        ? await q.delete().eq("post_id", post.id).eq("user_id", uid).eq("tipo", tipo)
        : await q.insert({ post_id: post.id, user_id: uid, tipo });
      if (error) {
        post.minhas = antes.minhas;
        post.reacoes = antes.reacoes;
        tocar("erro");
        pintar();
        return;
      }
      if (minha) {
        const { data } = await listar();
        const atual = (data || []).find((p) => p.id === post.id);
        if (atual) {
          post.reacoes = atual.reacoes || [];
          pintar();
        }
      }
    } catch (_) {
      post.minhas = antes.minhas;
      post.reacoes = antes.reacoes;
      tocar("erro");
      pintar();
    } finally {
      reagindo.delete(chave);
    }
  }

  async function atualizar(post, campos) {
    const { error } = await client.from("mural_posts").update(campos).eq("id", post.id);
    if (error) return traduzirErro(error);
    await carregar();
    return null;
  }

  let erroApagar = "";
  async function apagar(post) {
    erroApagar = "";
    const { data, error } = await client.from("mural_posts").delete().eq("id", post.id).select("id");
    if (error || !data?.length) {
      // Sem linha apagada = o banco não deixou (RLS). Mostra o aviso na própria confirmação.
      erroApagar = error ? traduzirErro(error) : "O banco não permitiu apagar esta contribuição.";
      tocar("erro");
      pintar();
      return erroApagar;
    }
    tocar("apagar");
    apagando = null;
    await carregar();
    return null;
  }

  /* ---------- formulário (nova contribuição ou resposta) ---------- */
  function formulario({ parentId = null, aoCancelar = null } = {}) {
    const tags = MURAL_TAGS.filter((t) => (parentId ? t.resposta : true));
    let escolhida = null;
    const nome = `mural-tag-${parentId || "novo"}`;
    const caixaRascunho = `mural${parentId ? `-${parentId}` : ""}`; // o que foi digitado e não publicado fica só neste aparelho
    const explica = el("p", { class: "mural-explica", text: parentId ? "Escolha como você vai investigar a contribuição do colega." : "Escolha 1 marcação. Ela diz que tipo de contribuição é a sua." });
    const area = el("textarea", { rows: "3", maxlength: String(MURAL_TEXTO_MAX), placeholder: parentId ? "Sua resposta…" : "Sua contribuição…", "aria-label": parentId ? "Sua resposta" : "Sua contribuição" });
    const conta = el("small", { class: "mural-conta", text: `0/${MURAL_TEXTO_MAX}` });
    const erro = el("p", { class: "micro-erro", role: "alert" });
    const enviar = el("button", { type: "button", class: "micro-bt", text: parentId ? "Publicar resposta" : "Publicar no Mural" });
    const conferir = () => {
      const n = area.value.trim().length;
      conta.textContent = `${area.value.length}/${MURAL_TEXTO_MAX}`;
      enviar.disabled = !escolhida || n < MURAL_TEXTO_MIN;
    };
    const pilulas = el(
      "div",
      { class: "micro-pilulas mural-tags", role: "radiogroup", "aria-label": "Marcação da contribuição" },
      ...tags.map((t) => {
        const input = el("input", { type: "radio", name: nome, value: t.v, class: "vh" });
        input.addEventListener("change", () => {
          escolhida = t.v;
          explica.textContent = t.d;
          explica.classList.add("ativa");
          tocar("toque");
          conferir();
        });
        return el("label", { class: "micro-pilula" }, input, el("span", { text: t.t }));
      })
    );
    const recuperado = el("p", { class: "mural-rascunho", role: "status", hidden: true }, "Rascunho recuperado neste aparelho. ");
    recuperado.append(
      el("button", {
        type: "button",
        class: "micro-link",
        text: "Descartar",
        onClick: () => {
          descartarRascunho(slug, caixaRascunho);
          area.value = "";
          recuperado.hidden = true;
          conferir();
        },
      })
    );
    const rascunho = rascunhoDe(slug, caixaRascunho);
    if (rascunho) {
      area.value = rascunho.slice(0, MURAL_TEXTO_MAX);
      recuperado.hidden = false;
    }
    area.addEventListener("input", () => (conferir(), guardarRascunho(slug, caixaRascunho, area.value)));
    enviar.addEventListener("click", async () => {
      erro.textContent = "";
      const texto = area.value.trim();
      if (!escolhida) return (erro.textContent = "Escolha uma marcação.");
      if (texto.length < MURAL_TEXTO_MIN) return (erro.textContent = `Escreva pelo menos ${MURAL_TEXTO_MIN} caracteres.`);
      enviar.disabled = true;
      const falha = await publicar({ tag: escolhida, texto, parentId, caixa: caixaRascunho });
      if (falha) {
        enviar.disabled = false;
        erro.textContent = `Não publicou: ${falha}`;
        return tocar("erro");
      }
      area.value = "";
      recuperado.hidden = true;
      conferir();
      avisarDestino({ destino: "perfil", de: barra.closest("dialog") && !enviar.isConnected ? barra : enviar, texto: `Publicado no Mural da Turma. Visível para a sua turma aqui ${livro ? "no guia" : "na análise"} e em Minhas contribuições (Perfil).` });
    });
    conferir();
    const form = el(
      "div",
      { class: `mural-form${parentId ? " resposta" : ""}` },
      pilulas,
      explica,
      recuperado,
      area,
      el("div", { class: "mural-form-rodape" }, conta, el("div", { class: "micro-acoes" }, aoCancelar ? el("button", { type: "button", class: "micro-bt-2", text: "Cancelar", onClick: aoCancelar }) : null, enviar)),
      erro
    );
    // Preenche o campo (chips das questões em aberto e "Levar minha afirmação"). A marcação continua com o membro.
    form.preencher = (texto) => {
      area.value = String(texto).slice(0, MURAL_TEXTO_MAX);
      conferir();
      guardarRascunho(slug, caixaRascunho, area.value);
      area.focus({ preventScroll: true });
      area.setSelectionRange(area.value.length, area.value.length);
      form.scrollIntoView({ block: "nearest", behavior: "smooth" });
    };
    return form;
  }

  const MOTIVO_SEMEAR = {
    limite_semanal: "Você já semeou 3 contribuições nesta semana. Na segunda-feira abre de novo.",
    ja_semeado: "Você já semeou esta contribuição.",
    auto_envio: "Não dá para semear a própria contribuição.",
    post_indisponivel: "Esta contribuição não está mais disponível.",
  };
  async function semear(p) {
    if (semeados.has(p.id)) return;
    semeados.add(p.id);
    semearMsg = { id: p.id, texto: "" };
    pintar();
    const { data, error } = await client.rpc("semear_colega_mural", { p_post_id: p.id });
    if (error || !data?.ok) {
      if (data?.motivo !== "ja_semeado") semeados.delete(p.id);
      semearMsg = { id: p.id, texto: error ? traduzirErro(error) : MOTIVO_SEMEAR[data?.motivo] || "Não deu para semear agora." };
      tocar("erro");
    } else {
      tocar("check");
      semearMsg = { id: p.id, texto: "Semente enviada. O autor recebe um aviso privado, sem saber de quem veio." };
    }
    pintar();
  }

  /* ---------- um post ---------- */
  function cartao(p, respostas = []) {
    const tag = tagDe(p.tag);
    const foto = fotoSegura(p.autor_avatar);
    const avatar = el("span", { class: "mural-avatar", "aria-hidden": "true" });
    if (foto) {
      const img = el("img", { src: foto, alt: "", referrerpolicy: "no-referrer", width: "34", height: "34", loading: "lazy" });
      img.addEventListener("error", () => avatar.replaceChildren(document.createTextNode(iniciais(p.autor_nome))));
      avatar.append(img);
    } else avatar.textContent = iniciais(p.autor_nome);

    const cab = el(
      "div",
      { class: "mural-cab" },
      avatar,
      el(
        "div",
        { class: "mural-quem" },
        el("strong", { text: p.autor_nome || "Membro" }),
        lenteDe(p.autor_lente)
          ? el(
              "small",
              { class: "mural-quem-linha" },
              el("span", { class: "mural-lente", title: nomeEstagio(p.autor_estagio) ? "Estágio · Lente do Ciclo" : "Lente do Ciclo", text: [nomeEstagio(p.autor_estagio), lenteDe(p.autor_lente).nome].filter(Boolean).join(" · ") }),
              quando(p.created_at)
            )
          : el("small", { text: [nomeEstagio(p.autor_estagio), quando(p.created_at)].filter(Boolean).join(" · ") })
      )
    );
    const selos = el(
      "div",
      { class: "mural-selos" },
      el("span", { class: `mural-tag tag-${p.tag}`, title: tag.d, text: tag.t }),
      p.destaque_pauta ? el("span", { class: "mural-pauta", text: "Pauta da Turma" }) : null,
      p.oculto_moderacao ? el("span", { class: "mural-oculto", text: "Oculto pela moderação" }) : null
    );

    let corpo;
    if (editando === p.id) {
      const area = el("textarea", { rows: "3", maxlength: String(MURAL_TEXTO_MAX), "aria-label": "Editar o texto" });
      area.value = p.texto;
      const erro = el("p", { class: "micro-erro", role: "alert" });
      corpo = el(
        "div",
        { class: "mural-form" },
        area,
        el(
          "div",
          { class: "micro-acoes" },
          el("button", { type: "button", class: "micro-bt-2", text: "Cancelar", onClick: () => ((editando = null), pintar()) }),
          el("button", {
            type: "button",
            class: "micro-bt",
            text: "Salvar",
            onClick: async () => {
              const t = area.value.trim();
              if (t.length < MURAL_TEXTO_MIN) return (erro.textContent = `Escreva pelo menos ${MURAL_TEXTO_MIN} caracteres.`);
              const falha = await atualizar(p, { texto: t });
              if (falha) erro.textContent = falha;
              else editando = null;
            },
          })
        ),
        erro
      );
    } else corpo = el("p", { class: "mural-texto", text: p.texto });

    // Reações: só pílulas, sem números. "presente" = alguém usou; "minha" = eu usei.
    const reacoes = el(
      "div",
      { class: "mural-reacoes", role: "group", "aria-label": "Reações epistêmicas" },
      ...MURAL_REACOES.map((r) => {
        const minha = (p.minhas || []).includes(r.v);
        const presente = (p.reacoes || []).includes(r.v);
        return el("button", {
          type: "button",
          class: `mural-reacao${presente ? " presente" : ""}${minha ? " minha" : ""}`,
          "aria-pressed": String(minha),
          title: r.d,
          text: r.t,
          disabled: p.oculto_moderacao ? true : null,
          onClick: () => reagir(p, r.v),
        });
      })
    );

    const acoes = el("div", { class: "mural-acoes" });
    if (podeSemear && !p.eh_meu && !p.oculto_moderacao) {
      const ja = semeados.has(p.id);
      acoes.append(
        el("button", {
          type: "button",
          class: `micro-link semear${ja ? " feito" : ""}`,
          text: ja ? "Semeado" : "Semear (+1)",
          title: "Dá 1 Semente ao autor desta contribuição. Até 3 por semana.",
          "aria-pressed": String(ja),
          disabled: ja ? true : null,
          onClick: () => semear(p),
        })
      );
    }
    if (!p.parent_id && !p.oculto_moderacao) acoes.append(el("button", { type: "button", class: "micro-link", text: "Investigar resposta", onClick: () => ((respondendo = respondendo === p.id ? null : p.id), tocar("abrir"), pintar()) }));
    if (p.eh_meu && editando !== p.id) {
      acoes.append(el("button", { type: "button", class: "micro-link", text: "Editar", onClick: () => ((editando = p.id), pintar()) }));
      acoes.append(el("button", { type: "button", class: "micro-link", text: "Apagar", onClick: () => ((apagando = p.id), pintar()) }));
    }
    if (ehAdmin()) {
      if (!p.eh_meu) acoes.append(el("button", { type: "button", class: "micro-link admin", text: "Apagar (moderação)", onClick: () => ((apagando = p.id), (erroApagar = ""), pintar()) }));
      acoes.append(
        el("button", { type: "button", class: "micro-link admin", text: p.destaque_pauta ? "Tirar da Pauta" : "Destacar como Pauta da Turma", onClick: () => atualizar(p, { destaque_pauta: !p.destaque_pauta }) }),
        el("button", { type: "button", class: "micro-link admin", text: p.oculto_moderacao ? "Mostrar de novo" : "Ocultar", onClick: () => atualizar(p, { oculto_moderacao: !p.oculto_moderacao }) })
      );
    }

    const confirma =
      apagando === p.id
        ? el(
            "div",
            { class: "mural-confirma", role: "alert" },
            el("p", { text: p.parent_id ? "Apagar esta resposta de vez?" : "Apagar de vez? As respostas a esta contribuição também saem." }),
            el(
              "div",
              { class: "micro-acoes" },
              el("button", { type: "button", class: "micro-bt-2", text: "Cancelar", onClick: () => ((apagando = null), (erroApagar = ""), pintar()) }),
              el("button", { type: "button", class: "micro-bt", text: "Apagar", onClick: () => apagar(p) })
            ),
            erroApagar ? el("p", { class: "mural-erro", text: erroApagar }) : null
          )
        : null;

    const avisoSemear = semearMsg.id === p.id && semearMsg.texto ? el("p", { class: "mural-semear-msg", role: "status", text: semearMsg.texto }) : null;

    const art = el(
      "article",
      { class: `mural-post${p.parent_id ? " resposta" : ""}${p.destaque_pauta ? " pauta" : ""}${p.oculto_moderacao ? " oculto" : ""}` },
      cab,
      selos,
      corpo,
      reacoes,
      acoes,
      avisoSemear,
      confirma
    );
    if (!p.parent_id) {
      const filhos = el("div", { class: "mural-respostas" }, ...respostas.map((r) => cartao(r)));
      if (respondendo === p.id) filhos.append(formulario({ parentId: p.id, aoCancelar: () => ((respondendo = null), pintar()) }));
      if (filhos.childElementCount) art.append(filhos);
    }
    return art;
  }

  /* ---------- lista + filtros (sempre cronológica) ---------- */
  function pintarFiltros() {
    const opcoes = [{ v: "todos", t: "Todos" }, { v: "pauta", t: "Pauta da Turma" }, ...MURAL_TAGS.map((t) => ({ v: t.v, t: t.t }))];
    filtros.replaceChildren(
      ...opcoes.map((o) =>
        el("button", { type: "button", class: `mural-filtro${filtro === o.v ? " ativo" : ""}`, "aria-pressed": String(filtro === o.v), text: o.t, onClick: () => ((filtro = o.v), tocar("toque"), pintar()) })
      )
    );
  }

  function pintar() {
    pintarFiltros();
    const principais = posts.filter((p) => !p.parent_id);
    const filhosDe = (id) => posts.filter((p) => p.parent_id === id).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    const casa = (p) => {
      if (filtro === "todos") return true;
      if (filtro === "pauta") return p.destaque_pauta;
      return p.tag === filtro || filhosDe(p.id).some((r) => r.tag === filtro);
    };
    // Mais recentes primeiro; respostas em ordem de chegada. Nunca por reações.
    const visiveis = principais.filter(casa).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    estado.textContent = principais.length ? "Perguntas e objeções da turma" : "Seja a primeira contribuição";
    lista.replaceChildren(
      ...(visiveis.length
        ? visiveis.map((p) => cartao(p, filhosDe(p.id)))
        : [el("p", { class: "mural-vazio", text: filtro === "todos" && livro && !principais.length && !questoes.hidden ? "Você é a primeira pessoa da turma a abrir esta conversa. Escolha uma das perguntas acima para puxar o primeiro ponto." : filtro === "todos" ? "O Mural deste conteúdo ainda está vazio. Que tal abrir com uma pergunta para a pauta?" : "Nada com esse filtro por enquanto." })])
    );
  }

  /* ---------- ponte com o leitor: questões em aberto e afirmação da Seção 7 ---------- */
  const formPrincipal = formulario();
  const questoes = el("div", { class: "mural-questoes", hidden: true });
  const seletor = turmas.length > 1 ? el("select", {}, ...turmas.map((t) => el("option", { value: t.id, text: t.nome }))) : null;
  if (seletor) {
    seletor.value = turmaId;
    seletor.addEventListener("change", () => {
      turmaId = seletor.value;
      try {
        localStorage.setItem(CHAVE_TURMA, turmaId);
      } catch (_) {}
      respondendo = editando = apagando = null;
      posts = [];
      tocar("toque");
      carregar();
    });
  }
  const levar = el("button", { type: "button", class: "mural-levar", hidden: true, text: "Levar minha afirmação para o Mural da Turma" });
  let tese = null;
  const preencher = (texto) => {
    if (painel.hidden) abrirFechar(true);
    formPrincipal.preencher(texto);
  };
  levar.addEventListener("click", () => {
    if (!tese) return;
    tocar("abrir");
    preencher([tese.texto, tese.classe ? `Classificação: ${tese.classe}` : "", tese.evidencia ? `Evidência necessária: ${tese.evidencia}` : ""].filter(Boolean).join("\n"));
  });

  painel.replaceChildren(
    el("p", { class: "micro-kicker", text: "Investigação Recíproca" }),
    el("p", { class: "mural-intro", text: livro ? "Espaço de troca com a sua turma sobre este livro. Visível para a turma e salvo em Minhas contribuições." : "Perguntas e objeções da sua turma sobre este conteúdo. Só quem é da turma vê. A ordem é sempre a de chegada: aqui não tem placar." }),
    seletor ? el("label", { class: "mural-turma" }, el("span", { text: "Turma" }), seletor) : "",
    questoes,
    livro ? el("p", { class: "mural-porque", text: "Por que escrever: a sua pergunta dá à turma algo para investigar, e a resposta de um colega testa o que você pensou." }) : "",
    livro ? el("p", { class: "mural-destino", text: "Visível para sua turma · Fica aqui no livro e em Minhas contribuições (Perfil)." }) : "",
    formPrincipal,
    filtros,
    lista
  );
  caixa.replaceChildren(barra, levar, painel);
  caixa.hidden = false;
  return {
    fechar: () => abrirFechar(false),
    abrir: () => abrirFechar(true),
    // Chips clicáveis com as questões em aberto do documento: a contribuição parte de uma delas.
    questoes(itens, rotulo = "O que permanece em aberto") {
      questoes.replaceChildren(
        el("p", { class: "mural-questoes-rot", text: rotulo }),
        el(
          "div",
          { class: "mural-chips", role: "group", "aria-label": "Questões em aberto" },
          ...itens.slice(0, 6).map((t) => el("button", { type: "button", class: "mural-chip", text: t, onClick: () => (tocar("toque"), preencher(`${t}: `)) }))
        )
      );
      questoes.hidden = false;
    },
    // A afirmação da Seção 7 ficou pronta: aparece o botão de 1 toque.
    tese(t) {
      tese = t;
      levar.hidden = false;
    },
  };
}
