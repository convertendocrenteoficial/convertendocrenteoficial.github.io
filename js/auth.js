// Autenticação e detecção de nível de acesso (Supabase) — GitHub Pages estático.
// Carrega @supabase/supabase-js via CDN oficial com versão fixada.
// Usa SOMENTE a chave pública (anon/publishable). A proteção real dos conteúdos é a RLS no Supabase.

import {
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  ENABLE_GOOGLE_LOGIN,
  SITE_URL,
} from "./supabase-config.js";

const SUPABASE_CDN =
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/dist/umd/supabase.min.js";
const ROLES_VALIDOS = new Set(["membro", "debates", "admin"]);

const state = {
  loading: true,
  configured: false,
  configError: null,
  user: null,
  profile: null,
  role: null,
  isRecovery: false,
};

let client = null;
let initPromise = null;
const listeners = new Set();

export function isConfigured() {
  return (
    typeof SUPABASE_URL === "string" &&
    SUPABASE_URL.startsWith("https://") &&
    typeof SUPABASE_ANON_KEY === "string" &&
    SUPABASE_ANON_KEY.trim().length > 20 &&
    SUPABASE_ANON_KEY.trim() !== "COLE_AQUI_SUA_CHAVE_PUBLICA"
  );
}

export function getState() {
  return { ...state };
}

export function getClient() {
  return client;
}

export function onAuthChange(cb) {
  listeners.add(cb);
  cb(getState());
  return () => listeners.delete(cb);
}

function notify() {
  const snapshot = getState();
  // Avisa o indicador de conta do cabeçalho (navegacao.js) sem acoplar os arquivos.
  try {
    window.dispatchEvent(new CustomEvent("cc-auth", { detail: { user: snapshot.user, profile: snapshot.profile } }));
  } catch (_) {}
  for (const cb of listeners) {
    try {
      cb(snapshot);
    } catch (err) {
      console.error("[auth] erro em listener:", err);
    }
  }
}

// Volta sempre para a página Conteúdos do MESMO endereço onde a pessoa está
// (GitHub Pages, app instalado ou teste local). Precisa estar em Auth → URL Configuration → Redirect URLs.
export function getRedirectUrl(hash = "") {
  const origem =
    location.origin && location.origin !== "null"
      ? location.origin
      : SITE_URL.replace(/\/+$/, "");
  return `${origem}/conteudos.html${hash}`;
}

// Navegador interno de apps (WhatsApp, Instagram, Facebook): o Google costuma bloquear login ali.
export function emNavegadorDeApp() {
  const ua = navigator.userAgent || "";
  return /WhatsApp|Instagram|FBAN|FBAV|FB_IAB|Line\/|; wv\)/i.test(ua);
}

// Lista pública de turmas ativas (para o cadastro). Sem a tabela ainda, usa a Turma 1 como padrão.
const TURMAS_PADRAO = [{ id: null, slug: "turma-1", nome: "Turma 1 — A Semente", aceita_solicitacoes: true }];
let turmasPromise = null;
export function listarTurmas({ recarregar = false } = {}) {
  if (turmasPromise && !recarregar) return turmasPromise;
  turmasPromise = (async () => {
    await initAuth();
    if (!client) return TURMAS_PADRAO;
    try {
      const { data, error } = await client
        .from("turmas")
        .select("id, slug, nome, descricao, ordem, aceita_solicitacoes")
        .eq("ativa", true)
        .order("ordem", { ascending: true });
      if (error || !data || !data.length) return TURMAS_PADRAO;
      return data;
    } catch (_) {
      return TURMAS_PADRAO;
    }
  })();
  return turmasPromise;
}

