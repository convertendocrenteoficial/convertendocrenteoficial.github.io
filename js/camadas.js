// Camadas por cima da página (leitor, desafio relacionado, gavetas). Cada uma vale um passo no histórico:
// o gesto de voltar do iPhone e o botão voltar do Android fecham a de cima, sem sair da página.
const pilha = [];

/** Abre um passo no histórico. Devolve a função que o desfaz quando a camada fecha por um botão. */
export function abrirCamada(fechar) {
  const camada = { fechar };
  pilha.push(camada);
  history.pushState({ ccCamada: pilha.length }, "");
  return () => {
    const i = pilha.indexOf(camada);
    if (i < 0) return; // já saiu pelo gesto de voltar
    const n = pilha.length - i;
    pilha.length = i;
    history.go(-n);
  };
}
export const camadasAbertas = () => pilha.length;

// Página recarregada com uma camada aberta: nada reabre sozinho, e o passo antigo deixa de valer.
if (history.state?.ccCamada) history.replaceState(null, "");

addEventListener("popstate", (e) => {
  const altura = e.state?.ccCamada || 0;
  while (pilha.length > altura) pilha.pop().fechar();
});
