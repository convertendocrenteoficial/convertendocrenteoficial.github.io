// Acesso por turma: quem já pode entrar na Área de Membros e o cartão de espera de quem ainda não foi liberado.
// Usado pela Biblioteca (js/conteudos-membros.js) e pelo Meu Perfil (js/meu-perfil.js).
// A proteção REAL é a RLS no Supabase; aqui é só a experiência. Visual: membros.css (.trava-*).

import { getClient, getDisplayName, listarTurmas, preencherSelectTurmas, refreshProfile, signOut, traduzirErro } from "./auth.js";

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k === "hidden") node.hidden = Boolean(v);
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
    else node.setAttribute(k, String(v));
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    node.append(typeof c === "string" ? document.createTextNode(c) : c);
  }
  return node;
}

function iconeCadeado() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", width: "26", height: "26", "aria-hidden": "true", focusable: "false", class: "trava-icone" })) svg.setAttribute(k, v);
  const rect = document.createElementNS(ns, "rect");
  for (const [k, v] of Object.entries({ x: "5", y: "11", width: "14", height: "10", rx: "2" })) rect.setAttribute(k, v);
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", "M8 11V8a4 4 0 0 1 8 0v3M12 15v2.4");
  svg.append(rect, path);
  return svg;
}

export function ehTabelaAusente(err) {
  const m = String(err?.message || "").toLowerCase();
  return err?.code === "42P01" || err?.code === "PGRST205" || m.includes("does not exist") || m.includes("could not find the table");
}

export function nomeDaTurma(turmas, id) {
  const t = turmas?.find((x) => String(x.id) === String(id));
  return t ? String(t.nome).replace(/\s+[—–-]\s+/, " · ") : ""; // "Turma 1 — A Semente" vira "Turma 1 · A Semente"
}

/* ===================== ACESSO (turmas do usuário) ===================== */

/** Turmas da pessoa e se ela já pode entrar. `erro` vem preenchido quando o banco não respondeu. */
export async function carregarAcesso(st) {
  const client = getClient();
  const turmas = await listarTurmas({ recarregar: true });
  const res = { turmas, minhas: [], liberadas: new Set(), autorizado: false, semTabela: false, erro: null };

  const buscar = () =>
    client.from("turma_membros").select("id, turma_id, status, nome, whatsapp, created_at").eq("user_id", st.user.id).order("created_at", { ascending: false });

  let { data, error } = await buscar();
  if (error) {
    if (ehTabelaAusente(error)) res.semTabela = true;
    else {
      res.erro = error;
      console.warn("[membros] turma_membros:", error.message);
    }
    data = [];
  }

  // Primeiro login depois do cadastro: conclui o pedido da turma escolhida no formulário.
  const meta = st.user.user_metadata || {};
  const chaveAuto = `cc-membros-autopedido-${st.user.id}`;
  if (!res.semTabela && !data.length && meta.turma_id && !localStorage.getItem(chaveAuto)) {
    localStorage.setItem(chaveAuto, "1");
    const { error: e2 } = await client.rpc("cc_solicitar_turma", {
      p_turma_id: Number(meta.turma_id),
      p_nome: meta.nome || meta.full_name || null,
      p_whatsapp: meta.whatsapp || null,
    });
    if (!e2) ({ data } = await buscar());
  }

  res.minhas = data || [];
  for (const m of res.minhas) if (m.status === "aprovada") res.liberadas.add(String(m.turma_id));
  if (st.role === "admin") turmas.forEach((t) => t.id != null && res.liberadas.add(String(t.id)));
  if (st.role === "debates") {
    const t1 = turmas.find((t) => t.slug === "turma-1");
    if (t1?.id != null) res.liberadas.add(String(t1.id));
  }
  res.autorizado = st.role === "admin" || st.role === "debates" || res.liberadas.size > 0;
  return res;
}

/* ===================== CARTÕES DE ESTADO ===================== */

export function cardTrava(titulo, ...filhos) {
  return el("div", { class: "trava-card" }, el("div", { class: "trava-marca" }, iconeCadeado()), el("h3", { text: titulo }), ...filhos);
}

export function botaoSair() {
  const b = el("button", { type: "button", class: "btn-secundario", text: "Sair" });
  b.addEventListener("click", async () => {
    b.disabled = true;
    await signOut();
  });
  return b;
}

function linksAbertos() {
  return el(
    "p",
    { class: "trava-meta" },
    "Enquanto isso, o resto do site continua aberto: ",
    el("a", { href: "o-fruto.html", text: "conhecer o fRuto" }),
    " · ",
    el("a", { href: "entrar.html", text: "como entrar" }),
    "."
  );
}