export function traduzirErro(err) {
  const raw = String(err?.message || err?.error_description || err || "").trim();
  const msg = raw.toLowerCase();
  if (!raw) return "Ocorreu um erro inesperado. Tente novamente.";
  if (msg.includes("invalid login credentials"))
    return "E-mail ou senha incorretos.";
  if (msg.includes("email not confirmed"))
    return "Confirme seu e-mail pelo link enviado antes de entrar.";
  if (msg.includes("user already registered") || msg.includes("already exists"))
    return "Já existe uma conta cadastrada com este e-mail.";
  if (msg.includes("password should be at least") || msg.includes("weak password"))
    return "A senha precisa ter pelo menos 6 caracteres.";
  if (msg.includes("unable to validate email") || msg.includes("invalid email"))
    return "Informe um endereço de e-mail válido.";
  if (
    msg.includes("rate limit") ||
    msg.includes("too many requests") ||
    msg.includes("for security purposes")
  ) {
    return "Muitas tentativas em sequência. Aguarde alguns instantes e tente de novo.";
  }
  if (msg.includes("token has expired") || (msg.includes("otp") && msg.includes("invalid")))
    return "Código inválido ou expirado. Peça um novo link/código.";
  if (msg.includes("signups not allowed"))
    return "Não encontramos uma conta com este e-mail. Use a aba Criar conta.";
  if (msg.includes("turma indispon"))
    return "Essa turma não está aceitando novas solicitações agora.";
  if (msg.includes("new password should be different"))
    return "A nova senha precisa ser diferente da senha atual.";
  if (msg.includes("auth session missing"))
    return "Sua sessão expirou ou o link não é mais válido. Solicite um novo link.";
  if (msg.includes("network") || msg.includes("failed to fetch"))
    return "Sem conexão no momento. Verifique sua internet e tente novamente.";
  if (msg.includes("provider is not enabled"))
    return "Este método de login ainda não está ativado.";
  if (msg.includes("permission denied") || msg.includes("row-level security"))
    return "Você não tem permissão para realizar esta ação.";
  if (msg.includes("pendente") || msg.includes("duplicate key"))
    return "Já existe uma solicitação registrada para a sua conta.";
  return "Não foi possível concluir a operação. Tente novamente em instantes.";
}

function loadSupabaseScript() {
  if (window.supabase && typeof window.supabase.createClient === "function") {
    return Promise.resolve(window.supabase);
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${SUPABASE_CDN}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(window.supabase), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error("Falha ao carregar o SDK do Supabase.")),
        { once: true }
      );
      return;
    }
    const s = document.createElement("script");
    s.src = SUPABASE_CDN;
    s.async = true;
    s.crossOrigin = "anonymous";
    s.onload = () => {
      if (window.supabase && typeof window.supabase.createClient === "function") {
        resolve(window.supabase);
      } else {
        reject(new Error("SDK do Supabase indisponível."));
      }
    };
    s.onerror = () => reject(new Error("Falha ao carregar o SDK do Supabase."));
    document.head.appendChild(s);
  });
}

function detectRecoveryFromUrl() {
  const hash = location.hash || "";
  const search = location.search || "";
  return (
    /(?:^|[#&])type=recovery(?:&|$)/.test(hash) ||
    /(?:^|[?&])type=recovery(?:&|$)/.test(search)
  );
}

async function fetchProfile(user) {
  if (!client || !user) return null;
  try {
    const { data, error } = await client
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();
    if (error) {
      console.warn("[auth] não foi possível ler public.profiles:", error.message);
      return null;
    }
    return data || null;
  } catch (err) {
    console.warn("[auth] erro ao consultar perfil:", err);
    return null;
  }
}

export function getDisplayName(user, profile) {
  const nome =
    profile?.nome ||
    profile?.full_name ||
    profile?.name ||
    user?.user_metadata?.nome ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    "";
  if (String(nome).trim()) return String(nome).trim();
  if (user?.email) return String(user.email).split("@")[0];
  return "Membro";
}

function normalizarRole(profile) {
  const raw = String(profile?.role || "").trim().toLowerCase();
  return ROLES_VALIDOS.has(raw) ? raw : "membro";
}

async function applySession(session, event) {
  const user = session?.user || null;
  state.user = user;
  if (event === "PASSWORD_RECOVERY") {
    state.isRecovery = true;
  } else if (event === "SIGNED_OUT" || event === "USER_UPDATED") {
    state.isRecovery = false;
  }
  if (user) {
    state.profile = await fetchProfile(user);
    state.role = normalizarRole(state.profile);
  } else {
    state.profile = null;
    state.role = null;
  }
  state.loading = false;
  notify();

  if (state.isRecovery && user) {
    openAuthModal("nova-senha");
  }
}

export async function initAuth() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const recoveryInUrl = detectRecoveryFromUrl();
    if (!isConfigured()) {
      state.configured = false;
      state.configError =
        "A Área de Membros ainda está aguardando a chave pública (SUPABASE_ANON_KEY) em js/supabase-config.js.";
      state.loading = false;
      notify();
      return;
    }

    try {
      const sdk = await loadSupabaseScript();
      client = sdk.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });
      state.configured = true;
      state.configError = null;
    } catch (err) {
      state.configured = false;
      state.configError =
        "Não foi possível carregar o serviço de autenticação. Verifique sua conexão e recarregue a página.";
      state.loading = false;
      notify();
      return;
    }

    client.auth.onAuthStateChange((event, session) => {
      // Evita bloquear o callback interno do Supabase com consultas síncronas.
      setTimeout(() => {
        applySession(session, event);
      }, 0);
    });

    try {
      const { data, error } = await client.auth.getSession();
      if (error) {
        console.warn("[auth] erro ao obter sessão:", error.message);
      }
      if (recoveryInUrl) state.isRecovery = true;
      await applySession(data?.session || null, recoveryInUrl ? "PASSWORD_RECOVERY" : "INITIAL_SESSION");
    } catch (err) {
      state.loading = false;
      notify();
    }
  })();
  return initPromise;
}

