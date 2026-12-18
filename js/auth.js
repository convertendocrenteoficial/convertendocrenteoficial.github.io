// Autenticação e detecção de nível de acesso (Supabase) — GitHub Pages estático.
// Carrega @supabase/supabase-js via CDN oficial com versão fixada.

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
  for (const cb of listeners) {
    try {
      cb(snapshot);
    } catch (err) {
      console.error("[auth] erro em listener:", err);
    }
  }
}

export function getRedirectUrl(hash = "") {
  const isLocal =
    location.hostname === "localhost" || location.hostname === "127.0.0.1";
  const base = isLocal ? location.origin : SITE_URL.replace(/\/+$/, "");
  return `${base}/conteudos.html${hash}`;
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

export async function signUp({ nome, email, password }) {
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
      data: { nome: cleanName, full_name: cleanName },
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

export async function signOut() {
  if (!client) return;
  const { error } = await client.auth.signOut();
  if (error) throw error;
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

let modalEl = null;
let currentMode = "entrar";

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
        <div class="auth-sep" aria-hidden="true"><span>ou</span></div>
      </div>

      <form class="caixa-msg-form auth-form" data-auth-form novalidate>
        <label data-field="nome" hidden>
          Nome
          <input name="nome" type="text" autocomplete="name" maxlength="80" required>
        </label>
        <label data-field="email">
          E-mail
          <input name="email" type="email" autocomplete="email" maxlength="160" required>
        </label>
        <label data-field="password">
          <span data-pass-label>Senha</span>
          <input name="password" type="password" autocomplete="current-password" minlength="6" maxlength="128" required>
        </label>
        <label data-field="confirm" hidden>
          Confirmar nova senha
          <input name="confirm" type="password" autocomplete="new-password" minlength="6" maxlength="128" required>
        </label>
        <p class="caixa-msg-status auth-status" data-auth-status role="status" aria-live="polite"></p>
        <button type="submit" class="caixa-msg-enviar" data-auth-submit>Entrar</button>
        <p class="auth-lgpd" data-auth-lgpd hidden>
          Usamos seu nome e e-mail apenas para gerenciar sua conta e o acesso aos conteúdos, conforme a LGPD. Veja a <a href="privacidade.html">Política de Privacidade</a>.
        </p>
        <div class="auth-links" data-auth-links>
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

  const setStatus = (msg, tipo = "info") => {
    statusEl.textContent = msg || "";
    statusEl.dataset.tipo = msg ? tipo : "";
  };

  dialog.querySelector("[data-auth-fechar]").addEventListener("click", () => {
    closeAuthModal();
  });

  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) closeAuthModal();
  });

  dialog.querySelectorAll("[data-auth-tab]").forEach((btn) => {
    btn.addEventListener("click", () => setModalMode(btn.dataset.authTab));
  });

  dialog.querySelectorAll("[data-auth-go]").forEach((btn) => {
    btn.addEventListener("click", () => setModalMode(btn.dataset.authGo));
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

    submitBtn.disabled = true;
    try {
      if (currentMode === "entrar") {
        await signIn({ email, password });
        form.reset();
        closeAuthModal();
      } else if (currentMode === "cadastro") {
        const data = await signUp({ nome, email, password });
        if (data?.user && !data?.session) {
          setStatus(
            "Conta criada! Verifique seu e-mail e clique no link de confirmação para entrar.",
            "ok"
          );
          form.reset();
        } else {
          form.reset();
          closeAuthModal();
        }
      } else if (currentMode === "recuperar") {
        await resetPassword(email);
        setStatus(
          "Se este e-mail estiver cadastrado, enviamos um link para redefinir sua senha. Confira também a caixa de spam.",
          "ok"
        );
      } else if (currentMode === "nova-senha") {
        if (password !== confirm) {
          throw new Error("As duas senhas não conferem.");
        }
        await updatePassword(password);
        setStatus("Senha atualizada com sucesso! Você já pode continuar navegando.", "ok");
        form.reset();
        setTimeout(() => closeAuthModal(), 1200);
      }
    } catch (err) {
      const msg =
        err?.message === "As duas senhas não conferem." ||
        err?.message === "Informe seu nome." ||
        err?.message === "Preencha seu e-mail e sua senha."
          ? err.message
          : traduzirErro(err);
      setStatus(msg, "erro");
    } finally {
      submitBtn.disabled = false;
    }
  });

  onAuthChange(() => syncModalState());
  return dialog;
}

