// Abertura do app: o vídeo do fRuto em tela cheia.
// No navegador, toca quando a pessoa chega por um link de fora (Instagram, WhatsApp, endereço digitado).
// No app instalado, toca ao abrir o app fechado e na volta depois de 5 minutos fora. O iPhone quase sempre só
// "acorda" o app que estava em segundo plano, sem carregar a página de novo: por isso a volta também conta.
// Não toca ao trocar de página dentro do site nem no retorno do login.
// Carregado no <head>, antes de pintar a página. window.fRutoAbertura avisa quando a primeira terminou.
(() => {
  const doc = document.documentElement;
  const VIDEO = "/abertura-fruto.mp4";
  const ANIMADA = "/abertura-fruto.webp"; // mesma animação em imagem, para quando o aparelho não deixa vídeo tocar sozinho
  const PARADA = "/abertura-fruto-parada.webp"; // para quem pediu menos movimento
  const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const instalado = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
  const FORA = 5 * 60 * 1000; // tempo fora do app para a abertura tocar de novo (escolha do vivek)
  let aberta = false;

  function abrir() {
    let avisar;
    const pronto = new Promise((ok) => { avisar = ok; });
    aberta = true;
    doc.classList.add("abrindo");
    const estilo = document.createElement("style");
    estilo.textContent =
      "html.abrindo,html.abrindo body{overflow:hidden}" +
      ".abertura-app{position:fixed;inset:0;z-index:2147483647;background:#000;cursor:pointer;transition:opacity .35s ease;-webkit-tap-highlight-color:transparent}" +
      ".abertura-app.sai{opacity:0;pointer-events:none}" +
      ".abertura-app :is(video,img){display:block;width:100%;height:100%;object-fit:contain;pointer-events:none}";
    document.head.appendChild(estilo);
    const capa = document.createElement("div");
    capa.className = "abertura-app";
    capa.setAttribute("aria-hidden", "true");
    doc.appendChild(capa);

    let fim = false, guarda = 0, v = null;
    const sair = () => {
      if (fim) return;
      fim = true;
      aberta = false;
      clearTimeout(guarda);
      removeEventListener("keydown", sair);
      if (v) v.pause();
      capa.classList.add("sai");
      doc.classList.remove("abrindo");
      avisar();
      setTimeout(() => {
        if (v) { v.removeAttribute("src"); v.load(); }
        capa.remove();
        estilo.remove();
      }, 400);
    };
    // Rede de segurança: se nada começar em 4 s ou o vídeo travar no meio, a página aparece.
    const vigiar = (ms) => { clearTimeout(guarda); guarda = setTimeout(sair, ms); };
    capa.addEventListener("click", sair); // um toque ou qualquer tecla pula
    addEventListener("keydown", sair);

    const mostrarImagem = (src, ms) => {
      if (fim) return;
      vigiar(4000);
      const img = new Image();
      img.alt = "";
      img.onload = () => { if (!fim) { capa.replaceChildren(img); vigiar(ms); } };
      img.onerror = sair;
      img.src = src;
    };

    if (calmo) mostrarImagem(PARADA, 1400);
    else {
      v = document.createElement("video");
      v.playsInline = true;
      v.setAttribute("playsinline", "");
      v.preload = "auto";
      v.disablePictureInPicture = true;
      v.disableRemotePlayback = true;
      v.src = VIDEO;
      capa.appendChild(v);
      v.addEventListener("ended", sair);
      v.addEventListener("error", sair);
      v.addEventListener("timeupdate", () => { if (!fim && v.currentTime > 0) vigiar(1500); });
      // Tenta com som; se não deixar, toca mudo; se nem mudo deixar (Modo Pouca Energia), usa a animação em imagem.
      const tocar = () => {
        vigiar(4000);
        v.play().catch(() => {
          if (fim) return;
          v.muted = true;
          v.setAttribute("muted", "");
          v.play().catch((e) => { if (e && e.name === "NotAllowedError") mostrarImagem(ANIMADA, 5000); else sair(); });
        });
      };
      // Link aberto numa aba de fundo: espera a pessoa olhar para ela.
      if (document.visibilityState === "visible") tocar();
      else document.addEventListener("visibilitychange", function ver() {
        if (document.visibilityState !== "visible") return;
        document.removeEventListener("visibilitychange", ver);
        tocar();
      });
    }
    return pronto;
  }

  // Esta página é uma chegada?
  const deDentro = () => {
    try { return new URL(document.referrer).host === location.host; } catch (e) { return false; }
  };
  const tipo = performance.getEntriesByType?.("navigation")[0]?.type;
  const login = /[#&](access_token|error_description)=/.test(location.hash) || /[?&](code|error_description)=/.test(location.search);
  const instalar = /[?&]instalar\b/.test(location.search); // esse link já abre o guia de instalação
  // App instalado: a marca some quando o app é fechado. Sem ela, é uma abertura, diga o iPhone "recarregou" ou não.
  let jaAberto = false;
  try {
    jaAberto = sessionStorage.getItem("cc-app-aberto") === "1";
    if (instalado) sessionStorage.setItem("cc-app-aberto", "1");
  } catch (e) { jaAberto = deDentro(); }
  const chegou = instalado ? !jaAberto : !deDentro() && tipo !== "reload" && tipo !== "back_forward";
  if (chegou && !login && !instalar) window.fRutoAbertura = abrir();

  if (!instalado) return;
  // Volta ao app que estava em segundo plano. Não interrompe quem está no meio de algo.
  const ocupado = () =>
    /\/anamnese\.html$/.test(location.pathname) ||
    document.querySelector("dialog[open],.tour-balao,.nz-revela,.sf-festa") ||
    (document.activeElement?.matches("input,textarea,[contenteditable]") && (document.activeElement.value || document.activeElement.textContent));
  let saiuEm = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") { saiuEm = Date.now(); return; }
    const fora = saiuEm ? Date.now() - saiuEm : 0;
    saiuEm = 0;
    if (fora >= FORA && !aberta && !ocupado()) abrir();
  });
})();
