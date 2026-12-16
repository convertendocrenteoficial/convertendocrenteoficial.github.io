// Página Como entrar: cofre de combinação com 3 tambores (1 a 9).
// Senha 6-6-6. Três tentativas: na terceira errada, o ADM libera do mesmo jeito.
// Na primeira visita da sessão, a página fica travada até o cofre abrir.
// Sons gerados na hora (Web Audio), sem arquivos.
{
  const cofre = document.querySelector(".cofre");
  if (cofre) {
    const raiz = document.documentElement;
    const SENHA = [6, 6, 6];
    const PASSO = 40;                       // 9 números no cilindro: 360 / 9 graus
    const CHAVE = "cc-cofre-aberto";
    const visor = cofre.querySelector(".cofre-visor");
    const botao = cofre.querySelector(".cofre-botao");
    const leds = [...cofre.querySelectorAll(".cofre-tentativas i")];
    const tambores = [...cofre.querySelectorAll(".tambor")];
    const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let tentativas = 0, ocupado = false;

    // ---------- sons (Web Audio) ----------
    let ac = null;
    const audio = () => {
      if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ac = new C(); }
      if (ac.state === "suspended") ac.resume();
      return ac;
    };
    const ruido = (a, dur) => {
      const b = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const s = a.createBufferSource(); s.buffer = b; return s;
    };
    const env = (a, t, pico, ataque, queda) => {
      const g = a.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(pico, t + ataque);
      g.gain.exponentialRampToValueAtTime(0.0001, t + ataque + queda);
      return g;
    };
    const somClique = () => {           // clique metálico curto a cada número
      const a = audio(); if (!a) return; const t = a.currentTime;
      const n = ruido(a, 0.03), f = a.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 3800; f.Q.value = 3;
      const g = env(a, t, 0.35, 0.001, 0.025); n.connect(f).connect(g).connect(a.destination); n.start(t); n.stop(t + 0.04);
      const o = a.createOscillator(); o.type = "triangle"; o.frequency.setValueAtTime(2400, t); o.frequency.exponentialRampToValueAtTime(1500, t + 0.03);
      const g2 = env(a, t, 0.08, 0.001, 0.035); o.connect(g2).connect(a.destination); o.start(t); o.stop(t + 0.05);
    };
    const somErro = () => {             // trava emperrada: pancada grave e seca de metal
      const a = audio(); if (!a) return; const t = a.currentTime;
      const o = a.createOscillator(); o.type = "sine"; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.25);
      const g = env(a, t, 0.7, 0.004, 0.3); o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.35);
      const n = ruido(a, 0.15), f = a.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 900;
      const g2 = env(a, t, 0.45, 0.002, 0.12); n.connect(f).connect(g2).connect(a.destination); n.start(t); n.stop(t + 0.16);
      [310, 467].forEach((fr) => {
        const m = a.createOscillator(); m.type = "square"; m.frequency.value = fr;
        const fb = a.createBiquadFilter(); fb.type = "bandpass"; fb.frequency.value = fr * 2; fb.Q.value = 6;
        const g3 = env(a, t + 0.01, 0.05, 0.002, 0.18); m.connect(fb).connect(g3).connect(a.destination); m.start(t); m.stop(t + 0.25);
      });
    };
    const somFerrolho = () => {         // estalo pesado do ferrolho
      const a = audio(); if (!a) return; const t = a.currentTime;
      [0, 0.09].forEach((d, i) => {
        const n = ruido(a, 0.08), f = a.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = i ? 2600 : 1600;
        const g = env(a, t + d, i ? 0.4 : 0.7, 0.001, 0.07); n.connect(f).connect(g).connect(a.destination); n.start(t + d); n.stop(t + d + 0.09);
      });
      const o = a.createOscillator(); o.type = "sine"; o.frequency.setValueAtTime(85, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.3);
      const g = env(a, t, 0.6, 0.003, 0.32); o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.4);
    };
    const somLuz = () => {              // acorde suave da luz dourada
      const a = audio(); if (!a) return; const t = a.currentTime + 0.35;
      [261.63, 329.63, 392.0, 523.25, 659.25].forEach((fr, i) => {
        [-4, 4].forEach((cents) => {
          const o = a.createOscillator(); o.type = i < 3 ? "triangle" : "sine"; o.frequency.value = fr; o.detune.value = cents;
          const g = a.createGain(); const p = 0.045 - i * 0.005;
          g.gain.setValueAtTime(0.0001, t + i * 0.06); g.gain.exponentialRampToValueAtTime(p, t + i * 0.06 + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
          o.connect(g).connect(a.destination); o.start(t + i * 0.06); o.stop(t + 3.3);
        });
      });
    };

    // ---------- trava da rolagem ----------
    const jaAbriu = (() => { try { return sessionStorage.getItem(CHAVE) === "1"; } catch (e) { return false; } })();
    let travado = false;
    const dentroDoCofre = (el) => el && el.closest && el.closest(".tambor");
    const bloquear = (e) => { if (travado && !dentroDoCofre(e.target)) e.preventDefault(); };
    const teclasDeRolar = new Set([" ", "PageDown", "PageUp", "ArrowDown", "ArrowUp", "Home", "End"]);
    const bloquearTecla = (e) => {
      if (!travado || !teclasDeRolar.has(e.key)) return;
      if (e.target.closest && e.target.closest(".tambor, button, a, input, textarea, select")) return;
      e.preventDefault();
    };
    const travar = () => {
      travado = true; raiz.classList.add("cofre-travado"); scrollTo(0, 0);
      addEventListener("wheel", bloquear, {passive: false});
      addEventListener("touchmove", bloquear, {passive: false});
      addEventListener("keydown", bloquearTecla);
    };
    const liberar = () => {
      if (!travado) return;
      travado = false; raiz.classList.remove("cofre-travado");
      removeEventListener("wheel", bloquear); removeEventListener("touchmove", bloquear); removeEventListener("keydown", bloquearTecla);
    };
    // Segurança: qualquer link (menu, rodapé, pular para o conteúdo, formulário) libera na hora.
    document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("a[href]")) liberar(); }, true);
    addEventListener("pagehide", liberar);

    // ---------- tambores ----------
    const valores = [];
    const mostrar = (i, v, animado = true) => {
      const t = tambores[i], cil = t.querySelector(".tambor-cilindro");
      t.classList.toggle("arrastando", !animado);
      cil.style.transform = `rotateX(${(v - 1) * PASSO}deg)`;
      t.style.setProperty("--serra", `${(v - 1) * 2.2}cqw`);
    };
    const normal = (v) => ((Math.round(v) - 1) % 9 + 9) % 9 + 1;
    const definir = (i, v) => {
      const antes = normal(valores[i]);
      valores[i] = Math.round(v);
      mostrar(i, valores[i]);
      const n = normal(valores[i]);
      tambores[i].setAttribute("aria-valuenow", n);
      tambores[i].setAttribute("aria-valuetext", String(n));
      if (n !== antes) somClique();
    };
    const atual = () => valores.map(normal);

    tambores.forEach((t, i) => {
      // começa embaralhado e nunca em 6
      let v; do { v = 1 + Math.floor(Math.random() * 9); } while (v === 6);
      valores[i] = v; mostrar(i, v, false);
      t.setAttribute("aria-valuenow", v); t.setAttribute("aria-valuetext", String(v));
      requestAnimationFrame(() => t.classList.remove("arrastando"));
      const col = t.closest(".tambor-col");
      col.querySelector(".tambor-seta.cima").addEventListener("click", () => { audio(); definir(i, valores[i] + 1); });
      col.querySelector(".tambor-seta.baixo").addEventListener("click", () => { audio(); definir(i, valores[i] - 1); });

      // arrastar na vertical (dedo ou mouse)
      let y0 = 0, v0 = 0, ultimo = 0, ativo = false;
      const altura = () => t.querySelector(".tambor-cilindro").getBoundingClientRect().height || 40;
      t.addEventListener("pointerdown", (e) => {
        audio(); ativo = true; y0 = e.clientY; v0 = valores[i]; ultimo = normal(v0);
        t.setPointerCapture(e.pointerId); t.classList.add("arrastando");
      });
      t.addEventListener("pointermove", (e) => {
        if (!ativo) return;
        const v = v0 - (e.clientY - y0) / altura();
        mostrar(i, v, false);
        const n = normal(v); if (n !== ultimo) { ultimo = n; somClique(); }
      });
      const soltar = (e) => {
        if (!ativo) return; ativo = false;
        const v = v0 - (e.clientY - y0) / altura();
        t.classList.remove("arrastando");
        valores[i] = Math.round(v); mostrar(i, valores[i]);
        const n = normal(valores[i]); t.setAttribute("aria-valuenow", n); t.setAttribute("aria-valuetext", String(n));
      };
      t.addEventListener("pointerup", soltar);
      t.addEventListener("pointercancel", soltar);

      // roda do mouse
      let acumulado = 0;
      t.addEventListener("wheel", (e) => {
        e.preventDefault(); audio();
        acumulado += e.deltaY;
        if (Math.abs(acumulado) >= 40) { definir(i, valores[i] + Math.sign(acumulado)); acumulado = 0; }
      }, {passive: false});

      // teclado
      t.addEventListener("keydown", (e) => {
        if (e.key === "ArrowUp") { e.preventDefault(); audio(); definir(i, valores[i] + 1); }
        if (e.key === "ArrowDown") { e.preventDefault(); audio(); definir(i, valores[i] - 1); }
        if (e.key === "Enter") { e.preventDefault(); botao.click(); }
      });
    });

    // ---------- abrir ----------
    const textoInicial = visor.textContent;
    const abrir = (comAtraso) => {
      cofre.classList.add("destravado"); somFerrolho();
      setTimeout(() => { cofre.classList.add("aberto"); somLuz(); }, comAtraso ? 380 : 0);
      try { sessionStorage.setItem(CHAVE, "1"); } catch (e) {}
      setTimeout(() => {
        liberar();
        const proxima = document.querySelector("main > section:nth-of-type(2)");
        if (proxima) proxima.scrollIntoView({behavior: calmo ? "auto" : "smooth"});
      }, 1400 + (comAtraso ? 380 : 0));
    };

    botao.addEventListener("click", () => {
      if (ocupado || cofre.classList.contains("aberto")) return;
      audio();
      const certo = atual().every((n, k) => n === SENHA[k]);
      cofre.classList.remove("erro", "certo", "adm-falha", "treme");
      void cofre.offsetWidth;
      if (certo) {
        ocupado = true; botao.disabled = true;
        cofre.classList.add("certo", "adm");
        visor.textContent = "COMBINAÇÃO CORRETA // ACESSO LIBERADO";
        setTimeout(() => abrir(true), 500);
        return;
      }
      tentativas++;
      if (leds[3 - tentativas]) leds[3 - tentativas].classList.add("apagado");
      if (tentativas < 3) {
        somErro();
        cofre.classList.add("erro", "treme");
        visor.textContent = "COMBINAÇÃO INVÁLIDA";
        if (navigator.vibrate) navigator.vibrate([40, 30, 40]);
        ocupado = true;
        setTimeout(() => { ocupado = false; cofre.classList.remove("treme"); }, 500);
        setTimeout(() => { if (!cofre.classList.contains("aberto")) { cofre.classList.remove("erro"); visor.textContent = textoInicial; } }, 1800);
        return;
      }
      // terceira errada: o ADM libera
      ocupado = true; botao.disabled = true;
      somErro();
      cofre.classList.add("adm-falha", "adm", "treme");
      visor.textContent = "3 TENTATIVAS EXCEDIDAS // ACESSO AUTORIZADO PELO ADM";
      setTimeout(() => cofre.classList.remove("treme"), 500);
      setTimeout(() => abrir(true), 1100);
    });

    // Tocar dentro do cofre aberto fecha de novo, pra brincar outra vez (sem travar a página).
    cofre.querySelector(".cofre-interior").addEventListener("click", () => {
      if (!cofre.classList.contains("aberto")) return;
      cofre.classList.remove("aberto", "destravado", "certo", "adm", "adm-falha", "erro");
      tentativas = 0; ocupado = false; botao.disabled = false;
      leds.forEach((l) => l.classList.remove("apagado"));
      visor.textContent = textoInicial;
      tambores.forEach((t, i) => { let v; do { v = 1 + Math.floor(Math.random() * 9); } while (v === 6); definir(i, v); });
    });

    if (jaAbriu) { cofre.classList.add("destravado", "aberto"); }
    else travar();
  }
}
