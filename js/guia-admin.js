// Guias (só admin): cola o JSON de um livro, confere, vê a prévia e salva como rascunho ou publica.
// A proteção REAL é a RLS de public.conteudos (cc_conteudos_admin); aqui só se organiza a tela.
import { getClient, getState, traduzirErro } from "./auth.js";
import { el } from "./desafios-comum.js";
import { conferirGuia, linhaDoGuia } from "./guia-esquema.js";
import { somAcao, somConquista } from "./ui-sons.js";

const MODELO = new URL("../data/guia-modelo.json", import.meta.url).href;
export async function guiaModelo() {
  const r = await fetch(MODELO);
  if (!r.ok) throw new Error("modelo indisponível");
  return r.json();
}

/**
 * @param {object} o
 * @param {object[]} o.guias                    guias do motor já cadastrados ({slug, titulo, publicado})
 * @param {(guia:object) => void} o.previa      abre o leitor sem gravar nada
 * @param {() => void} o.aoMudar                recarrega a lista da Biblioteca
 */
export function abrirGuiaAdmin({ guias, previa, aoMudar }) {
  if (getState().role !== "admin") return;
  const existentes = new Map(guias.map((g) => [g.slug, g]));
  const area = el("textarea", { rows: "12", spellcheck: "false", autocapitalize: "off", autocomplete: "off", placeholder: '{ "versao": 1, "slug": "guia-…" }' });
  const arquivo = el("input", { type: "file", accept: ".json,application/json" });
  const escolha = el("select", {}, el("option", { value: "", text: "Guia novo" }), ...guias.map((g) => el("option", { value: g.slug, text: `${g.titulo}${g.publicado ? "" : " (rascunho)"}` })));
  const saida = el("div", { class: "ga-saida", role: "status" });
  const dizer = (...nos) => saida.replaceChildren(...nos);
  const nota = (t) => el("p", { class: "ds-nota", text: t });

  function ler() {
    let guia;
    try {
      guia = JSON.parse(area.value.replace(/^\uFEFF/, ""));
    } catch (e) {
      dizer(nota(`O JSON não abre: ${e.message}`));
      return null;
    }
    const erros = conferirGuia(guia);
    if (!erros.length) return guia;
    dizer(
      nota(`${erros.length} ${erros.length === 1 ? "ponto" : "pontos"} para corrigir:`),
      el("ul", { class: "ga-erros" }, ...erros.slice(0, 30).map((x) => el("li", {}, el("code", { text: x.caminho }), ` ${x.aviso}`))),
      erros.length > 30 ? nota(`E mais ${erros.length - 30}.`) : ""
    );
    return null;
  }

  let confirmar = null; // slug esperando o segundo toque
  async function salvar(publicado) {
    const guia = ler();
    if (!guia) return;
    const atual = existentes.get(guia.slug);
    const editando = escolha.value === guia.slug;
    const pedido = `${guia.slug}|${publicado}`;
    if (atual && (!editando || atual.publicado) && confirmar !== pedido) {
      confirmar = pedido;
      const aviso = !atual.publicado
        ? "Já existe um rascunho com este slug, e ele será trocado."
        : publicado
          ? "Este guia já está no ar. Publicar troca o texto que os membros veem."
          : "Este guia está publicado. Salvar como rascunho tira ele da Biblioteca dos membros.";
      return dizer(nota(`${aviso} Toque de novo para confirmar.`));
    }
    confirmar = null;
    botoes.forEach((b) => (b.disabled = true));
    dizer(nota("Salvando…"));
    const { error } = await getClient().from("conteudos").upsert(linhaDoGuia(guia, publicado), { onConflict: "slug" });
    botoes.forEach((b) => (b.disabled = false));
    if (error) return dizer(nota(`Não deu para salvar. ${traduzirErro(error)}`));
    existentes.set(guia.slug, { slug: guia.slug, titulo: guia.titulo, publicado });
    if (![...escolha.options].some((x) => x.value === guia.slug)) escolha.append(el("option", { value: guia.slug, text: guia.titulo }));
    escolha.value = guia.slug;
    somConquista();
    dizer(nota(publicado ? "Publicado. O guia já aparece para todas as turmas." : "Rascunho salvo. Só a administração vê."));
    aoMudar();
  }

  escolha.addEventListener("change", async () => {
    confirmar = null;
    if (!escolha.value) return void ((area.value = ""), dizer());
    dizer(nota("Carregando…"));
    const { data, error } = await getClient().from("conteudos").select("guia:conteudo_json->guia").eq("slug", escolha.value).maybeSingle();
    if (error || !data?.guia) return dizer(nota(error ? traduzirErro(error) : "Este guia não tem JSON."));
    area.value = JSON.stringify(data.guia, null, 2);
    dizer();
  });
  arquivo.addEventListener("change", async () => {
    const f = arquivo.files?.[0];
    if (!f) return;
    area.value = await f.text();
    arquivo.value = "";
    if (ler()) dizer(nota("JSON certo. Veja a prévia ou salve."));
  });

  const bt = (texto, fazer, forte = false) => el("button", { type: "button", class: `ds-bt${forte ? " ds-bt-forte" : ""}`, text: texto, onclick: () => (somAcao(), fazer()) });
  const botoes = [
    bt("Conferir", () => ler() && dizer(nota("JSON certo. Veja a prévia ou salve."))),
    bt("Ver prévia", () => {
      const g = ler();
      if (g) dizer(), previa(g);
    }),
    bt("Salvar rascunho", () => salvar(false)),
    bt("Publicar", () => salvar(true), true),
  ];
  const dlg = el(
    "dialog",
    { class: "ds-fabrica ga-admin", "aria-labelledby": "ga-admin-t" },
    el("div", { class: "ds-fab-topo" }, el("h2", { id: "ga-admin-t", text: "Guias" }), el("button", { type: "button", class: "ds-bt", text: "Fechar", onclick: () => dlg.close() })),
    el("label", { class: "ds-campo" }, "Editar", escolha),
    el("label", { class: "ds-campo" }, "Abrir um arquivo .json", arquivo),
    el("label", { class: "ds-campo" }, "Ou cole o JSON", area),
    bt("Preencher com o modelo", async () => {
      if (area.value.trim() && confirmar !== "modelo") return (confirmar = "modelo"), dizer(nota("Isso troca o que está na caixa. Toque de novo para confirmar."));
      confirmar = null;
      try {
        area.value = JSON.stringify(await guiaModelo(), null, 2);
        escolha.value = "";
        dizer(nota("Modelo pronto para preencher. Troque o slug antes de salvar."));
      } catch (_) {
        dizer(nota("Não deu para abrir o modelo agora."));
      }
    }),
    saida,
    el("div", { class: "ds-acoes" }, ...botoes)
  );
  area.addEventListener("input", () => (confirmar = null));
  dlg.addEventListener("close", () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}