// Formulário curto de turma (+ WhatsApp). Usado no 1º acesso pelo Google, em "trocar turma" e após recusa.
function formTurma({ st, aoAtualizar, atual = null, rotulo = "Pedir acesso" }) {
  const meta = st.user?.user_metadata || {};
  const select = el("select", { name: "turma", required: "" });
  const nomeAtual = atual?.nome || getDisplayName(st.user, st.profile);
  const inNome = el("input", { type: "text", name: "nome", maxlength: "80", autocomplete: "nickname", value: nomeAtual === "Membro" ? "" : nomeAtual });
  const inWpp = el("input", { type: "tel", name: "whatsapp", maxlength: "20", inputmode: "tel", autocomplete: "tel", placeholder: "(61) 99999-9999", value: atual?.whatsapp || st.profile?.whatsapp || meta.whatsapp || "" });
  const inIdade = el("input", { type: "checkbox", name: "maior18" });
  inIdade.checked = Boolean(meta.maior_18);
  const msg = el("p", { class: "auth-status", role: "status", "aria-live": "polite" });
  const btn = el("button", { type: "submit", class: "botao", text: rotulo });
  const form = el(
    "form",
    { class: "trava-form" },
    el("label", { class: "trava-campo" }, "Turma", select),
    el("label", { class: "trava-campo" }, "Nome ou apelido (como aparece no grupo)", inNome),
    el("label", { class: "trava-campo" }, "WhatsApp com DDD (opcional)", inWpp),
    el("label", { class: "trava-idade" }, inIdade, el("span", { text: "Confirmo que tenho 18 anos ou mais." })),
    msg,
    btn,
    el("p", { class: "auth-lgpd", text: "Seus dados servem só para liberar e organizar seu acesso por turma (LGPD)." })
  );
  preencherSelectTurmas(select, { selecionado: atual ? String(atual.turma_id) : "" });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    msg.textContent = "";
    msg.dataset.tipo = "";
    const valor = select.value;
    if (!valor) {
      msg.textContent = "Escolha sua turma.";
      msg.dataset.tipo = "erro";
      return;
    }
    if (valor === "nenhuma") {
      msg.replaceChildren("Sem problema! Para participar de uma turma, veja ", el("a", { href: "entrar.html", text: "como entrar na comunidade" }), ". Depois é só voltar aqui e escolher a turma.");
      msg.dataset.tipo = "ok";
      return;
    }
    const wpp = inWpp.value.replace(/\D/g, "");
    if (wpp && (wpp.length < 10 || wpp.length > 13)) {
      msg.textContent = "Informe o WhatsApp com DDD (só números).";
      msg.dataset.tipo = "erro";
      return;
    }
    if (!inIdade.checked) {
      msg.textContent = "A comunidade é só para maiores de 18 anos. Para pedir acesso, marque a confirmação de idade.";
      msg.dataset.tipo = "erro";
      return;
    }
    if (!/^\d+$/.test(valor)) {
      msg.textContent = "A Área de Membros está sendo preparada. Tente de novo em breve.";
      msg.dataset.tipo = "erro";
      return;
    }
    btn.disabled = true;
    try {
      const client = getClient();
      if (atual && atual.status === "pendente" && String(atual.turma_id) !== valor) {
        await client.rpc("cc_cancelar_solicitacao", { p_turma_id: Number(atual.turma_id) });
      }
      const nome = inNome.value.trim();
      if (nome.length < 2) throw new Error("Informe seu nome ou apelido.");
      const { error } = await client.rpc("cc_solicitar_turma", { p_turma_id: Number(valor), p_nome: nome, p_whatsapp: wpp || null });
      if (error) throw error;
      // Guarda o nome digitado também na conta e nos perfis: é ele que aparece no app e no Mural.
      await client.auth.updateUser({ data: { nome, maior_18: true } }).catch(() => {});
      await Promise.all([
        client.from("profiles").update({ nome }).eq("id", st.user.id),
        client.from("perfis_membros").update({ nome }).eq("user_id", st.user.id),
      ]);
      await refreshProfile();
      await aoAtualizar();
    } catch (err) {
      msg.textContent = err?.message === "Informe seu nome ou apelido." ? err.message : traduzirErro(err);
      msg.dataset.tipo = "erro";
      btn.disabled = false;
    }
  });
  return form;
}

/** O cartão de quem ainda não foi liberado: pendente, recusado ou sem pedido. `aoAtualizar` confere o acesso de novo. */
export function renderEstadoNaoAutorizado(acesso, st, aoAtualizar) {
  if (acesso.semTabela) {
    return cardTrava(
      "A Área de Membros está sendo preparada",
      el("p", { text: "Sua conta já está criada. Assim que a área for liberada, os conteúdos aparecem aqui." }),
      linksAbertos()
    );
  }

  const pendente = acesso.minhas.find((m) => m.status === "pendente");
  const recusada = acesso.minhas.find((m) => m.status === "recusada");

  if (pendente) {
    const turma = nomeDaTurma(acesso.turmas, pendente.turma_id) || "sua turma";
    const areaForm = el("div", { class: "trava-editar", hidden: true });
    const btnEditar = el("button", {
      type: "button",
      class: "btn-secundario",
      text: "Trocar turma ou editar dados",
      onClick: () => {
        areaForm.hidden = !areaForm.hidden;
        if (!areaForm.childElementCount) areaForm.append(formTurma({ st, aoAtualizar, atual: pendente, rotulo: "Salvar" }));
      },
    });
    return cardTrava(
      "Conta criada!",
      el("p", { class: "status-pill status-pendente", text: "Aguardando liberação" }),
      el("p", { text: `Seu acesso à ${turma} está aguardando liberação. Assim que a administração confirmar, as Análises e os Guias aparecem aqui.` }),
      el(
        "div",
        { class: "trava-acoes" },
        el("button", { type: "button", class: "btn-secundario", text: "Atualizar", onClick: () => aoAtualizar() }),
        btnEditar
      ),
      areaForm,
      linksAbertos()
    );
  }

  if (recusada) {
    return cardTrava(
      "Acesso não liberado",
      el("p", { class: "status-pill status-recusada", text: "Pedido recusado" }),
      el("p", { text: `Seu pedido para a ${nomeDaTurma(acesso.turmas, recusada.turma_id) || "turma"} não foi aprovado. Se achar que houve engano, fale com a administração ou peça de novo.` }),
      formTurma({ st, aoAtualizar, atual: recusada, rotulo: "Pedir de novo" }),
      linksAbertos()
    );
  }

  // Sem pedido (1º acesso pelo Google, link mágico ou "ainda não estou em turma").
  return cardTrava(
    "Falta só um passo",
    el("p", { text: "Escolha sua turma para pedir acesso às Análises e aos Guias de Leitura e Fricção." }),
    formTurma({ st, aoAtualizar }),
    linksAbertos()
  );
}
