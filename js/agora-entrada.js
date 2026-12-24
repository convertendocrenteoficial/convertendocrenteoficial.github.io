// Ágora: "Meu Card" em 2 níveis. Entrada rápida (3 campos) e, só quando a pessoa vai puxar conversa,
// o pedido do que falta. O banco recalcula o nível; a conta daqui serve para mostrar o que falta.

import { CANAIS, FRASES, NIVEIS, REFERENCIAS, UFS, api, el, mensagemErro } from "./agora-dados.js";
import { abrirFolha, abrirMeuCard, abrirEditorCompleto, mudou, reativar, campoTexto, contador, limparContato, rotulo } from "./agora-card.js";
import { editorFotos } from "./agora-fotos.js";
import { somEnvio } from "./agora-sons.js";
import { dizer } from "./agora-aviso.js";

const tem = (v) => Boolean(String(v || "").trim());
const CAMPOS = ["area", "profissao", "formacao", "cidade", "uf", "posso_ajudar", "buscando", "frase_tipo", "frase", "referencia_tipo", "referencia",
  "aberturas", "whatsapp", "instagram", "linkedin", "whatsapp_nivel", "instagram_nivel", "linkedin_nivel", "is_visible"];
// Salvar troca o card inteiro: parte sempre do que já está guardado.
const completo = (card) => Object.fromEntries(CAMPOS.filter((k) => card?.[k] != null).map((k) => [k, card[k]]));

export function faltas({ card: c = {}, perfil }) {
  return {
    area: !(tem(c.area) || tem(c.profissao)),
    cidade: !tem(c.cidade),
    frase: !tem(c.frase),
    troca: !(tem(c.posso_ajudar) || tem(c.buscando)),
    ponte: !(tem(c.referencia) || c.featured_track || c.avatar_path || c.gallery_photos?.length || (!c.avatar_oculto && perfil?.avatar)),
    contato: !Object.keys(CANAIS).some((k) => c[k] && c[`${k}_nivel`] !== "hidden"),
  };
}
export const nivel = (d) => (Object.values(faltas(d)).some(Boolean) ? 1 : 2);

/** "Brasília/DF", "Brasília - DF" ou "Brasília, DF". null = não entendi. */
export function lerCidade(v) {
  const m = String(v || "").trim().match(/^(.*?)\s*[/,–-]\s*([A-Za-z]{2})$/);
  const uf = m?.[2].toUpperCase();
  return m && m[1] && UFS.includes(uf) ? { cidade: m[1], uf } : null;
}

const campoLinha = (max, valor = "", extra = {}) => {
  const i = el("input", { type: "text", maxlength: String(max), ...extra });
  i.value = valor;
  return i;
};
function formulario(status, rotuloBotao, enviar) {
  const botao = el("button", { class: "ag-bt", text: rotuloBotao });
  return { botao, montar: (filhos, depoisDoBotao = []) => el("form", {
    class: "ag-entrada",
    onSubmit: async (e) => {
      e.preventDefault();
      botao.disabled = true;
      dizer(status, "");
      try {
        await enviar();
      } catch (err) {
        dizer(status, mensagemErro(err), "erro");
      } finally {
        botao.disabled = false;
      }
    },
  }, ...filhos, status, botao, ...depoisDoBotao) };
}
const PRIVACIDADE = () => el("p", { class: "ag-nota" }, "Membros com acesso aprovado veem o seu card. A administração também vê os contatos que não estiverem ocultos. ", el("a", { href: "privacidade.html#t-agora", text: "Privacidade" }));

/* ---------- Nível 1: três campos e a pessoa está dentro ---------- */
export function entradaRapida(depois) {
  const status = el("p", { class: "ag-status", role: "status" });
  const area = campoLinha(80, "", { autocomplete: "organization-title", placeholder: "Ex.: enfermeira, estudante de direito" });
  const onde = campoLinha(90, "", { autocomplete: "off", placeholder: "Brasília/DF" });
  const frase = campoTexto(140, 2);
  const f = formulario(status, "Entrar na Ágora", async () => {
    const lugar = lerCidade(onde.value);
    if (!area.value.trim()) return area.focus();
    if (!lugar) {
      dizer(status, "Use o formato Cidade/UF, como Brasília/DF.", "erro");
      return onde.focus();
    }
    if (!frase.value.trim()) return frase.focus();
    await api.salvar({ profissao: area.value.trim(), ...lugar, frase_tipo: "digerindo", frase: frase.value.trim(), is_visible: true });
    somEnvio();
    mudou();
    if (depois) return depois();
    abrirFolha("Você está na Ágora",
      el("p", { class: "ag-texto", text: "O seu card já está no ar. Você pode explorar, marcar Afinidade e deixar indicações." }),
      el("button", { type: "button", class: "ag-bt-2", text: "Completar o card", onClick: abrirMeuCard }));
  });
  abrirFolha("Entrar na Ágora",
    el("p", { class: "ag-texto", text: "Três respostas. Nome e filósofo vêm do seu perfil." }),
    f.montar([rotulo("Área / o que você faz", area), rotulo("Cidade / UF", onde), rotulo(FRASES.digerindo, frase), contador(frase), PRIVACIDADE()]),
    el("button", { type: "button", class: "ag-link", text: "Prefiro preencher o card completo", onClick: () => abrirEditorCompleto() }));
}

