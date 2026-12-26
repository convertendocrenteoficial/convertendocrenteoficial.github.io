// Fábrica de Conteúdo (só admin). O banco e a Edge Function conferem o papel; esta tela só organiza a revisão.
import { getClient, getState, traduzirErro } from "./auth.js";
import { CATEGORIAS, FACTUAIS, el, linkHttps, semanaRef, umEmoji } from "./desafios-comum.js";
import { gerarCanvasDesafio } from "./card-desafio.js";

const ERROS = {
  limite: "A cota do Gemini acabou por agora (erro 429). Espere alguns minutos ou tente amanhã.",
  sem_chave: "A chave GEMINI_API_KEY não está configurada no Supabase.",
  chave: "O Gemini recusou a chave. Confira a GEMINI_API_KEY no Supabase.",
  modelo: "O modelo do Gemini não foi encontrado. Confira a variável GEMINI_FACTORY_MODEL.",
  acesso: "Só a administração pode gerar.",
  nada: "Nenhum item passou na conferência. Tente de novo.",
};

export function abrirFabrica(aoFechar) {
  if (getState().role !== "admin" || document.querySelector("dialog.ds-fabrica")) return;
  const contador = el("p", { class: "ds-contador", text: "Carregando o estoque…" });
  const fila = el("div", { class: "ds-fila" });
  const aviso = el("p", { class: "ds-nota", role: "status" });
  const sel = (rotulo, opcoes) => {
    const s = el("select", {}, ...opcoes.map(([v, t]) => el("option", { value: v, text: t })));
    return [el("label", { class: "ds-campo" }, el("span", { text: rotulo }), s), s];
  };
  const [lCat, cat] = sel("Categoria", [["todas", "Todas"], ...Object.entries(CATEGORIAS)]);
  const [lQtd, qtd] = sel("Quantidade", [["6", "6"], ["12", "12"], ["18", "18"]]);
  const [lModo, modo] = sel("Entrega", [["diario", "Diário"], ["semanal", "Semanal"]]);
  const gerar = el("button", { type: "button", class: "ds-bt ds-bt-forte", text: "Gerar novo lote" });
  const dlg = el(
    "dialog",
    { class: "ds-fabrica", "aria-labelledby": "ds-fab-t" },
    el("div", { class: "ds-fab-topo" }, el("h2", { id: "ds-fab-t", text: "Fábrica de Conteúdo" }), el("button", { type: "button", class: "ds-bt", text: "Fechar", onclick: () => dlg.close() })),
    contador,
    el("div", { class: "ds-fab-form" }, lCat, lQtd, lModo, gerar),
    el("p", { class: "ds-nota", text: "A IA recebe apenas os temas que já existem no acervo. Nenhum dado de membro é enviado." }),
    aviso,
    fila
  );
  document.body.append(dlg);
  dlg.addEventListener("close", () => (dlg.remove(), aoFechar?.()));
  dlg.showModal();

  async function carregar() {
    const { data, error } = await getClient().from("desafios_acervo").select("*").order("created_at", { ascending: true });
    if (error) return void (contador.textContent = traduzirErro(error));
    const n = (f) => data.filter(f).length;
    contador.textContent = `Aprovados: ${n((d) => d.status === "aprovado" && d.modo_entrega === "diario")} diários · ${n((d) => d.status === "aprovado" && d.modo_entrega === "semanal")} na fila semanal · Rascunhos: ${n((d) => d.status === "rascunho")}`;
    const rascunhos = data.filter((d) => d.status === "rascunho");
    fila.replaceChildren(...(rascunhos.length ? rascunhos.map((d) => revisao(d, carregar)) : [el("p", { class: "ds-vazio", text: "Nenhum rascunho na fila." })]));
  }

  gerar.addEventListener("click", async () => {
    gerar.disabled = true;
    aviso.textContent = "Gerando… pode levar um ou dois minutos.";
    const { data, error } = await getClient().functions.invoke("gerar-lote-desafios", { body: { quantidade: Number(qtd.value), categoria: cat.value, modo_entrega: modo.value } });
    gerar.disabled = false;
    if (error) {
      const corpo = await error.context?.json?.().catch(() => null);
      aviso.textContent = ERROS[corpo?.error] || "Não deu para gerar agora. Tente de novo em instantes.";
      return;
    }
    const partes = [`${data.criados} rascunhos criados.`];
    if (data.sem_busca) partes.push(`${data.sem_busca} saíram sem a busca do Google: confira e cole a fonte antes de aprovar.`);
    if (data.falhas) partes.push(`${data.falhas} não passaram na conferência.`);
    if (data.limite) partes.push(ERROS.limite);
    aviso.textContent = partes.join(" ");
    carregar();
  });
  carregar();
}