function setModalMode(mode) {
  const valid = ["entrar", "cadastro", "recuperar", "nova-senha"];
  currentMode = valid.includes(mode) ? mode : "entrar";
  const dialog = ensureModal();

  const titulo = dialog.querySelector("#auth-titulo");
  const tabs = dialog.querySelector("[data-auth-tabs]");
  const oauth = dialog.querySelector("[data-auth-oauth]");
  const fNome = dialog.querySelector('[data-field="nome"]');
  const fEmail = dialog.querySelector('[data-field="email"]');
  const fPass = dialog.querySelector('[data-field="password"]');
  const fConfirm = dialog.querySelector('[data-field="confirm"]');
  const passInput = fPass.querySelector("input");
  const submitBtn = dialog.querySelector("[data-auth-submit]");
  const lgpd = dialog.querySelector("[data-auth-lgpd]");
  const goRec = dialog.querySelector('[data-auth-go="recuperar"]');
  const goEnt = dialog.querySelector('[data-auth-go="entrar"]');
  const statusEl = dialog.querySelector("[data-auth-status]");

  statusEl.textContent = "";
  statusEl.dataset.tipo = "";

  const isAuthTab = currentMode === "entrar" || currentMode === "cadastro";
  tabs.hidden = !isAuthTab;
  dialog.querySelectorAll("[data-auth-tab]").forEach((btn) => {
    btn.setAttribute("aria-selected", String(btn.dataset.authTab === currentMode));
  });

  oauth.hidden = !(ENABLE_GOOGLE_LOGIN && isAuthTab && state.configured);

  fNome.hidden = currentMode !== "cadastro";
  fEmail.hidden = currentMode === "nova-senha";
  fPass.hidden = currentMode === "recuperar";
  fConfirm.hidden = currentMode !== "nova-senha";
  lgpd.hidden = currentMode !== "cadastro";

  goRec.hidden = currentMode !== "entrar";
  goEnt.hidden = currentMode !== "recuperar";

  fNome.querySelector("input").required = !fNome.hidden;
  fEmail.querySelector("input").required = !fEmail.hidden;
  passInput.required = !fPass.hidden;
  fConfirm.querySelector("input").required = !fConfirm.hidden;

  const passLabel = fPass.querySelector("[data-pass-label]");
  if (currentMode === "entrar") {
    titulo.textContent = "Entrar";
    submitBtn.textContent = "Entrar";
    passInput.autocomplete = "current-password";
    if (passLabel) passLabel.textContent = "Senha";
  } else if (currentMode === "cadastro") {
    titulo.textContent = "Criar conta";
    submitBtn.textContent = "Criar conta";
    passInput.autocomplete = "new-password";
    if (passLabel) passLabel.textContent = "Senha (mínimo 6 caracteres)";
  } else if (currentMode === "recuperar") {
    titulo.textContent = "Recuperar senha";
    submitBtn.textContent = "Enviar link de recuperação";
  } else if (currentMode === "nova-senha") {
    titulo.textContent = "Definir nova senha";
    submitBtn.textContent = "Salvar nova senha";
    passInput.autocomplete = "new-password";
    if (passLabel) passLabel.textContent = "Nova senha (mínimo 6 caracteres)";
  }

  syncModalState();
}

function syncModalState() {
  if (!modalEl) return;
  const aviso = modalEl.querySelector("[data-auth-config]");
  const submitBtn = modalEl.querySelector("[data-auth-submit]");
  const oauth = modalEl.querySelector("[data-auth-oauth]");
  const isAuthTab = currentMode === "entrar" || currentMode === "cadastro";

  if (!state.loading && !state.configured) {
    aviso.textContent =
      state.configError || "Autenticação indisponível no momento.";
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