/* ---------- Nível 2: só o que falta ---------- */
function completar(dados, depois) {
  const falta = faltas(dados);
  const c = dados.card;
  const status = el("p", { class: "ag-status", role: "status" });
  const itens = [];
  const ler = [];
  if (falta.area) {
    const i = campoLinha(80);
    itens.push(rotulo("Área / o que você faz", i));
    ler.push((d) => (d.profissao = i.value.trim()));
  }
  if (falta.cidade) {
    const i = campoLinha(90, "", { placeholder: "Brasília/DF" });
    itens.push(rotulo("Cidade / UF", i));
    ler.push((d) => {
      const lugar = lerCidade(i.value);
      if (i.value.trim() && !lugar) return { campo: i, erro: "Use o formato Cidade/UF, como Brasília/DF." };
      Object.assign(d, lugar || {});
    });
  }
  if (falta.frase) {
    const i = campoTexto(140, 2);
    itens.push(rotulo(FRASES.digerindo, i));
    ler.push((d) => (d.frase = i.value.trim()));
  }
  if (falta.troca) {
    const ajuda = campoTexto(200, 2);
    const busca = campoTexto(200, 2);
    itens.push(el("fieldset", { class: "ag-grupo" }, el("legend", { text: "Troca (preencha pelo menos um)" }), rotulo("Posso ajudar / trocar sobre", ajuda), rotulo("Tô buscando", busca)));
    ler.push((d) => Object.assign(d, { posso_ajudar: ajuda.value.trim() || null, buscando: busca.value.trim() || null }));
  }
  let fotos = [];
  if (falta.ponte) {
    const tipo = el("select", {}, Object.entries(REFERENCIAS).map(([v, t]) => el("option", { value: v, text: t })));
    const ref = campoLinha(120);
    itens.push(el("fieldset", { class: "ag-grupo" }, el("legend", { text: "Uma referência sua" }),
      el("div", { class: "ag-dupla inversa" }, rotulo("Tipo", tipo), rotulo("Livro, música ou filme", ref)),
      el("p", { class: "ag-nota", text: "Ou, se preferir, envie uma foto aqui embaixo." })));
    ler.push((d) => ref.value.trim() && Object.assign(d, { referencia_tipo: tipo.value, referencia: ref.value.trim() }));
    if (dados.midia) fotos = editorFotos({ perfil: dados.perfil, card: c, aoMudarAvatar: () => {} });
  }
  let contato = null;
  if (falta.contato) {
    const canal = el("select", { "aria-label": "Canal" }, Object.entries(CANAIS).map(([v, x]) => el("option", { value: v, text: x.t })));
    const valor = campoLinha(200, "", { autocapitalize: "off", spellcheck: "false", placeholder: CANAIS.whatsapp.dica });
    const quem = el("select", { "aria-label": "Quem vê" }, Object.entries(NIVEIS).filter(([v]) => v !== "hidden").map(([v, t]) => el("option", { value: v, text: t })));
    canal.addEventListener("change", () => (valor.placeholder = CANAIS[canal.value].dica));
    contato = { canal, valor, quem };
    itens.push(el("fieldset", { class: "ag-grupo" }, el("legend", { text: "Um canal de contato" }), el("div", { class: "ag-dupla contato" }, canal, quem), valor,
      el("p", { class: "ag-nota", text: "“Canal aberto” só libera depois de Afinidade mútua ou de um fio aceito." })));
  }

  const f = formulario(status, "Salvar e continuar", async () => {
    // relê: uma foto enviada agora já mudou o card
    const atual = await api.meuCard();
    const novo = completo(atual.card);
    for (const l of ler) {
      const r = l(novo);
      if (r?.erro) {
        dizer(status, r.erro, "erro");
        return r.campo.focus();
      }
    }
    if (contato?.valor.value.trim()) {
      const k = contato.canal.value;
      const v = limparContato(k, contato.valor.value.trim());
      if (!v) {
        dizer(status, `Confira o ${CANAIS[k].t}: o formato não parece certo.`, "erro");
        return contato.valor.focus();
      }
      Object.assign(novo, { [k]: v, [`${k}_nivel`]: contato.quem.value });
    }
    const salvo = await api.salvar(novo);
    mudou();
    if (nivel(salvo) !== 2) {
      const nomes = { area: "a área", cidade: "a cidade", frase: "a frase", troca: "o que você oferece ou busca", ponte: "uma referência ou foto", contato: "um contato" };
      dizer(status, `Ainda falta: ${Object.entries(faltas(salvo)).filter(([, v]) => v).map(([k]) => nomes[k]).join(", ")}.`, "erro");
      return;
    }
    somEnvio();
    await depois();
  });
  abrirFolha("Quase lá",
    el("p", { class: "ag-texto", text: "Para puxar conversa direta, complete o seu card para a pessoa saber quem está chamando." }),
    // as fotos (opcionais) ficam acima do botão
    f.montar([...itens.filter(Boolean), ...fotos, PRIVACIDADE()]));
}

/** Roda `fazer` se o card é nível 2; senão pede o que falta e retoma depois. */
export async function comNivel2(fazer) {
  let d;
  try {
    d = await api.meuCard();
  } catch (err) {
    abrirFolha("Meu Card", el("p", { class: "ag-estado", role: "alert", text: mensagemErro(err) }));
    return;
  }
  if (!d.perfil?.anamnese) return abrirMeuCard();
  if (!d.card?.card_id) return entradaRapida(() => comNivel2(fazer));
  if (!d.card.is_visible) return reativar(d.card, () => comNivel2(fazer));
  if (nivel(d) === 2) return fazer();
  completar(d, fazer);
}
