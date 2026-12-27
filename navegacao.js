// Navegação compartilhada por todas as páginas: menu do celular, gesto de arrastar e novidades.
// Cada página carrega este arquivo no fim do <body>.

// Retorno do login (Google/e-mail) caindo numa página sem a Área de Membros (ex.: início, quando o
// Supabase usa a Site URL): leva a sessão para conteudos.html, onde ela é lida e salva.
if (!/\/conteudos\.html$/.test(location.pathname) &&
    (/[#&](access_token|error_description)=/.test(location.hash) || /[?&](code|error_description)=/.test(location.search))) {
  location.replace("/conteudos.html" + location.search + location.hash);
}
{
  const raiz = document.documentElement;
  const trilho = document.querySelector(".trilho");
  const atual = trilho && trilho.querySelector("[aria-current=page]");

  // Menu do celular: deixa a página atual no meio da faixa
  // e mostra o degradê só do lado em que ainda há ícones escondidos.
  if (trilho) {
    const centro = (a) => a.offsetLeft - (trilho.clientWidth - a.offsetWidth) / 2;
    // Vindo de outra página pelo menu, pela barra do app ou pelo arraste: o menu começa onde estava
    // e desliza até a aba nova, com o pontinho vermelho indo da aba anterior para a atual.
    let veio = null;
    try { veio = JSON.parse(sessionStorage.getItem("cc-aba") || "null"); sessionStorage.removeItem("cc-aba"); } catch (e) {}
    const velha = veio && atual && [...trilho.querySelectorAll("a")].find((a) => a.getAttribute("href") === veio.de && a !== atual);
    if (velha && trilho.clientWidth && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      trilho.scrollLeft = veio.sl;
      const de = (velha.offsetLeft + velha.offsetWidth / 2) - (atual.offsetLeft + atual.offsetWidth / 2);
      atual.style.setProperty("--de", de + "px");
      atual.classList.add("aba-chega");
      velha.classList.add("aba-saiu");
      requestAnimationFrame(() => requestAnimationFrame(() => {
        atual.classList.remove("aba-chega");
        velha.classList.remove("aba-saiu");
        trilho.scrollTo({left: centro(atual), behavior: "smooth"});
      }));
    } else if (atual) trilho.scrollLeft = centro(atual);
    const bordas = () => {
      const fim = trilho.scrollWidth - trilho.clientWidth;
      trilho.classList.toggle("no-inicio", trilho.scrollLeft <= 4);
      trilho.classList.toggle("no-fim", trilho.scrollLeft >= fim - 4);
    };
    bordas();
    trilho.addEventListener("scroll", bordas, {passive: true});
    addEventListener("resize", bordas);
  }

  // Guarda de onde a pessoa saiu, para o menu da próxima página animar a troca de aba.
  const lembrarAba = () => {
    if (!trilho) return;
    try { sessionStorage.setItem("cc-aba", JSON.stringify({de: atual ? atual.getAttribute("href") : "index.html", sl: trilho.scrollLeft})); } catch (e) {}
  };
  document.querySelectorAll(".trilho a, .barra-app a").forEach((a) => {
    if (!/^https?:/.test(a.getAttribute("href") || "")) a.addEventListener("click", lembrarAba);
  });

  // Arrastar o dedo para o lado em cima da animação leva para a página vizinha do menu.
  // A página acompanha o dedo (de leve) e só troca se o arraste for decidido:
  // mais de 22% da largura da tela, ou um movimento rápido e firme para o lado.
  // Se soltar antes disso, a página volta para o lugar.
  const paginas = trilho ? [...trilho.querySelectorAll("a")].map((a) => a.getAttribute("href")).filter((h) => !/^https?:/.test(h)) : [];
  const aqui = paginas.indexOf(atual ? atual.getAttribute("href") : "");
  const conteudo = document.querySelector("main");
  const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const chegada = sessionStorage.getItem("cc-desliza");
  if (chegada) { sessionStorage.removeItem("cc-desliza"); raiz.classList.add("chega-" + chegada); }
  let saindo = false;
  const ir = (passo) => {
    const destino = paginas[aqui + passo];
    if (aqui < 0 || !destino || saindo) return false;
    saindo = true;
    try { sessionStorage.setItem("cc-desliza", passo > 0 ? "direita" : "esquerda"); } catch (e) {}
    lembrarAba();
    if (conteudo) conteudo.style.transform = "";
    raiz.classList.add(passo > 0 ? "sai-esquerda" : "sai-direita");
    setTimeout(() => { location.href = destino; }, calmo ? 0 : 200);
    return true;
  };
  // Onde o arraste para o lado pertence a outra coisa, a página não troca:
  // controles deslizantes, áreas que rolam para o lado e qualquer elemento marcado com data-no-swipe.
  const temArrasteProprio = (el, area) => {
    for (; el && el !== area.parentElement; el = el.parentElement) {
      if (el.matches('input[type="range"], [data-no-swipe]')) return true;
      if (el.scrollWidth > el.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
    }
    return false;
  };
  document.querySelectorAll(".palco, .porta-palco").forEach((area) => {
    // estado: 0 = sem toque, 1 = decidindo a direção, 2 = arraste para o lado, 3 = rolagem normal
    let x0 = 0, y0 = 0, t0 = 0, dx = 0, dy = 0, estado = 0, quadro = 0, ultX = 0, ultT = 0, vel = 0;
    const largura = () => innerWidth || 375;
    const mover = () => {
      quadro = 0;
      if (!conteudo || estado !== 2) return;
      // Resistência: a página anda menos que o dedo, e bem menos se não houver página daquele lado.
      const temVizinha = paginas[aqui + (dx < 0 ? 1 : -1)];
      const fator = temVizinha ? 0.4 : 0.12;
      conteudo.style.transform = "translate3d(" + (dx * fator).toFixed(1) + "px,0,0)";
      conteudo.style.opacity = temVizinha ? String(1 - Math.min(0.35, Math.abs(dx) / largura() * 0.6)) : "";
    };
    const voltar = () => {
      if (!conteudo) return;
      conteudo.classList.add("volta");
      conteudo.style.transform = "";
      conteudo.style.opacity = "";
      setTimeout(() => conteudo.classList.remove("volta"), 280);
    };
    area.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1 || saindo || temArrasteProprio(e.target, area)) { estado = 0; return; }
      x0 = ultX = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = ultT = e.timeStamp; dx = dy = vel = 0; estado = 1;
    }, {passive: true});
    area.addEventListener("touchmove", (e) => {
      if (!estado || estado === 3) return;
      if (e.touches.length !== 1) { if (estado === 2) voltar(); estado = 0; return; }
      const t = e.touches[0];
      dx = t.clientX - x0; dy = t.clientY - y0;
      if (estado === 1) {
        if (Math.hypot(dx, dy) < 10) return;   // nos primeiros 10px só observa
        estado = Math.abs(dx) > Math.abs(dy) * 1.3 ? 2 : 3;
        if (estado === 3) return;              // vertical: a rolagem normal segue sem interferência
        if (conteudo) conteudo.classList.remove("volta");
      }
      const dt = e.timeStamp - ultT;
      if (dt > 0) vel = vel * 0.6 + ((t.clientX - ultX) / dt) * 0.4;
      ultX = t.clientX; ultT = e.timeStamp;
      if (!calmo && !quadro) quadro = requestAnimationFrame(mover);
    }, {passive: true});
    const soltar = (e) => {
      const era = estado; estado = 0;
      if (quadro) { cancelAnimationFrame(quadro); quadro = 0; }
      if (era !== 2) return;
      if (e.type === "touchend" && e.changedTouches[0]) dx = e.changedTouches[0].clientX - x0;
      const longe = Math.abs(dx) > largura() * 0.22;
      const rapido = Math.abs(vel) > 0.6 && Math.abs(dx) > 60 && e.timeStamp - t0 < 400 && Math.sign(vel) === Math.sign(dx);
      const reto = Math.abs(dx) > Math.abs(dy) * 1.5;
      if (e.type === "touchend" && reto && (longe || rapido) && ir(dx < 0 ? 1 : -1)) return;
      voltar();
    };
    area.addEventListener("touchend", soltar, {passive: true});
    area.addEventListener("touchcancel", soltar, {passive: true});
  });
  addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    saindo = false;
    raiz.classList.remove("sai-esquerda", "sai-direita", "chega-esquerda", "chega-direita");
    if (conteudo) { conteudo.style.transform = ""; conteudo.style.opacity = ""; }
  });

  // Faz o :active (resposta ao toque) funcionar também no Safari do iPhone.
  document.addEventListener("touchstart", () => {}, {passive: true});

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
        if (ultimo.origem) faixa.querySelector(".novidade-rotulo").textContent = ultimo.origem;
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