export async function refreshProfile() {
  if (!state.user) return null;
  state.profile = await fetchProfile(state.user);
  state.role = normalizarRole(state.profile);
  notify();
  return state.profile;
}

export async function signUp({ nome, email, password, turmaId = null, whatsapp = "" }) {
  if (!client) throw new Error(state.configError || "Serviço indisponível.");
  const cleanName = String(nome || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (cleanName.length < 2) throw new Error("Informe seu nome.");
  if (!cleanEmail || !cleanEmail.includes("@"))
    throw new Error("Informe um endereço de e-mail válido.");
  if (!password || password.length < 6)
    throw new Error("A senha precisa ter pelo menos 6 caracteres.");

  const { data, error } = await client.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      data: {
        nome: cleanName,
        full_name: cleanName,
        // Guardados para concluir o pedido de turma no primeiro login (após confirmar o e-mail).
        turma_id: turmaId || null,
        whatsapp: String(whatsapp || "").trim() || null,
      },
      emailRedirectTo: getRedirectUrl(),
    },
  });
  if (error) throw error;
  return data;
}

export async function signIn({ email, password }) {
  if (!client) throw new Error(state.configError || "Serviço indisponível.");
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail || !password)
    throw new Error("Preencha seu e-mail e sua senha.");
  const { data, error } = await client.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });
  if (error) throw error;
  return data;
}

// Sair: encerra a sessão, limpa tudo que é do usuário neste aparelho (memória, storage local,
// caches do app instalado) e recarrega a página Conteúdos já no estado deslogado.
export async function signOut({ destino = "conteudos.html" } = {}) {
  try {
    if (client) {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) console.warn("[auth] signOut:", error.message);
    }
  } catch (err) {
    console.warn("[auth] signOut falhou, limpando localmente:", err);
  }
  limparDadosLocais();
  state.user = null;
  state.profile = null;
  state.role = null;
  state.isRecovery = false;
  notify();
  try {
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ tipo: "limpar-privado" });
    }
  } catch (_) {}
  if (destino) location.replace(destino);
}

export function limparDadosLocais() {
  for (const area of [localStorage, sessionStorage]) {
    try {
      const chaves = [];
      for (let i = 0; i < area.length; i++) {
        const k = area.key(i);
        if (k && (k.startsWith("sb-") || k.startsWith("cc-membros"))) chaves.push(k);
      }
      chaves.forEach((k) => area.removeItem(k));
    } catch (_) {}
  }
}

// Atalho sem senha: link mágico (e código de 6 dígitos, se o modelo de e-mail tiver {{ .Token }}).
export async function sendMagicLink(email) {
  if (!client) throw new Error(state.configError || "Serviço indisponível.");
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes("@"))
    throw new Error("Informe um endereço de e-mail válido.");
  const { error } = await client.auth.signInWithOtp({
    email: cleanEmail,
    options: { emailRedirectTo: getRedirectUrl(), shouldCreateUser: true },
  });
  if (error) throw error;
}

