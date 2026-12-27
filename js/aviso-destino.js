// Aviso ao salvar: o que aconteceu, onde ficou e, num relance, o caminho até lá.
// Um ponto sai do botão tocado e pousa no ícone do destino (Cofre ou Perfil). Com o leitor aberto, a barra do app fica
// coberta: o ícone aparece na base da tela só para receber o ponto. Quem pediu menos movimento vê apenas o texto.
import { el } from "./desafios-comum.js";
import { tocar } from "./sons.js";

const calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const DESTINOS = {
  cofre: { som: "guardar", rotulo: "Cofre", icone: '<rect x="3.5" y="4" width="17" height="15" rx="2.5"/><circle cx="12" cy="11.5" r="3.4"/><path d="M12 8.1v1.7M12 13.2v1.7M8.6 11.5h1.7M13.7 11.5h1.7M7 19v1.8M17 19v1.8"/>' },
  perfil: { som: "publicar", rotulo: "Perfil", icone: '<circle cx="12" cy="8.5" r="3.6"/><path d="M5 20c.8-3.6 3.6-5.6 7-5.6s6.2 2 7 5.6"/>' },
};
let aviso = null;
let relogio = 0;

/**
 * Só chamar depois de um toque da pessoa que deu certo; nunca em ação automática.
 * @param {{destino:"cofre"|"perfil", texto:string, de:HTMLElement, acao?:{rotulo:string, fazer:Function}}} o
 */
export function avisarDestino({ destino, texto, de, acao = null }) {
  const d = DESTINOS[destino];
  tocar(d.som);
  const casa = de.closest("dialog[open]") || document.body; // acima do leitor, que cobre a página inteira
  const ponto = de.getBoundingClientRect();
  clearTimeout(relogio);
  aviso?.remove();
  aviso = el(
    "div",
    { class: "av-toast", role: "status" },
    el("p", { text: texto }),
    acao ? el("button", { type: "button", class: "av-bt", text: acao.rotulo, onclick: acao.fazer }) : null,
    el("button", { type: "button", class: "av-x", "aria-label": "Fechar aviso", text: "×", onclick: (e) => e.currentTarget.parentElement.remove() })
  );
  casa.append(aviso);
  const este = aviso;
  if (!acao) relogio = setTimeout(() => este.remove(), 7000); // com botão, fica até a pessoa decidir
  if (!calmo()) voar(casa, ponto, destino, d);
}

function voar(casa, de, destino, d) {
  const naBarra = casa === document.body ? document.querySelector(`.app-tabs a[data-destino="${destino}"] svg`) : null;
  let pouso = naBarra?.getClientRects().length ? naBarra : null;
  let passageiro = null;
  if (!pouso) {
    passageiro = el("span", { class: "av-pouso", "aria-hidden": "true" });
    passageiro.innerHTML = `<svg viewBox="0 0 24 24">${d.icone}</svg>`;
    casa.append(passageiro);
    pouso = passageiro;
  }
  const alvo = pouso.getBoundingClientRect();
  const bola = el("span", { class: "av-ponto", "aria-hidden": "true" });
  casa.append(bola);
  const x = (r) => r.left + r.width / 2 - 7;
  const y = (r) => r.top + r.height / 2 - 7;
  const meio = `translate(${(x(de) + x(alvo)) / 2}px,${Math.min(y(de), y(alvo)) + Math.abs(y(alvo) - y(de)) * 0.35}px)`;
  const voo = bola.animate(
    [
      { transform: `translate(${x(de)}px,${y(de)}px) scale(1.5)`, opacity: 0.2 },
      { transform: `${meio} scale(1.2)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${x(alvo)}px,${y(alvo)}px) scale(.7)`, opacity: 0.9 },
    ],
    { duration: 400, easing: "cubic-bezier(.45,.05,.4,1)" }
  );
  voo.onfinish = () => {
    bola.remove();
    const pulso = pouso.animate([{ transform: "scale(1)" }, { transform: "scale(1.18)" }, { transform: "scale(1)" }], { duration: 420, easing: "ease-out" });
    if (passageiro) pulso.onfinish = () => (passageiro.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, delay: 500, fill: "forwards" }).onfinish = () => passageiro.remove());
  };
}