function revisao(d, recarregar) {
  const det = el("details", { class: "ds-rascunho" });
  det.append(el("summary", {}, el("b", { text: d.titulo_curto }), el("span", { text: `${CATEGORIAS[d.categoria]} · ${d.tipo.replace("_", " ")}${d.revelacao?.verificar ? " · conferir fonte" : ""}` })));
  det.addEventListener("toggle", () => det.open && !det.dataset.ok && montar(), false);

  function montar() {
    det.dataset.ok = "1";
    const x = structuredClone(d);
    x.revelacao ||= {};
    const campo = (rotulo, valor, aoMudar, { linhas = 0, tipo = "text" } = {}) => {
      const i = linhas ? el("textarea", { rows: linhas }) : el("input", { type: tipo, step: tipo === "number" ? "any" : null });
      i.value = valor ?? "";
      i.addEventListener("input", () => aoMudar(i.value));
      return el("label", { class: "ds-campo" }, el("span", { text: rotulo }), i);
    };
    const escolha = (rotulo, valor, opcoes, aoMudar) => {
      const s = el("select", {}, ...opcoes.map(([v, t]) => el("option", { value: v, text: t })));
      s.value = valor;
      s.addEventListener("change", () => aoMudar(s.value));
      return el("label", { class: "ds-campo" }, el("span", { text: rotulo }), s);
    };
    const previa = el("div", { class: "ds-card-previa" });
    let timer = 0;
    const pintar = async () => {
      try {
        previa.replaceChildren(await gerarCanvasDesafio(x.card_texto));
      } catch (_) {
        previa.replaceChildren(el("p", { class: "ds-nota", text: "Não deu para gerar o card agora. Tente de novo em instantes." }));
      }
    };
    const tamanho = (t) => [...t.trim()].length; // conta como o banco: um emoji simples vale 1
    const conta = (t) => `${tamanho(t)} caracteres (de 90 a 210) · ${umEmoji(t) ? "1 emoji, certo" : "falta deixar 1 emoji só, no começo ou no fim"}`;
    const contaCard = el("small", { class: "ds-nota", text: conta(x.card_texto) });
    const aviso = el("p", { class: "ds-nota", role: "status" });
    const campos = [
      campo("Título", x.titulo_curto, (v) => (x.titulo_curto = v)),
      campo("Enunciado", x.enunciado, (v) => (x.enunciado = v), { linhas: 4 }),
    ];
    (x.etapas || []).forEach((etapa, i) => {
      if (x.tipo === "duplo_padrao") campos.push(campo(`Cena ${i + 1}`, etapa.texto, (v) => (etapa.texto = v), { linhas: 3 }));
      for (const o of etapa.opcoes || []) {
        campos.push(campo(`${x.tipo === "duplo_padrao" ? `Cena ${i + 1}, ` : ""}opção ${o.id.toUpperCase()}`, o.texto, (v) => (o.texto = v)));
        if (x.tipo === "dilema") campos.push(campo(`O que a opção ${o.id.toUpperCase()} revela`, x.revelacao.por_escolha?.[o.id], (v) => ((x.revelacao.por_escolha ||= {})[o.id] = v), { linhas: 3 }));
      }
    });
    if (x.tipo === "pegadinha") campos.push(escolha("Resposta certa", x.revelacao.correta, (x.etapas[0]?.opcoes || []).map((o) => [o.id, o.id.toUpperCase()]), (v) => (x.revelacao.correta = v)));
    if (x.tipo === "estimativa")
      for (const [k, t] of [["valor_real", "Valor real"], ["tolerancia", "Tolerância"], ["min", "Mínimo"], ["max", "Máximo"]]) campos.push(campo(t, x.config_estimativa[k], (v) => (x.config_estimativa[k] = v === "" ? null : Number(v)), { tipo: "number" }));
    const abrir = el("a", { target: "_blank", rel: "noopener noreferrer", text: "Abrir a fonte" });
    const ligar = () => {
      const u = linkHttps(x.revelacao.fonte_url);
      abrir.hidden = !u;
      if (u) abrir.href = u;
    };
    ligar();
    const semana = campo("Semana (ex.: " + semanaRef() + ")", x.semana_ref, (v) => (x.semana_ref = v.trim() || null));
    semana.hidden = x.modo_entrega !== "semanal";
    campos.push(
      campo("Conceito", x.revelacao.conceito, (v) => (x.revelacao.conceito = v)),
      campo("Explicação", x.revelacao.explicacao, (v) => (x.revelacao.explicacao = v), { linhas: 3 }),
      campo("Autor ou referência", x.revelacao.autor_ref, (v) => (x.revelacao.autor_ref = v)),
      campo("Link da fonte (https://)", x.revelacao.fonte_url, (v) => ((x.revelacao.fonte_url = v.trim() || null), ligar())),
      abrir,
      campo("Texto do card", x.card_texto, (v) => {
        x.card_texto = v;
        contaCard.textContent = conta(v);
        clearTimeout(timer);
        timer = setTimeout(pintar, 400);
      }, { linhas: 3 }),
      contaCard,
      previa,
      escolha("Entrega", x.modo_entrega, [["diario", "Diário"], ["semanal", "Semanal"]], (v) => {
        x.modo_entrega = v;
        semana.hidden = v !== "semanal";
        if (v === "semanal" && !x.semana_ref) semana.querySelector("input").value = x.semana_ref = semanaRef();
      }),
      semana
    );

    async function gravar(status, bt) {
      if (status === "aprovado") {
        x.card_texto = x.card_texto.trim();
        if (tamanho(x.card_texto) < 90 || tamanho(x.card_texto) > 210) return void (aviso.textContent = "O texto do card precisa ter de 90 a 210 caracteres.");
        if (!umEmoji(x.card_texto)) return void (aviso.textContent = "O texto do card precisa ter exatamente 1 emoji, no começo ou no fim.");
        if (FACTUAIS.includes(x.categoria) && !linkHttps(x.revelacao.fonte_url)) return void (aviso.textContent = "Item factual: cole o link da fonte (https://) depois de conferir.");
        if (x.modo_entrega === "semanal" && !/^\d{4}-W\d{2}$/.test(x.semana_ref || "")) return void (aviso.textContent = `Preencha a semana, por exemplo ${semanaRef()}.`);
        if (x.tipo === "estimativa" && !["valor_real", "tolerancia", "min", "max"].every((k) => Number.isFinite(x.config_estimativa[k]))) return void (aviso.textContent = "Preencha os números da estimativa.");
      }
      bt.disabled = true;
      delete x.revelacao.verificar;
      const { error } = await getClient()
        .from("desafios_acervo")
        .update({ status, titulo_curto: x.titulo_curto, enunciado: x.enunciado, etapas: x.etapas, config_estimativa: x.config_estimativa, revelacao: x.revelacao, card_texto: x.card_texto, modo_entrega: x.modo_entrega, semana_ref: x.modo_entrega === "semanal" ? x.semana_ref : null })
        .eq("id", x.id);
      bt.disabled = false;
      if (error) return void (aviso.textContent = traduzirErro(error));
      recarregar();
    }
    const aprovar = el("button", { type: "button", class: "ds-bt ds-bt-forte", text: "Aprovar", onclick: () => gravar("aprovado", aprovar) });
    let confirmar = false;
    const descartar = el("button", {
      type: "button",
      class: "ds-bt",
      text: "Descartar",
      onclick: async () => {
        if (!confirmar) return void ((confirmar = true), (descartar.textContent = "Toque de novo para apagar"));
        const { error } = await getClient().from("desafios_acervo").delete().eq("id", x.id);
        if (error) return void (aviso.textContent = traduzirErro(error));
        recarregar();
      },
    });
    det.append(el("div", { class: "ds-form" }, ...campos, aviso, el("div", { class: "ds-acoes" }, aprovar, descartar)));
    pintar();
  }
  return det;
}
