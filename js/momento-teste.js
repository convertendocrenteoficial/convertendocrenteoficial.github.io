// Painel de teste dos Momentos do Filósofo: meu-perfil.html?teste_momento=1, só admin (js/meu-perfil.js decide se baixa).
// Gera de verdade, com forcar_teste: não usa a cota nem o cache, e o servidor confere o papel de admin de novo.

import { CCMET, LENTES } from "./perfil-dados.js";
import { balaoMomento, calarFilosofo, mensagemDeErro, pedirMomento } from "./momento-filosofo.js";

const EXEMPLO = "Eu achava que quem discorda de mim só não tinha estudado o assunto. Pensando bem, eu também nunca li o melhor argumento do outro lado.";

function no(tag, props = {}, ...filhos) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...filhos);
  return n;
}
const seletor = (rotulo, opcoes) => {
  const s = no("select", {}, ...opcoes.map(([v, t]) => no("option", { value: v, textContent: t })));
  return { s, l: no("label", {}, rotulo, s) };
};

export function iniciarTesteMomento() {
  const fil = seletor("Filósofo", LENTES.map((l) => [l.slug, l.nome]));
  const gat = seletor("Gatilho", [["anamnese", "Anamnese"], ["contraponto", "Contraponto"], ["debate", "Debate"], ["expedicao", "Expedição"]]);
  const dir = seletor("Direção", [["frente", "Confiança à frente"], ["rigor", "Cautela maior"], ["alinhada", "Alinhada"]]);
  const foco = seletor("Critério", CCMET.map((c) => [c.k, c.t]));
  const area = no("textarea", { rows: 4, maxLength: 2000, value: EXEMPLO });
  const campo = no("label", { className: "larga", hidden: true }, "Resposta de exemplo (vai para o Gemini)", area);
  const gerar = no("button", { type: "button", className: "an-btn", textContent: "Gerar agora (Texto + Voz + Meme)" });
  const msg = no("p", { className: "mf-aviso" });
  msg.setAttribute("role", "status");
  const lugar = no("div");
  const json = no("pre");
  const inspetor = no("details", { hidden: true }, no("summary", { textContent: "JSON retornado" }), json);

  const trocar = () => {
    const cp = gat.s.value === "contraponto";
    campo.hidden = !cp;
    dir.l.hidden = foco.l.hidden = cp || gat.s.value === "expedicao";
  };
  gat.s.addEventListener("change", trocar);

  gerar.addEventListener("click", async () => {
    calarFilosofo();
    gerar.disabled = true;
    msg.textContent = "Gerando…";
    const ini = performance.now();
    const seg = () => `${((performance.now() - ini) / 1000).toFixed(1)} s`;
    try {
      const m = await pedirMomento({ gatilho: gat.s.value, filosofo: fil.s.value, tipo: dir.s.value, foco: foco.s.value, texto: area.value, forcar_teste: true });
      msg.textContent = `Pronto em ${seg()} · fala com ${m.fala_audio.length} caracteres · áudio de ${m.duracao_seg ?? "?"} s`;
      lugar.replaceChildren(balaoMomento(m, { origem: "teste" }).caixa);
      json.textContent = JSON.stringify(m, null, 2);
      inspetor.hidden = false;
    } catch (e) {
      msg.textContent = `${mensagemDeErro(e?.codigo)} (${e?.codigo || "sem resposta"}, ${seg()})`;
    }
    gerar.disabled = false;
  });

  document.querySelector("main")?.prepend(
    no("details", { className: "mf-teste", open: true }, no("summary", { textContent: "Teste dos Momentos do Filósofo (só admin)" }), no("div", { className: "mf-grade" }, fil.l, gat.l, dir.l, foco.l, campo), gerar, msg, lugar, inspetor)
  );
  trocar();
}
