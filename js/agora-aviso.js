// Retorno das ações da Ágora: texto na própria tela (verde, vermelho ou âmbar) e aviso flutuante com "Desfazer".

import { somErro } from "./agora-sons.js";

/** Escreve num .ag-status. tipo: "ok" | "erro" | "" (informação). O erro também toca o som de erro. */
export function dizer(no, texto, tipo = "") {
  no.textContent = texto || "";
  no.className = `ag-status${tipo ? ` ${tipo}` : ""}`;
  if (tipo === "erro" && texto) somErro();
}

let atual = null; // só um aviso por vez
function sair() {
  const a = atual;
  atual = null;
  if (!a) return;
  clearTimeout(a.relogio);
  a.no.remove();
  a.aoSair?.();
}
/** Fecha o aviso que mora dentro de `no` (e conclui o que esperava o "Desfazer"). Os de fora continuam. */
export const fecharAvisoDe = (no) => atual && no.contains(atual.no) && sair();

/**
 * toast("Foto removida.", { acao: "Desfazer", aoAgir, aoSair, ms })
 * aoSair roda quando o aviso termina sem a pessoa tocar na ação.
 */
export function toast(texto, { tipo = "ok", acao = "", aoAgir = null, aoSair = null, ms = acao ? 4000 : 3000 } = {}) {
  sair();
  const no = document.createElement("div");
  no.className = `ag-toast ${tipo}`;
  no.setAttribute("role", tipo === "erro" ? "alert" : "status");
  no.append(Object.assign(document.createElement("span"), { textContent: texto }));
  if (acao) {
    const b = Object.assign(document.createElement("button"), { type: "button", textContent: acao });
    b.addEventListener("click", () => {
      if (!atual || atual.no !== no) return;
      clearTimeout(atual.relogio);
      atual = null;
      no.remove();
      aoAgir?.();
    });
    no.append(b);
  }
  // Com uma folha aberta, o resto da página fica inerte: o aviso precisa morar dentro dela.
  const abertas = document.querySelectorAll("dialog[open]");
  (abertas[abertas.length - 1] || document.body).append(no);
  if (abertas.length) no.classList.add("na-folha");
  if (tipo === "erro") somErro();
  atual = { no, aoSair, relogio: setTimeout(sair, ms) };
}

addEventListener("pagehide", sair);
document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && sair());
