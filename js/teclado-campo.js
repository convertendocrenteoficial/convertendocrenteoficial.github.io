// Campo de resposta sempre visível acima do teclado do celular (Contraponto, Expedições e Atrito do dia).
// No iPhone o teclado não reduz a altura da página, só a do visualViewport: a conta usa a área visível.

import { calmo } from "./perfil-dados.js";

const RESPIRO = 12;
const ESPERA_GAVETA = 450; // a gaveta abre em 420 ms (.pf-ac-painel, em perfil.css)

function areaVisivel() {
  const vv = window.visualViewport;
  const altura = document.documentElement.clientHeight;
  let topo = vv ? vv.offsetTop : 0;
  let base = vv ? vv.offsetTop + vv.height : altura;
  // Abas grudadas no topo e barra do app embaixo (que o teclado cobre quando está aberto).
  const abas = document.querySelector(".pf-abas-wrap");
  if (abas) topo = Math.max(topo, (parseFloat(getComputedStyle(abas).top) || 0) + abas.offsetHeight);
  const barra = document.querySelector(".app-tabs")?.getBoundingClientRect();
  if (barra?.height && barra.top > altura / 2) base = Math.min(base, barra.top);
  return { topo: topo + RESPIRO, base: base - RESPIRO };
}

let folga = 0; // espaço extra no fim da página enquanto o teclado está aberto
let tirando = 0;
// Espera o toque terminar: se a página encolhesse já no blur, o botão Salvar sairia de baixo do dedo.
function tirarFolga() {
  tirando = setTimeout(() => {
    folga = 0;
    document.body.style.paddingBottom = "";
  }, 500);
}

/** Rola só o necessário para o campo e o botão de salvar caberem na área visível. O campo tem prioridade. */
function enquadrar(campo, botao) {
  const { topo, base } = areaVisivel();
  const inicio = campo.getBoundingClientRect().top;
  const fim = botao.getBoundingClientRect().bottom;
  let dy = 0;
  if (inicio < topo) dy = inicio - topo;
  else if (fim > base) dy = Math.min(fim - base, inicio - topo);
  // Campo no fim da página (Expedições): sem esta folga não haveria para onde rolar.
  const resta = document.documentElement.scrollHeight - document.documentElement.clientHeight - window.scrollY;
  if (dy > resta) {
    folga += Math.ceil(dy - resta);
    document.body.style.paddingBottom = `calc(${folga}px + 84px + env(safe-area-inset-bottom,0px))`;
  }
  if (Math.abs(dy) > 1) window.scrollBy({ top: dy, behavior: calmo() ? "auto" : "smooth" });
}

/** Liga o ajuste ao foco do campo e desliga tudo quando ele perde o foco. */
export function manterAcimaDoTeclado(campo, botao) {
  let desligar = null;
  campo.addEventListener("focus", () => {
    desligar?.();
    clearTimeout(tirando);
    const vv = window.visualViewport;
    let altura = vv?.height || 0;
    let pronto = false;
    let espera = 0;
    const agendar = (ms) => {
      clearTimeout(espera);
      espera = setTimeout(() => {
        pronto = true;
        enquadrar(campo, botao);
      }, ms);
    };
    const mudou = () => {
      // Só o teclado mexe tanto na altura: a barra do Safari, que some ao rolar, não puxa a página de volta.
      const encolheu = altura - vv.height > 80;
      if (encolheu || vv.height > altura) altura = vv.height;
      if (encolheu && pronto) agendar(80);
    };
    vv?.addEventListener("resize", mudou);
    agendar(ESPERA_GAVETA);
    desligar = () => {
      clearTimeout(espera);
      vv?.removeEventListener("resize", mudou);
      desligar = null;
      if (folga) tirarFolga();
    };
  });
  campo.addEventListener("blur", () => desligar?.());
}