export async function verifyEmailCode(email, token) {
  if (!client) throw new Error(state.configError || "Serviço indisponível.");
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanToken = String(token || "").replace(/\D/g, "");
  if (cleanToken.length < 6) throw new Error("Digite o código de 6 dígitos que chegou no e-mail.");
  const { data, error } = await client.auth.verifyOtp({ email: cleanEmail, token: cleanToken, type: "email" });
  if (error) throw error;
  return data;
}

export async function resetPassword(email) {
  if (!client) throw new Error(state.configError || "Serviço indisponível.");
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes("@"))
    throw new Error("Informe um endereço de e-mail válido.");
  const { error } = await client.auth.resetPasswordForEmail(cleanEmail, {
    redirectTo: getRedirectUrl("#nova-senha"),
  });
  if (error) throw error;
}

export async function updatePassword(newPassword) {
  if (!client) throw new Error(state.configError || "Serviço indisponível.");
  if (!newPassword || newPassword.length < 6)
    throw new Error("A nova senha precisa ter pelo menos 6 caracteres.");
  const { data, error } = await client.auth.updateUser({ password: newPassword });
  if (error) throw error;
  state.isRecovery = false;
  if (location.hash === "#nova-senha" || location.hash.includes("type=recovery")) {
    history.replaceState(null, "", location.pathname + location.search);
  }
  notify();
  return data;
}

export async function signInWithGoogle() {
  if (!ENABLE_GOOGLE_LOGIN) throw new Error("Login com Google desativado.");
  if (!client) throw new Error(state.configError || "Serviço indisponível.");
  const { error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: getRedirectUrl() },
  });
  if (error) throw error;
}

/* ===================== MODAL DE AUTENTICAÇÃO ===================== */
// Modos: entrar | cadastro | link (sem senha) | recuperar | nova-senha

let modalEl = null;
let currentMode = "entrar";
let linkEnviado = false;

const MODOS = ["entrar", "cadastro", "link", "recuperar", "nova-senha"];
const MSGS_LOCAIS = new Set([
  "As duas senhas não conferem.",
  "Informe seu nome.",
  "Preencha seu e-mail e sua senha.",
  "Escolha sua turma.",
  "Informe um endereço de e-mail válido.",
  "A senha precisa ter pelo menos 6 caracteres.",
  "A nova senha precisa ter pelo menos 6 caracteres.",
  "Digite o código de 6 dígitos que chegou no e-mail.",
  "Informe o WhatsApp com DDD (só números).",
]);

function validarWhatsapp(valor) {
  const digitos = String(valor || "").replace(/\D/g, "");
  if (!digitos) return "";
  if (digitos.length < 10 || digitos.length > 13) throw new Error("Informe o WhatsApp com DDD (só números).");
  return digitos;
}

export async function preencherSelectTurmas(select, { incluirSemTurma = true, selecionado = "" } = {}) {
  const turmas = await listarTurmas();
  const opcoes = [];
  const vazio = document.createElement("option");
  vazio.value = "";
  vazio.textContent = "Escolha sua turma";
  vazio.disabled = true;
  opcoes.push(vazio);
  for (const t of turmas) {
    if (t.aceita_solicitacoes === false) continue;
    const o = document.createElement("option");
    o.value = t.id == null ? `slug:${t.slug}` : String(t.id);
    o.textContent = t.nome;
    opcoes.push(o);
  }
  if (incluirSemTurma) {
    const o = document.createElement("option");
    o.value = "nenhuma";
    o.textContent = "Ainda não estou em turma / Quero solicitar entrada";
    opcoes.push(o);
  }
  select.replaceChildren(...opcoes);
  select.value = selecionado && [...select.options].some((o) => o.value === selecionado) ? selecionado : "";
  if (!select.value) vazio.selected = true;
}

