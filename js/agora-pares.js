// Dois trilhos horizontais que andam juntos (Ágora): o carrossel de filósofos e o pager de membros.
// Regra que evita o vaivém: só um manda por vez. Quem a pessoa tocou (ou rolou) é o líder; o outro só obedece,
// e as rolagens dele são ignoradas até os dois pararem. Tocar no outro no meio do caminho troca o líder na hora.

const PARADO_MS = 130; // sem rolagem por este tempo = encaixou
const FOLGA = 3; // px

/**
 * topo e pager têm o mesmo número de filhos, um por posição, com scroll-snap centralizado.
 * aoMudar(i): a posição mais próxima do centro mudou (pode acontecer com o dedo ainda na tela).
 * aoEncaixar(i): os dois pararam nesta posição.
 */
export function parear(topo, pager, { aoMudar, aoEncaixar, aoRolar, calmo }) {
  let lider = null;
  let indice = 0;
  let destino = null; // rolagem pedida pelo código: as posições do caminho não contam
  let dedo = false;
  let relogio = 0;
  let esperas = 0;
  const outro = (t) => (t === topo ? pager : topo);
  const alvo = (t, i) => {
    const f = t.children[i];
    return Math.max(0, Math.min(t.scrollWidth - t.clientWidth, f.offsetLeft + f.offsetWidth / 2 - t.clientWidth / 2));
  };
  const chegou = (t) => Math.abs(t.scrollLeft - alvo(t, indice)) <= FOLGA;
  const levar = (t, i, suave) => t.scrollTo({ left: alvo(t, i), behavior: suave && !calmo() ? "smooth" : "instant" });
  function maisPerto(t) {
    let melhor = 0;
    let menor = Infinity;
    for (let i = 0; i < t.children.length; i++) {
      const d = Math.abs(t.scrollLeft - alvo(t, i));
      if (d < menor) [menor, melhor] = [d, i];
    }
    return melhor;
  }
  function vigiar() {
    clearTimeout(relogio);
    relogio = setTimeout(conferir, PARADO_MS);
  }
  function conferir() {
    if (dedo) return; // o fim do toque chama de novo
    // O líder pode estar parado sob o dedo, entre duas posições: espera, sem puxar.
    if (lider && !chegou(lider) && esperas++ < 12) return vigiar();
    esperas = 0;
    for (const t of [topo, pager]) if (!chegou(t)) levar(t, indice, false);
    lider = destino = null;
    aoRolar(false);
    aoEncaixar(indice);
  }
  function rolou(t) {
    if (!t.clientWidth) return; // escondido
    lider ||= t;
    vigiar();
    if (t !== lider) return;
    esperas = 0;
    aoRolar(true);
    if (destino !== null) return;
    const i = maisPerto(t);
    if (i === indice) return;
    indice = i;
    aoMudar(i);
    levar(outro(t), i, true);
  }
  const assumir = (t) => {
    lider = t;
    destino = null;
  };
  for (const t of [topo, pager]) {
    t.addEventListener("scroll", () => rolou(t), { passive: true });
    t.addEventListener("touchstart", () => (assumir(t), (dedo = true)), { passive: true });
    for (const ev of ["touchend", "touchcancel"]) t.addEventListener(ev, () => ((dedo = false), vigiar()), { passive: true });
    t.addEventListener("wheel", (e) => Math.abs(e.deltaX) > Math.abs(e.deltaY) && lider !== t && assumir(t), { passive: true });
  }
  // Girar o aparelho ou mudar a janela: realinha sem animar.
  let largura = 0;
  new ResizeObserver(() => {
    if (!topo.clientWidth || topo.clientWidth === largura) return;
    largura = topo.clientWidth;
    levar(topo, indice, false);
    levar(pager, indice, false);
  }).observe(topo);

  return {
    get indice() {
      return indice;
    },
    ir(i, suave = true) {
      if (i < 0 || i >= topo.children.length) return;
      const perto = suave && Math.abs(i - indice) <= 2;
      const mudou = i !== indice;
      lider = topo;
      destino = i;
      indice = i;
      if (mudou || !suave) aoMudar(i);
      levar(topo, i, perto);
      levar(pager, i, perto);
      vigiar();
    },
  };
}