// Botão "Baixar o app fRuto" no rodapé de todas as páginas. Fica sempre à vista no navegador e some só dentro
// do app instalado. Se o navegador oferecer a instalação direta, o toque instala; se não, abre o passo a passo.
{
  const instalado = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
  const rodape = document.querySelector(".rodape .wrap");
  if (rodape && !instalado) {
    const ua = navigator.userAgent;
    const ehIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const ehAndroid = /Android/i.test(ua);
    const dentroDeOutroApp = /Instagram|FBAN|FBAV|FB_IAB|; wv\)/.test(ua); // navegador embutido não instala nada
    const compartilhar = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3v12M8 7l4-4 4 4M8 10H6v10h12V10h-2"/></svg>';
    let titulo, passos;
    if (dentroDeOutroApp) {
      titulo = "Abra no navegador";
      passos = ["Toque nos três pontinhos no alto da tela.", `Escolha abrir no ${ehIOS ? "Safari" : "Chrome"} ou no navegador.`, 'Lá, toque de novo em "Baixar o app fRuto", no fim da página.'];
    } else if (ehIOS) {
      titulo = "Instalar no iPhone";
      passos = [`Toque no ícone de Compartilhar ${compartilhar} na barra inferior do Safari.`, 'Selecione "Adicionar à Tela de Início".'];
    } else if (ehAndroid) {
      titulo = "Instalar no Android";
      passos = ["Toque nos três pontinhos no alto do navegador.", 'Escolha "Instalar app" ou "Adicionar à tela inicial".'];
    } else {
      titulo = "Instalar no computador";
      passos = ["Abra o site no Chrome ou no Edge.", "Clique no ícone de instalar, no fim da barra de endereço."];
    }

    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "instalar-app";
    botao.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14"/></svg>Baixar o app fRuto';
    const menu = rodape.querySelector("nav");
    if (menu) menu.after(botao); else rodape.append(botao);

    const guia = document.createElement("dialog");
    guia.className = "guia-app";
    guia.setAttribute("aria-labelledby", "guia-app-titulo");
    guia.innerHTML = `<h2 id="guia-app-titulo">${titulo}</h2><ol>${passos.map((p) => `<li>${p}</li>`).join("")}</ol><form method="dialog"><button>Entendi</button></form>`;
    document.body.append(guia);

    let pedido = null;
    addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); pedido = e; });
    addEventListener("appinstalled", () => { botao.hidden = true; pedido = null; });
    botao.addEventListener("click", () => {
      if (!pedido) { guia.showModal(); return; }
      pedido.prompt();
      pedido = null; // cada pedido só vale uma vez; o navegador manda outro se a pessoa desistir
    });

    // Link especial (endereço com ?instalar): no iPhone, abre o guia sozinho.
    // Tira o ?instalar do endereço pra o app ser salvo com o endereço normal.
    if (new URLSearchParams(location.search).has("instalar")) {
      history.replaceState(null, "", location.pathname + location.hash);
      if (ehIOS) guia.showModal();
    }
  }
}

