// Abertura do app: o vídeo do fRuto em tela cheia quando a pessoa chega por um link de fora
// (Instagram, WhatsApp, endereço digitado) ou abre o app instalado.
// Não toca ao trocar de página dentro do site, ao recarregar, ao voltar nem no retorno do login.
// Carregado no <head>, antes de pintar a página. window.fRutoAbertura avisa quando terminou.
(() => {
  const doc = document.documentElement;
  const deDentro = () => {
    try { return new URL(document.referrer).host === location.host; } catch (e) { return false; }
  };
  const tipo = performance.getEntriesByType?.("navigation")[0]?.type;
  const login = /[#&](access_token|error_description)=/.test(location.hash) || /[?&](code|error_description)=/.test(location.search);
  const instalar = /[?&]instalar\b/.test(location.search); // esse link já abre o guia de instalação
  if (deDentro() || tipo === "reload" || tipo === "back_forward" || login || instalar ||
      matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let avisar;
  window.fRutoAbertura = new Promise((ok) => { avisar = ok; });
  doc.classList.add("abrindo");
  const estilo = document.createElement("style");
  estilo.textContent =
    "html.abrindo,html.abrindo body{overflow:hidden}" +
    ".abertura-app{position:fixed;inset:0;z-index:2147483647;background:#000;cursor:pointer;transition:opacity .35s ease;-webkit-tap-highlight-color:transparent}" +
    ".abertura-app.sai{opacity:0;pointer-events:none}" +
    ".abertura-app video{display:block;width:100%;height:100%;object-fit:contain;pointer-events:none}";
  document.head.appendChild(estilo);

  const capa = document.createElement("div");
  capa.className = "abertura-app";
  capa.setAttribute("aria-hidden", "true");
  const v = document.createElement("video");
  v.playsInline = true;
  v.setAttribute("playsinline", "");
  v.preload = "auto";
  v.disablePictureInPicture = true;
  v.disableRemotePlayback = true;
  v.src = "/abertura-fruto.mp4";
  capa.appendChild(v);
  doc.appendChild(capa);

  let fim = false, guarda = 0;
  const sair = () => {
    if (fim) return;
    fim = true;
    clearTimeout(guarda);
    removeEventListener("keydown", sair);
    v.pause();
    capa.classList.add("sai");
    doc.classList.remove("abrindo");
    avisar();
    setTimeout(() => { v.removeAttribute("src"); v.load(); capa.remove(); estilo.remove(); }, 400);
  };
  // Rede de segurança: se o vídeo não começar em 3 s ou travar no meio, a página aparece.
  const vigiar = (ms) => { clearTimeout(guarda); guarda = setTimeout(sair, ms); };
  v.addEventListener("ended", sair);
  v.addEventListener("error", sair);
  v.addEventListener("timeupdate", () => { if (!fim) vigiar(1500); });
  capa.addEventListener("click", sair); // um toque ou qualquer tecla pula
  addEventListener("keydown", sair);

  // Tenta com som; se o navegador não deixar, toca mudo; se nem mudo deixar (modo de pouca bateria), abre a página.
  const tocar = () => {
    vigiar(3000);
    v.play().catch(() => {
      if (fim) return;
      v.muted = true;
      v.play().catch(sair);
    });
  };
  // Link aberto numa aba de fundo: espera a pessoa olhar para ela.
  if (document.visibilityState === "visible") tocar();
  else document.addEventListener("visibilitychange", function ver() {
    if (document.visibilityState !== "visible") return;
    document.removeEventListener("visibilitychange", ver);
    tocar();
  });
})();
