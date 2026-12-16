// Navegação compartilhada por todas as páginas: menu do celular, gesto de arrastar e novidades.
// Cada página carrega este arquivo no fim do <body>.
{
  const raiz = document.documentElement;
  const trilho = document.querySelector(".trilho");
  const atual = trilho && trilho.querySelector("[aria-current=page]");

  // Menu do celular: deixa a página atual no meio da faixa
  // e mostra o degradê só do lado em que ainda há ícones escondidos.
  if (trilho) {
    if (atual) trilho.scrollLeft = atual.offsetLeft - (trilho.clientWidth - atual.offsetWidth) / 2;
    const bordas = () => {
      const fim = trilho.scrollWidth - trilho.clientWidth;
      trilho.classList.toggle("no-inicio", trilho.scrollLeft <= 4);
      trilho.classList.toggle("no-fim", trilho.scrollLeft >= fim - 4);
    };
    bordas();
    trilho.addEventListener("scroll", bordas, {passive: true});
    addEventListener("resize", bordas);
  }

  // Arrastar o dedo para o lado em cima da animação leva para a página vizinha do menu.
  // O arraste precisa ser longo e bem horizontal, pra não trocar de página sem querer.
  const paginas = trilho ? [...trilho.querySelectorAll("a")].map((a) => a.getAttribute("href")).filter((h) => !/^https?:/.test(h)) : [];
  const aqui = paginas.indexOf(atual ? atual.getAttribute("href") : "");
  const chegada = sessionStorage.getItem("cc-desliza");
  if (chegada) { sessionStorage.removeItem("cc-desliza"); raiz.classList.add("chega-" + chegada); }
  const ir = (passo) => {
    const destino = paginas[aqui + passo];
    if (aqui < 0 || !destino) return;
    try { sessionStorage.setItem("cc-desliza", passo > 0 ? "direita" : "esquerda"); } catch (e) {}
    raiz.classList.add(passo > 0 ? "sai-esquerda" : "sai-direita");
    setTimeout(() => { location.href = destino; }, 220);
  };
  document.querySelectorAll(".palco, .porta-palco").forEach((area) => {
    let x0 = 0, y0 = 0, t0 = 0, ativo = false;
    area.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) { ativo = false; return; }
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); ativo = true;
    }, {passive: true});
    area.addEventListener("touchend", (e) => {
      if (!ativo) return; ativo = false;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      const longe = Math.abs(dx) > Math.min(110, innerWidth * 0.3);
      if (longe && Math.abs(dx) > Math.abs(dy) * 2.5 && Date.now() - t0 < 700) ir(dx < 0 ? 1 : -1);
    }, {passive: true});
  });
  addEventListener("pageshow", (e) => { if (e.persisted) raiz.classList.remove("sai-esquerda", "sai-direita"); });

  // Barra de baixo (celular): some ao rolar pra baixo e volta ao rolar pra cima ou perto do fim da página.
  const barra = document.querySelector(".barra");
  if (barra) {
    let ultimoY = scrollY, pedido = false;
    const atualizar = () => {
      pedido = false;
      const y = scrollY, fim = document.documentElement.scrollHeight - innerHeight - 80;
      if (Math.abs(y - ultimoY) < 8) return;
      barra.classList.toggle("recolhida", y > ultimoY && y > 200 && y < fim);
      ultimoY = y;
    };
    addEventListener("scroll", () => { if (!pedido) { pedido = true; requestAnimationFrame(atualizar); } }, {passive: true});
    barra.addEventListener("focusin", () => barra.classList.remove("recolhida"));
  }

  // Novidades: a análise mais recente de conteudos.json aparece na página inicial,
  // ganha um pontinho no menu (Conteúdos) e vira o botão de baixo na página Conteúdos.
  // Uma análise é "nova" por DIAS_NOVO dias a partir da "data" dela.
  const DIAS_NOVO = 14;
  const base = document.currentScript ? document.currentScript.src : location.href;
  fetch(new URL("conteudos.json", base), {cache: "no-cache"})
    .then((r) => r.json())
    .then((itens) => {
      const ultimo = itens.filter((i) => i.arquivo && i.data).sort((a, b) => String(b.data).localeCompare(String(a.data)))[0];
      if (!ultimo) return;
      const dias = (Date.now() - new Date(ultimo.data + "T12:00:00").getTime()) / 864e5;
      const novo = dias >= -1 && dias <= DIAS_NOVO;
      const link = new URL(ultimo.arquivo, base).href;

      if (novo) {
        document.querySelectorAll('.trilho a[href$="conteudos.html"], .menu a[href$="conteudos.html"]').forEach((a) => {
          a.classList.add("tem-novo");
          a.setAttribute("aria-label", a.textContent.trim() + " (tem análise nova)");
        });
      }

      // Página inicial: faixa logo abaixo da frase principal.
      const faixa = document.querySelector("[data-novidade]");
      if (faixa) {
        faixa.href = link;
        faixa.querySelector(".novidade-selo").textContent = novo ? "Novo" : "Mais recente";
        faixa.querySelector(".novidade-titulo").textContent = ultimo.titulo;
        faixa.hidden = false;
      }

      // Página Conteúdos: enquanto a análise é nova, o botão de baixo leva direto a ela.
      if (novo && document.querySelector("[data-serie]")) {
        const botao = document.querySelector(".barra .botao");
        if (botao) { botao.href = link; botao.textContent = "Ler a análise nova"; }
      }
    })
    .catch(() => {});
}

// App instalável (PWA): registra o Service Worker (sw.js) em todas as páginas.
if ("serviceWorker" in navigator) {
  addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