// Botões flutuantes (WhatsApp e envelope): só na página inicial.
const ehInicio = /^\/(index\.html)?$/.test(location.pathname);

// Botão do WhatsApp: ícone verde fixo no canto de baixo.
if (ehInicio) {
  const zap = document.createElement("a");
  zap.className = "whatsapp";
  zap.href = "https://wa.me/5561993984088";
  zap.target = "_blank";
  zap.rel = "noopener";
  zap.setAttribute("aria-label", "Conversar no WhatsApp (abre o WhatsApp)");
  zap.title = "Conversar no WhatsApp";
  zap.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>';
  document.body.appendChild(zap);
}

// Caixa de mensagem: botão do envelope acima do WhatsApp. A mensagem vai por e-mail (Web3Forms),
// sem a pessoa precisar abrir o WhatsApp ou o e-mail dela.
if (ehInicio) {
  const CHAVE = "6daf0faf-c50c-4e6f-8d9e-a3ef837ebb7f"; // chave pública do Web3Forms (entrega no e-mail da página)
  const botao = document.createElement("button");
  botao.type = "button";
  botao.className = "email-flutuante";
  botao.setAttribute("aria-label", "Mandar uma mensagem por e-mail");
  botao.title = "Mandar uma mensagem";
  botao.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><rect x="3.5" y="6" width="17" height="12.5" rx="2.2"/><path d="m4.5 7.5 7.5 6 7.5-6"/></svg>';

  const caixa = document.createElement("dialog");
  caixa.className = "caixa-msg";
  caixa.setAttribute("aria-labelledby", "caixa-msg-titulo");
  caixa.innerHTML = `
    <form class="caixa-msg-form">
      <button type="button" class="caixa-msg-fechar" aria-label="Fechar">×</button>
      <h2 id="caixa-msg-titulo">Mande uma mensagem</h2>
      <label>Seu nome<input name="name" autocomplete="name" required maxlength="80"></label>
      <label>Como te respondo (e-mail ou WhatsApp)<input name="contato" required maxlength="120"></label>
      <label>Mensagem<textarea name="message" rows="5" required maxlength="3000"></textarea></label>
      <input type="checkbox" name="botcheck" class="caixa-msg-isca" tabindex="-1" autocomplete="off" aria-hidden="true">
      <p class="caixa-msg-nota">Usamos esses dados só para responder você. Veja a <a href="privacidade.html">Privacidade</a>.</p>
      <p class="caixa-msg-status" role="status" aria-live="polite"></p>
      <button type="submit" class="caixa-msg-enviar">Enviar</button>
    </form>`;
  document.body.append(botao, caixa);

  const form = caixa.querySelector("form");
  const status = caixa.querySelector(".caixa-msg-status");
  const enviar = caixa.querySelector(".caixa-msg-enviar");
  botao.addEventListener("click", () => { status.textContent = ""; caixa.showModal(); });
  caixa.querySelector(".caixa-msg-fechar").addEventListener("click", () => caixa.close());
  caixa.addEventListener("click", (e) => { if (e.target === caixa) caixa.close(); });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const dados = Object.fromEntries(new FormData(form));
    if (dados.botcheck) return;
    enviar.disabled = true;
    status.textContent = "Enviando…";
    try {
      const resp = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {"Content-Type": "application/json", "Accept": "application/json"},
        body: JSON.stringify({
          access_key: CHAVE,
          subject: "Mensagem pelo site, de " + dados.name,
          from_name: "Site fRuto",
          name: dados.name,
          contato: dados.contato,
          message: dados.message,
          pagina: location.pathname
        })
      });
      const r = await resp.json().catch(() => ({}));
      if (!resp.ok || r.success === false) throw new Error("falhou");
      form.reset();
      status.textContent = "Mensagem enviada. Obrigado! Vamos responder pelo contato que você deixou.";
    } catch (erro) {
      status.textContent = "Não foi possível enviar agora. Tente de novo em instantes ou chame no WhatsApp.";
    } finally {
      enviar.disabled = false;
    }
  });
}