function ensureModal() {
  if (modalEl) return modalEl;

  const dialog = document.createElement("dialog");
  dialog.className = "caixa-msg auth-dialog";
  dialog.id = "auth-dialog";
  dialog.setAttribute("aria-labelledby", "auth-titulo");

  dialog.innerHTML = `
    <div class="auth-box">
      <button type="button" class="caixa-msg-fechar" data-auth-fechar aria-label="Fechar">×</button>
      <p class="auth-kicker">Área de Membros</p>
      <h2 id="auth-titulo">Entrar</h2>
      <div class="auth-tabs" role="tablist" aria-label="Opções de acesso" data-auth-tabs>
        <button type="button" role="tab" data-auth-tab="entrar" aria-selected="true">Entrar</button>
        <button type="button" role="tab" data-auth-tab="cadastro" aria-selected="false">Criar conta</button>
      </div>
      <p class="auth-aviso-config" data-auth-config hidden></p>

      <div class="auth-oauth" data-auth-oauth hidden>
        <button type="button" class="auth-google" data-auth-google>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
            <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.2-1.5 3.6-5.4 3.6-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"/>
          </svg>
          <span>Continuar com Google</span>
        </button>
        <p class="auth-nota-app" data-auth-nota-app>Abriu pelo WhatsApp? Se o Google não deixar entrar, abra este link no Chrome ou no Safari, ou use seu e-mail aqui embaixo.</p>
        <div class="auth-sep" aria-hidden="true"><span>ou com e-mail</span></div>
      </div>

      <form class="caixa-msg-form auth-form" data-auth-form novalidate>
        <label data-field="nome" hidden>
          Nome ou apelido (como aparece no grupo)
          <input name="nome" type="text" autocomplete="nickname" maxlength="80" required>
        </label>
        <label data-field="email">
          E-mail
          <input name="email" type="email" autocomplete="email" inputmode="email" maxlength="160" required>
        </label>
        <label data-field="password">
          <span data-pass-label>Senha</span>
          <span class="auth-senha">
            <input name="password" type="password" autocomplete="current-password" minlength="6" maxlength="128" required>
            <button type="button" class="auth-ver-senha" data-auth-ver="password" aria-pressed="false">Mostrar</button>
          </span>
        </label>
        <label data-field="confirm" hidden>
          Confirmar nova senha
          <span class="auth-senha">
            <input name="confirm" type="password" autocomplete="new-password" minlength="6" maxlength="128" required>
            <button type="button" class="auth-ver-senha" data-auth-ver="confirm" aria-pressed="false">Mostrar</button>
          </span>
        </label>
        <label data-field="turma" hidden>
          Turma
          <select name="turma" required><option value="">Carregando turmas…</option></select>
        </label>
        <label data-field="whatsapp" hidden>
          WhatsApp com DDD (opcional)
          <input name="whatsapp" type="tel" autocomplete="tel" inputmode="tel" maxlength="20" placeholder="(61) 99999-9999">
        </label>
        <label data-field="codigo" hidden>
          Código de 6 dígitos (se veio no e-mail)
          <input name="codigo" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="8" pattern="[0-9]*">
        </label>
        <p class="caixa-msg-status auth-status" data-auth-status role="status" aria-live="polite"></p>
        <button type="submit" class="caixa-msg-enviar" data-auth-submit>Entrar</button>
        <p class="auth-lgpd" data-auth-lgpd hidden>
          Seus dados servem só para liberar e organizar seu acesso por turma (LGPD). <a href="privacidade.html">Privacidade</a>.
        </p>
        <div class="auth-links" data-auth-links>
          <button type="button" class="auth-link" data-auth-go="link">Entrar sem senha (link no e-mail)</button>
          <button type="button" class="auth-link" data-auth-go="recuperar">Esqueci minha senha</button>
          <button type="button" class="auth-link" data-auth-go="entrar" hidden>Voltar para entrar</button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(dialog);
  modalEl = dialog;

  const form = dialog.querySelector("[data-auth-form]");
  const statusEl = dialog.querySelector("[data-auth-status]");
  const submitBtn = dialog.querySelector("[data-auth-submit]");
  const googleBtn = dialog.querySelector("[data-auth-google]");
  const notaApp = dialog.querySelector("[data-auth-nota-app]");
  if (emNavegadorDeApp()) notaApp.classList.add("auth-nota-app-destaque");

  const setStatus = (msg, tipo = "info") => {
    statusEl.textContent = msg || "";
    statusEl.dataset.tipo = msg ? tipo : "";
  };

  dialog.querySelector("[data-auth-fechar]").addEventListener("click", () => closeAuthModal());
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) closeAuthModal();
  });
  dialog.querySelectorAll("[data-auth-tab]").forEach((btn) => {
    btn.addEventListener("click", () => setModalMode(btn.dataset.authTab));
  });
  dialog.querySelectorAll("[data-auth-go]").forEach((btn) => {
    btn.addEventListener("click", () => setModalMode(btn.dataset.authGo));
  });
  dialog.querySelectorAll("[data-auth-ver]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = form.elements[btn.dataset.authVer];
      const mostrar = input.type === "password";
      input.type = mostrar ? "text" : "password";
      btn.textContent = mostrar ? "Ocultar" : "Mostrar";
      btn.setAttribute("aria-pressed", String(mostrar));
      btn.setAttribute("aria-label", mostrar ? "Ocultar senha" : "Mostrar senha");
    });
  });

  googleBtn.addEventListener("click", async () => {
    setStatus("");
    googleBtn.disabled = true;
    try {
      await signInWithGoogle();
    } catch (err) {
      setStatus(traduzirErro(err), "erro");
      googleBtn.disabled = false;
    }
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    setStatus("");
    if (!state.configured) {
      setStatus(state.configError || "Autenticação indisponível no momento.", "erro");
      return;
    }

    const fd = new FormData(form);
    const nome = String(fd.get("nome") || "");
    const email = String(fd.get("email") || "");
    const password = String(fd.get("password") || "");
    const confirm = String(fd.get("confirm") || "");
    const turma = String(fd.get("turma") || "");
    const codigo = String(fd.get("codigo") || "");

    submitBtn.disabled = true;
    try {
      if (currentMode === "entrar") {
        await signIn({ email, password });
        form.reset();
        closeAuthModal();
      } else if (currentMode === "cadastro") {
        if (!turma) throw new Error("Escolha sua turma.");
        const whatsapp = validarWhatsapp(fd.get("whatsapp"));
        const turmaId = /^\d+$/.test(turma) ? Number(turma) : null;
        const data = await signUp({ nome, email, password, turmaId, whatsapp });
        if (data?.user && !data?.session) {
          setStatus(
            "Conta criada! Enviamos um link de confirmação para o seu e-mail. Abra o link para concluir (confira o spam).",
            "ok"
          );
          form.reset();
        } else {
          form.reset();
          closeAuthModal();
        }
      } else if (currentMode === "link") {
        if (linkEnviado && codigo.trim()) {
          await verifyEmailCode(email, codigo);
          form.reset();
          linkEnviado = false;
          closeAuthModal();
        } else {
          await sendMagicLink(email);
          linkEnviado = true;
          dialog.querySelector('[data-field="codigo"]').hidden = false;
          submitBtn.textContent = "Confirmar código";
          setStatus(
            "Pronto! Enviamos um link de acesso para o seu e-mail. Abra o link neste aparelho, ou digite aqui o código, se ele vier no e-mail.",
            "ok"
          );
        }
      } else if (currentMode === "recuperar") {
        await resetPassword(email);
        setStatus(
          "Se este e-mail estiver cadastrado, enviamos um link para criar uma nova senha. Confira também o spam.",
          "ok"
        );
      } else if (currentMode === "nova-senha") {
        if (password !== confirm) throw new Error("As duas senhas não conferem.");
        await updatePassword(password);
        setStatus("Senha atualizada! Você já pode continuar.", "ok");
        form.reset();
        setTimeout(() => closeAuthModal(), 1200);
      }
    } catch (err) {
      setStatus(MSGS_LOCAIS.has(err?.message) ? err.message : traduzirErro(err), "erro");
    } finally {
      submitBtn.disabled = false;
    }
  });

  onAuthChange(() => syncModalState());
  return dialog;
}

function setModalMode(mode) {
  currentMode = MODOS.includes(mode) ? mode : "entrar";
  linkEnviado = false;
  const dialog = ensureModal();
  const q = (sel) => dialog.querySelector(sel);

  const titulo = q("#auth-titulo");
  const tabs = q("[data-auth-tabs]");
  const campos = {
    nome: q('[data-field="nome"]'),
    email: q('[data-field="email"]'),
    password: q('[data-field="password"]'),
    confirm: q('[data-field="confirm"]'),
    turma: q('[data-field="turma"]'),
    whatsapp: q('[data-field="whatsapp"]'),
    codigo: q('[data-field="codigo"]'),
  };
  const passInput = campos.password.querySelector("input");
  const submitBtn = q("[data-auth-submit]");
  const statusEl = q("[data-auth-status]");

  statusEl.textContent = "";
  statusEl.dataset.tipo = "";

  const isAuthTab = currentMode === "entrar" || currentMode === "cadastro";
  tabs.hidden = !isAuthTab;
  dialog.querySelectorAll("[data-auth-tab]").forEach((btn) => {
    btn.setAttribute("aria-selected", String(btn.dataset.authTab === currentMode));
  });

  const visiveis = {
    entrar: ["email", "password"],
    cadastro: ["nome", "email", "password", "turma", "whatsapp"],
    link: ["email"],
    recuperar: ["email"],
    "nova-senha": ["password", "confirm"],
  }[currentMode];
  for (const [nome, label] of Object.entries(campos)) {
    label.hidden = !visiveis.includes(nome);
    const input = label.querySelector("input, select");
    input.required = !label.hidden && nome !== "whatsapp" && nome !== "codigo";
  }
  // Volta a senha para oculta ao trocar de modo.
  dialog.querySelectorAll("[data-auth-ver]").forEach((btn) => {
    const input = dialog.querySelector(`[name="${btn.dataset.authVer}"]`);
    input.type = "password";
    btn.textContent = "Mostrar";
    btn.setAttribute("aria-pressed", "false");
    btn.setAttribute("aria-label", "Mostrar senha");
  });

  q("[data-auth-lgpd]").hidden = currentMode !== "cadastro";
  q('[data-auth-go="recuperar"]').hidden = currentMode !== "entrar";
  q('[data-auth-go="link"]').hidden = currentMode !== "entrar";
  q('[data-auth-go="entrar"]').hidden = !(currentMode === "recuperar" || currentMode === "link");

  if (currentMode === "cadastro") {
    preencherSelectTurmas(campos.turma.querySelector("select")).catch(() => {});
  }

  const passLabel = campos.password.querySelector("[data-pass-label]");
  const textos = {
    entrar: ["Entrar", "Entrar", "current-password", "Senha"],
    cadastro: ["Criar conta", "Criar conta", "new-password", "Senha (mínimo 6 caracteres)"],
    link: ["Entrar sem senha", "Enviar link de acesso", null, null],
    recuperar: ["Recuperar senha", "Enviar link de recuperação", null, null],
    "nova-senha": ["Definir nova senha", "Salvar nova senha", "new-password", "Nova senha (mínimo 6 caracteres)"],
  }[currentMode];
  titulo.textContent = textos[0];
  submitBtn.textContent = textos[1];
  if (textos[2]) passInput.autocomplete = textos[2];
  if (textos[3] && passLabel) passLabel.textContent = textos[3];

  syncModalState();
}

function syncModalState() {
  if (!modalEl) return;
  const aviso = modalEl.querySelector("[data-auth-config]");
  const submitBtn = modalEl.querySelector("[data-auth-submit]");
  const oauth = modalEl.querySelector("[data-auth-oauth]");
  const isAuthTab = currentMode === "entrar" || currentMode === "cadastro";

  if (!state.loading && !state.configured) {
    aviso.textContent = state.configError || "Autenticação indisponível no momento.";
    aviso.hidden = false;
    submitBtn.disabled = true;
    oauth.hidden = true;
  } else {
    aviso.hidden = true;
    submitBtn.disabled = state.loading;
    oauth.hidden = !(ENABLE_GOOGLE_LOGIN && isAuthTab && state.configured);
  }
}

export function openAuthModal(mode = "entrar") {
  const dialog = ensureModal();
  setModalMode(mode);
  const abrir = () => {
    if (!dialog.open) dialog.showModal();
  };
  const vt = document.activeViewTransition;
  if (vt && vt.finished) {
    vt.finished.catch(() => {}).then(abrir);
  } else {
    abrir();
  }
}

export function closeAuthModal() {
  if (modalEl && modalEl.open) {
    modalEl.close();
  }
  if (location.hash === "#entrar" || location.hash === "#cadastro") {
    history.replaceState(null, "", location.pathname + location.search);
  }
}
