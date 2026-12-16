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

// Botão do WhatsApp: ícone verde fixo no canto de baixo, em todas as páginas.
{
  const zap = document.createElement("a");
  zap.className = "whatsapp";
  zap.href = "https://wa.me/5561993984088";
  zap.target = "_blank";
  zap.rel = "noopener";
  zap.setAttribute("aria-label", "Conversar no WhatsApp (abre o WhatsApp)");
  zap.title = "Conversar no WhatsApp";
  zap.innerHTML = '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>';
  document.body.appendChild(zap);
}