// Sessão guardada pelo Supabase neste aparelho (sem carregar o SDK): usada pela conta e pelo modo app.
function ccLerUsuario() {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && /^sb-.+-auth-token$/.test(k)) {
        const v = JSON.parse(localStorage.getItem(k) || "null");
        const u = v && (v.user || (v.currentSession && v.currentSession.user));
        if (u && u.id) return u;
      }
    }
  } catch (e) {}
  return null;
}

// Indicador de conta no cabeçalho (todas as páginas): "Entrar" quando deslogado;
// iniciais + menu com "Sair" quando logado. Lê só o que o Supabase já guardou neste aparelho,
// sem carregar o SDK nas páginas abertas. O SDK só é carregado se a pessoa clicar em "Sair".
{
  const wrap = document.querySelector(".topo .wrap");
  if (wrap) {
    const conta = document.createElement("div");
    conta.className = "conta";
    wrap.appendChild(conta);

    const lerUsuario = ccLerUsuario;
    const nomeDe = (u) => {
      const m = (u && u.user_metadata) || {};
      // Mesma regra de getDisplayName (js/auth.js): o começo do e-mail nunca vira nome por conta própria.
      const doEmail = String((u && u.email) || "").split("@")[0].toLowerCase();
      const nomes = [m.nome, m.full_name, m.name].map((n) => String(n || "").trim()).filter(Boolean);
      return nomes.find((n) => n.toLowerCase() !== doEmail) || nomes[0] || "Membro";
    };
    const iniciais = (nome) => nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "M";
    const fotoDe = (u) => {
      const m = (u && u.user_metadata) || {};
      const f = m.avatar_url || m.picture || "";
      return /^https:\/\//i.test(f) ? f : "";
    };
    // Selo da turma e ciclo da anamnese, guardados pela Área de Membros (apagados no "Sair").
    const lerPerfil = () => {
      try { return JSON.parse(localStorage.getItem("cc-membros-perfil") || "{}") || {}; } catch (e) { return {}; }
    };
    const iconePessoa = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><circle cx="12" cy="8.5" r="3.6"/><path d="M5 20c.8-3.6 3.6-5.6 7-5.6s6.2 2 7 5.6"/></svg>';

    const fechar = () => {
      const b = conta.querySelector(".conta-botao");
      const m = conta.querySelector(".conta-menu");
      if (b && m) { b.setAttribute("aria-expanded", "false"); m.hidden = true; }
    };

    // Na Biblioteca logada a barra é a do app: bolinha leva à Conta e o botão ao lado abre os atalhos.
    const naBiblioteca = /\/conteudos\.html$/.test(location.pathname);
    const contaApp =
      '<a class="conta-avatar" href="meu-perfil.html#conta"><span class="conta-iniciais" aria-hidden="true"></span></a>' +
      '<button type="button" class="conta-botao conta-mais" aria-expanded="false" aria-haspopup="true"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M5 7h14M5 12h14M5 17h14"/></svg></button>' +
      '<div class="conta-menu" hidden><p class="conta-menu-nome"></p><a href="meu-perfil.html#lente">Meu Perfil</a><a href="index.html">Página inicial do site</a><a href="o-fruto.html">fRuto</a><a href="perguntas.html">Perguntas</a><a href="privacidade.html">Privacidade</a><button type="button" class="conta-sair">Sair</button></div>';

    // Atalho "Comunidade": só aparece depois que a página confirma no banco que a conta é admin (js/comunidade-admin.js).
    let comunidade = null;
    const pintarComunidade = () => {
      const menu = conta.querySelector(".conta-menu");
      if (!menu || !comunidade) return;
      let a = menu.querySelector(".conta-comunidade");
      if (!a) {
        a = document.createElement("a");
        a.className = "conta-comunidade";
        a.href = "conteudos.html#admin";
        a.addEventListener("click", fechar);
        const fabrica = document.createElement("a");
        fabrica.href = "conteudos.html?fabrica=1#desafios";
        fabrica.textContent = "Fábrica de Conteúdo";
        fabrica.addEventListener("click", fechar);
        menu.querySelector(".conta-menu-nome").after(a, fabrica);
      }
      const n = comunidade.pedidos;
      a.textContent = "Comunidade";
      if (n) {
        const b = document.createElement("b");
        b.textContent = n;
        a.append(b);
      }
      a.setAttribute("aria-label", n ? "Comunidade, " + n + (n === 1 ? " pedido pendente" : " pedidos pendentes") : "Comunidade");
    };

    const render = (u) => {
      if (!u) {
        comunidade = null;
        conta.innerHTML = '<a class="conta-entrar" href="conteudos.html#entrar" aria-label="Entrar na Área de Membros" title="Entrar na Área de Membros">' + iconePessoa + '<span>Entrar</span></a>';
        return;
      }
      const nome = nomeDe(u);
      const curto = nome.split(/\s+/)[0].slice(0, 14);
      const extra = lerPerfil();
      conta.innerHTML = naBiblioteca ? contaApp :
        '<a class="conta-perfil" href="meu-perfil.html">Meu Perfil</a>' +
        '<button type="button" class="conta-botao" aria-expanded="false" aria-haspopup="true"><span class="conta-iniciais" aria-hidden="true"></span><span class="conta-turma" hidden></span><span class="conta-nome"></span></button>' +
        '<div class="conta-menu" hidden><p class="conta-menu-nome"></p><a href="meu-perfil.html">Meu Perfil</a><a href="conteudos.html#analises">Meus conteúdos</a><button type="button" class="conta-sair">Sair</button></div>';
      const bolinha = conta.querySelector(".conta-iniciais");
      bolinha.textContent = iniciais(nome);
      const foto = fotoDe(u);
      if (foto) {
        const img = new Image();
        img.alt = "";
        img.referrerPolicy = "no-referrer";
        img.onload = () => bolinha.replaceChildren(img);
        img.src = foto;
      }
      const t = conta.querySelector(".conta-turma");
      if (extra.turma && t) {
        t.textContent = String(extra.turma).replace(/^Turma\s*/i, "T");
        t.title = String(extra.turma);
        t.hidden = false;
      }
      if (location.pathname.endsWith("meu-perfil.html")) conta.querySelector(".conta-perfil").setAttribute("aria-current", "page");
      const elNome = conta.querySelector(".conta-nome");
      if (elNome) elNome.textContent = curto;
      const avatar = conta.querySelector(".conta-avatar");
      if (avatar) avatar.setAttribute("aria-label", "Sua conta: " + nome);
      conta.querySelector(".conta-menu-nome").textContent = extra.turma ? nome + " · " + extra.turma : nome;
      const botao = conta.querySelector(".conta-botao");
      botao.setAttribute("aria-label", naBiblioteca ? "Menu" : "Sua conta: " + nome);
      botao.addEventListener("click", (e) => {
        e.stopPropagation();
        const menu = conta.querySelector(".conta-menu");
        const abrir = menu.hidden;
        menu.hidden = !abrir;
        botao.setAttribute("aria-expanded", String(abrir));
      });
      pintarComunidade();
      const sair = conta.querySelector(".conta-sair");
      sair.addEventListener("click", () => {
        sair.disabled = true;
        sair.textContent = "Saindo…";
        import("/js/auth.js")
          .then(async (m) => { await m.initAuth(); await m.signOut({destino: location.pathname.endsWith("conteudos.html") ? "conteudos.html" : location.href.split("#")[0]}); })
          .catch(() => {
            // Sem conexão: limpa a sessão local mesmo assim.
            try { Object.keys(localStorage).filter((k) => k.startsWith("sb-")).forEach((k) => localStorage.removeItem(k)); } catch (e) {}
            location.reload();
          });
      });
    };

    document.addEventListener("click", (e) => { if (!conta.contains(e.target)) fechar(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") fechar(); });
    addEventListener("cc-auth", (e) => render(e.detail && e.detail.user));
    addEventListener("storage", (e) => { if (!e.key || e.key.startsWith("sb-") || e.key === "cc-membros-perfil") render(lerUsuario()); });
    addEventListener("cc-perfil", () => render(lerUsuario()));
    addEventListener("cc-comunidade", (e) => { comunidade = e.detail && e.detail.admin ? e.detail : null; pintarComunidade(); });
    render(lerUsuario());
  }
}

// Área de Membros em modo app (20/12/2026).
// - anamnese.html: modo imersivo (body.app-imersivo), sem o menu público, para foco total na avaliação.
// - conteudos.html, agora.html e meu-perfil.html com a pessoa logada (body.app-membro): no celular, uma barra de abas
//   fixa embaixo (Biblioteca, Ágora, Régua, Cofre, Perfil: a mesma ordem das abas do Meu Perfil logo acima) no lugar do menu de ícones; no computador (>=900px),
//   a mesma barra vira um trilho lateral à esquerda e o cabeçalho fica enxuto.
// O menu de ícones (.trilho) continua no HTML: só fica escondido, e o arraste lateral segue lendo a ordem dele.
// Deslogado, Conteúdos continua com a vitrine e a navegação pública de sempre.
{
  const caminho = location.pathname;
  const corpo = document.body;
  const noPerfil = /\/meu-perfil\.html$/.test(caminho);
  const nosConteudos = /\/conteudos\.html$/.test(caminho);
  const naAgora = /\/agora\.html$/.test(caminho);
  if (/\/anamnese\.html$/.test(caminho)) corpo.classList.add("app-imersivo");

  if (corpo && (noPerfil || nosConteudos || naAgora)) {
    const calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    const svg = (d) => '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">' + d + "</svg>";
    const DESTINOS = [
      {id: "acervo", rotulo: "Biblioteca", href: "conteudos.html#biblioteca",
        icone: svg('<path d="M5 4.5h4v15H5zM10 4.5h4v15h-4z"/><path d="m15.2 5.4 3.8-1 3 14.6-3.8 1z"/>')},
      {id: "agora", rotulo: "Ágora", href: "agora.html", cor: "#D9A441",
        icone: svg('<path d="M3 20h18M5 17h14M4 9h16L12 4z"/><path d="M7 9v8M12 9v8M17 9v8"/>')},
      {id: "regua", rotulo: "Régua", href: "meu-perfil.html#regua", alvo: () => document.querySelector(".pf-abas-ancora"),
        icone: svg('<rect x="2.5" y="8" width="19" height="8" rx="1.5"/><path d="M6.5 8v3.5M10.5 8v2.2M14.5 8v3.5M18.5 8v2.2"/>')},
      // O Caderno de Fricção (com impressão e exportação) fica dentro da aba Cofre do Meu Perfil.
      {id: "cofre", rotulo: "Cofre", href: "meu-perfil.html#cofre", alvo: () => document.querySelector(".pf-abas-ancora"),
        icone: svg('<rect x="3.5" y="4" width="17" height="15" rx="2.5"/><circle cx="12" cy="11.5" r="3.4"/><path d="M12 8.1v1.7M12 13.2v1.7M8.6 11.5h1.7M13.7 11.5h1.7M7 19v1.8M17 19v1.8"/>')},
      {id: "perfil", rotulo: "Perfil", href: "meu-perfil.html#lente", alvo: () => (location.hash === "#conta" && document.querySelector(".pf-abas-ancora")) || document.querySelector(".pf-topo") || document.querySelector(".pf-lente"),
        icone: svg('<circle cx="12" cy="8.5" r="3.6"/><path d="M5 20c.8-3.6 3.6-5.6 7-5.6s6.2 2 7 5.6"/>')}
    ];
    const DO_HASH = {"#cofre": "cofre", "#regua": "regua", "#lente": "perfil", "#conta": "perfil"};
    const ativo = () => (naAgora ? "agora" : nosConteudos ? "acervo" : DO_HASH[location.hash] || "perfil");
    let nav = null, titulo = null, observador = null;

    const marcar = () => {
      if (!nav) return;
      const id = ativo();
      nav.querySelectorAll("a").forEach((a) => {
        if (a.dataset.destino === id) a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
      });
    };

    // Volta para a última sub-aba usada nesta sessão (js/memoria-leitura.js guarda o nome dela).
    const hrefBiblioteca = () => {
      let aba = null;
      try { aba = JSON.parse(sessionStorage.getItem("cc-membros-bib-aba")); } catch (_) {}
      return "conteudos.html#" + (["desafios", "analises", "guias"].includes(aba) ? aba : "biblioteca");
    };
    const vindoDoLeitor = () => { try { return Boolean(sessionStorage.getItem("cc-membros-volta")); } catch (_) { return false; } };

    // No Meu Perfil o dossiê é montado depois (js/meu-perfil.js) em 4 abas (#lente, #regua, #cofre, #conta):
    // a aba certa é aberta pelo meu-perfil.js (evento cc-perfil-aba / hash) e aqui só rola até a barra de abas.
    const irPara = (destino) => {
      if (!noPerfil || !destino || !destino.alvo) return;
      if (observador) { observador.disconnect(); observador = null; }
      const rolar = (el) => el.scrollIntoView({behavior: calmo() ? "auto" : "smooth", block: "start"});
      const el = destino.alvo();
      if (el) { rolar(el); return; }
      const raiz = document.querySelector("[data-perfil]") || document.body;
      observador = new MutationObserver(() => {
        const achado = destino.alvo();
        if (!achado) return;
        observador.disconnect(); observador = null;
        requestAnimationFrame(() => rolar(achado));
      });
      observador.observe(raiz, {childList: true, subtree: true});
      setTimeout(() => { if (observador) { observador.disconnect(); observador = null; } }, 12000);
    };

    const montar = () => {
      nav = document.createElement("nav");
      nav.className = "app-tabs";
      nav.setAttribute("aria-label", "Área de Membros");
      nav.innerHTML = DESTINOS.map((d) => '<a href="' + d.href + '" data-destino="' + d.id + '"' + (d.cor ? ' style="--sala:' + d.cor + '"' : "") + ">" + d.icone + "<span>" + d.rotulo + "</span></a>").join("");
      nav.style.gridTemplateColumns = "repeat(" + DESTINOS.length + ",minmax(0,1fr))"; // só vale no celular; no computador a barra é uma coluna
      nav.addEventListener("click", (e) => {
        const a = e.target.closest("a[data-destino]");
        if (!a) return;
        const destino = DESTINOS.find((d) => d.id === a.dataset.destino);
        if (destino.id === "acervo") a.href = hrefBiblioteca();
        // Já na Biblioteca: tocar em "Biblioteca" sobe ao topo da sub-aba em que a pessoa está.
        if (nosConteudos && destino.id === "acervo" && !e.metaKey && !e.ctrlKey) {
          e.preventDefault();
          scrollTo({top: 0, behavior: calmo() ? "auto" : "smooth"});
        }
        // Destino na mesma página do Meu Perfil: rola até o card sem recarregar.
        if (noPerfil && destino.alvo) {
          e.preventDefault();
          const hash = "#" + destino.href.split("#")[1];
          history.replaceState(null, "", hash);
          marcar();
          dispatchEvent(new CustomEvent("cc-perfil-aba", {detail: hash}));
          irPara(destino);
        }
      });
      corpo.appendChild(nav);

      // Cabeçalho enxuto do computador: título da seção e controle de som ao lado da conta.
      const wrap = document.querySelector(".topo .wrap");
      if (wrap) {
        titulo = document.createElement("p");
        titulo.className = "app-titulo";
        titulo.textContent = naAgora ? "Ágora" : nosConteudos ? "Biblioteca" : "Meu Perfil";
        const marca = wrap.querySelector(".marca");
        if (marca) marca.after(titulo); else wrap.prepend(titulo);
        import("/js/sons.js").then((m) => {
          const b = m.botaoSom();
          b.classList.add("app-som");
          const conta = wrap.querySelector(".conta");
          if (conta) wrap.insertBefore(b, conta); else wrap.appendChild(b);
        }).catch(() => {});
      }
      marcar();
    };

    const ligar = (logado) => {
      corpo.classList.toggle("app-membro", logado);
      // Biblioteca logada: css/biblioteca.css só vale com esta classe (um script no <head> já a coloca antes de pintar a tela).
      if (nosConteudos) {
        document.documentElement.classList.toggle("bib-app", logado);
        const cor = document.querySelector('meta[name="theme-color"]');
        if (cor) cor.content = logado ? "#080D19" : "#0D0E12";
      }
      if (logado && !nav) montar();
      if (nav) nav.hidden = !logado;
    };

    ligar(Boolean(ccLerUsuario()));
    addEventListener("cc-auth", (e) => ligar(Boolean(e.detail && e.detail.user)));
    addEventListener("storage", (e) => { if (!e.key || e.key.startsWith("sb-")) ligar(Boolean(ccLerUsuario())); });
    addEventListener("hashchange", marcar);
    if (noPerfil && DO_HASH[location.hash] && !vindoDoLeitor()) irPara(DESTINOS.find((d) => d.id === DO_HASH[location.hash]));
  }
}
