// Autenticação da Área de Membros (Supabase) — site estático em https://convertendocrente.com.br
// Dois caminhos, os dois sem senha:
//   1) Código numérico no e-mail (6 a 8 dígitos, conforme o Supabase) (signInWithOtp -> verifyOtp type "email"). O modelo de e-mail
//      do Supabase envia só {{ .Token }}, então não dependemos de link clicável.
//   2) "Continuar com Google" (signInWithOAuth), voltando para a mesma página onde a pessoa estava.
// Usa SOMENTE a chave pública (publishable/anon). A proteção real dos conteúdos é a RLS no Supabase.

import { SUPABASE_URL, SUPABASE_ANON_KEY, ENABLE_GOOGLE_LOGIN, SITE_URL } from "./supabase-config.js";
import { modoMembroNovo, clienteDoModo, papelNoModo, encerrarModoMembroNovo } from "./modo-membro-novo.js";

const SUPABASE_CDN = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/dist/umd/supabase.min.js";
const ROLES_VALIDOS = new Set(["membro", "debates", "admin"]);
const ESPERA_REENVIO = 60; // segundos
const CHAVE_VOLTAR = "cc-membros-voltar";

const state = {
  loading: true,
  configured: false,
  configError: null,
  user: null,
  profile: null,
  role: null,
  authError: null, // erro devolvido pelo Google/Supabase no retorno do login
};

let client = null;
let initPromise = null;
const listeners = new Set();

export function isConfigured() {
  return (
    typeof SUPABASE_URL === "string" &&
    SUPABASE_URL.startsWith("https://") &&
    typeof SUPABASE_ANON_KEY === "string" &&
    SUPABASE_ANON_KEY.trim().length > 20
  );
}

export function getState() {
  return { ...state };
}

// No modo "Ver como membro novo" (só admin), as páginas recebem o cliente de ensaio, que nunca grava no banco.
export function getClient() {
  return client && modoMembroNovo() ? clienteDoModo(client) : client;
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

// Há sessão guardada neste aparelho? (leitura síncrona, para não piscar a vitrine antes da hora)
export function temSessaoLocal() {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && /^sb-.+-auth-token$/.test(k) && localStorage.getItem(k)) return true;
    }
  } catch (_) {}
  return false;
}

// Volta para a MESMA página onde a pessoa estava, no domínio atual (convertendocrente.com.br,
// app instalado ou teste local). Precisa estar liberado em Auth → URL Configuration → Redirect URLs.
export function getRedirectUrl() {
  const origem = location.origin && location.origin !== "null" ? location.origin : SITE_URL.replace(/\/+$/, "");
  return origem + location.pathname;
}

// Navegador interno de apps (WhatsApp, Instagram, Facebook): o Google costuma bloquear login ali.
export function emNavegadorDeApp() {
  return /WhatsApp|Instagram|FBAN|FBAV|FB_IAB|Line\/|; wv\)/i.test(navigator.userAgent || "");
}

// Detalhe técnico real (status HTTP + mensagem do Supabase), para diagnosticar sem abrir o console.
export function detalheErro(err) {
  const status = err?.status || err?.statusCode || "";
  const codigo = err?.code || err?.error_code || "";
  const raw = String(err?.message || err?.error_description || err || "").trim();
  const partes = [status ? `HTTP ${status}` : "", codigo && codigo !== raw ? String(codigo) : "", raw].filter(Boolean);
  return partes.length ? `Detalhe: ${partes.join(" · ")}` : "";
}

export function traduzirErro(err, { comDetalhe = false } = {}) {
  const base = traduzirErroBase(err);
  const det = comDetalhe ? detalheErro(err) : "";
  return det ? `${base} (${det})` : base;
}

function traduzirErroBase(err) {
  const raw = String(err?.message || err?.error_description || err || "").trim();
  const msg = raw.toLowerCase();
  const status = Number(err?.status || err?.statusCode || 0);
  if (!raw) return "Ocorreu um erro inesperado. Tente novamente.";
  if (msg.includes("invalid api key") || msg.includes("no api key") || msg.includes("unregistered api key") || msg.includes("legacy api keys are disabled"))
    return "A chave pública do Supabase configurada no site foi recusada.";
  if (status === 401 && !msg.includes("token"))
    return "O Supabase recusou o pedido (não autorizado).";
  if (msg.includes("unable to validate email") || msg.includes("invalid email") || msg.includes("email address") && msg.includes("invalid"))
    return "Esse e-mail não parece válido. Confira se digitou certinho.";
  if (msg.includes("token has expired") || msg.includes("otp_expired") || (msg.includes("token") && msg.includes("invalid")) || msg.includes("otp") && msg.includes("invalid"))
    return "Código incorreto ou expirado. Confira os números ou peça um novo código.";
  const espera = raw.match(/after (\d+) seconds?/i);
  if (espera) return `Por segurança, aguarde ${espera[1]} segundos antes de pedir outro código.`;
  if (msg.includes("rate limit") || msg.includes("too many requests") || msg.includes("for security purposes"))
    return "Muitos envios em sequência. Aguarde alguns minutos e tente de novo.";
  if (msg.includes("network") || msg.includes("failed to fetch") || msg.includes("load failed") || msg.includes("networkerror"))
    return "Sem conexão no momento. Verifique sua internet e tente novamente.";
  if (msg.includes("signups not allowed"))
    return "Novos cadastros estão fechados no momento. Fale com a administração.";
  if (msg.includes("provider is not enabled") || msg.includes("unsupported provider"))
    return "O login com Google ainda não foi ativado. Use o código por e-mail.";
  if (msg.includes("access_denied") || msg.includes("access denied"))
    return "O login com Google foi cancelado. Tente de novo ou use o código por e-mail.";
  if (msg.includes("auth session missing") || msg.includes("refresh token"))
    return "Sua sessão expirou. Entre de novo.";
  if (msg.includes("permission denied") || msg.includes("row-level security"))
    return "Você não tem permissão para realizar esta ação.";
  if (msg.includes("turma indispon"))
    return "Essa turma não está aceitando novas solicitações agora.";
  return "Não foi possível concluir agora.";
}

function loadSupabaseScript() {
  if (window.supabase && typeof window.supabase.createClient === "function") return Promise.resolve(window.supabase);
  return new Promise((resolve, reject) => {
    const falha = () => reject(new Error("Falha ao carregar o SDK do Supabase."));
    const existing = document.querySelector(`script[src="${SUPABASE_CDN}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(window.supabase), { once: true });
      existing.addEventListener("error", falha, { once: true });
      return;
    }
    const s = document.createElement("script");
    s.src = SUPABASE_CDN;
    s.async = true;
    s.crossOrigin = "anonymous";
    s.onload = () => (window.supabase?.createClient ? resolve(window.supabase) : falha());
    s.onerror = falha;
    document.head.appendChild(s);
  });
}

// Erro devolvido no retorno do Google/Supabase: ?error=...&error_description=... (ou no #hash).
function lerErroDaUrl() {
  const params = new URLSearchParams(location.search);
  const hash = new URLSearchParams(location.hash.replace(/^#/, ""));
  const desc = params.get("error_description") || hash.get("error_description") || params.get("error") || hash.get("error");
  if (!desc) return null;
  history.replaceState(null, "", location.pathname);
  return desc.replace(/\+/g, " ");
}

async function fetchProfile(user) {
  if (!client || !user) return null;
  try {
    const { data, error } = await client.from("profiles").select("*").eq("id", user.id).maybeSingle();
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
  // O nome que a pessoa digitou vem primeiro; depois o do perfil e o do Google. O começo do e-mail
  // (que contas antigas têm gravado como nome) nunca é usado por conta própria: ele identifica a pessoa.
  const m = user?.user_metadata || {};
  const limpo = (v) => String(v || "").trim();
  const doEmail = limpo(user?.email).split("@")[0].toLowerCase();
  const candidatos = [m.nome, profile?.nome, m.full_name, m.name].map(limpo).filter(Boolean);
  return candidatos.find((n) => n.toLowerCase() !== doEmail) || limpo(m.nome) || "Membro";
}

function normalizarRole(profile) {
  const raw = String(profile?.role || "").trim().toLowerCase();
  return ROLES_VALIDOS.has(raw) ? raw : "membro";
}

function aplicarPerfil(user, profile) {
  Object.assign(state, papelNoModo(user, profile, normalizarRole(profile)));
}

let ultimoUsuario = undefined;
async function applySession(session) {
  const user = session?.user || null;
  // Eventos repetidos (TOKEN_REFRESHED, INITIAL_SESSION + getSession) não refazem a consulta de perfil.
  if (!state.loading && (user?.id || null) === (ultimoUsuario ?? null) && user) {
    state.user = user;
    return;
  }
  ultimoUsuario = user?.id || null;
  if (user) conferirConta(user.id);
  state.user = user;
  if (user) {
    aplicarPerfil(user, await fetchProfile(user));
    // Volta para a aba/âncora em que a pessoa estava antes de ir ao Google.
    try {
      const voltar = sessionStorage.getItem(CHAVE_VOLTAR);
      if (voltar) {
        sessionStorage.removeItem(CHAVE_VOLTAR);
        if (voltar.startsWith("#") && location.hash !== voltar) history.replaceState(null, "", location.pathname + voltar);
      }
    } catch (_) {}
  } else {
    state.profile = null;
    state.role = null;
  }
  state.loading = false;
  notify();
}

export async function initAuth() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    state.authError = lerErroDaUrl();
    if (!isConfigured()) {
      state.configError = "A Área de Membros está aguardando a configuração do Supabase.";
      state.loading = false;
      notify();
      return;
    }
    try {
      const sdk = await loadSupabaseScript();
      client = sdk.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      });
      state.configured = true;
      state.configError = null;
    } catch (err) {
      state.configured = false;
      state.configError = "Não foi possível carregar o login. Verifique sua conexão e recarregue a página.";
      state.loading = false;
      notify();
      return;
    }

    client.auth.onAuthStateChange((event, session) => {
      // setTimeout: não bloqueia o callback interno do Supabase com consultas.
      setTimeout(() => applySession(session), 0);
    });

    try {
      const { data, error } = await client.auth.getSession();
      if (error) {
        console.warn("[auth] erro ao obter sessão:", error.message);
        state.authError = state.authError || error;
      }
      await applySession(data?.session || null);
    } catch (_) {
      state.loading = false;
      notify();
    }
  })();
  return initPromise;
}

export async function refreshProfile() {
  if (!state.user) return null;
  aplicarPerfil(state.user, await fetchProfile(state.user));
  notify();
  return state.profile;
}

export function validarEmail(email) {
  const e = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) throw new Error("Esse e-mail não parece válido. Confira se digitou certinho.");
  return e;
}

// Etapa 1: envia o código (cria a conta se for o primeiro acesso).
export async function enviarCodigo(email) {
  if (!client) throw new Error(state.configError || "Serviço indisponível.");
  const e = validarEmail(email);
  const { error } = await client.auth.signInWithOtp({ email: e, options: { shouldCreateUser: true } });
  if (error) throw error;
  return e;
}

// Etapa 2: confere o código.
export async function verificarCodigo(email, codigo) {
  if (!client) throw new Error(state.configError || "Serviço indisponível.");
  const token = String(codigo || "").replace(/\D/g, "");
  if (token.length < 6 || token.length > 8) throw new Error("Digite todos os números do código que chegou no seu e-mail.");
  const { data, error } = await client.auth.verifyOtp({ email: validarEmail(email), token, type: "email" });
  if (error) throw error;
  return data;
}

export async function signInWithGoogle() {
  if (!ENABLE_GOOGLE_LOGIN) throw new Error("provider is not enabled");
  if (!client) throw new Error(state.configError || "Serviço indisponível.");
  try {
    if (location.hash && !/^#(entrar|cadastro)$/.test(location.hash)) sessionStorage.setItem(CHAVE_VOLTAR, location.hash);
  } catch (_) {}
  const { error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: getRedirectUrl(), queryParams: { prompt: "select_account" } },
  });
  if (error) throw error;
}

// Sair: encerra a sessão, limpa tudo que é do usuário neste aparelho (memória, storage local,
// caches do app instalado) e recarrega a página já no estado deslogado.
export async function signOut({ destino = location.pathname } = {}) {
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
  notify();
  try {
    navigator.serviceWorker?.controller?.postMessage({ tipo: "limpar-privado" });
  } catch (_) {}
  if (destino) location.replace(destino);
}

// Tudo o que a Área de Membros guarda neste aparelho sobre a pessoa: rascunhos, ponto da leitura, convite, áudio e marcos.
const RX_DA_CONTA = /^(cc-membros|cc-guia-audio$|cc-progresso-debates$)/;
const CHAVE_CONTA = "cc-membros-conta"; // de quem são os dados guardados aqui

export function limparDadosLocais() {
  encerrarModoMembroNovo(); // antes de tudo: a limpeza abaixo precisa enxergar os dados reais do aparelho
  apagarChaves((k) => k.startsWith("sb-") || RX_DA_CONTA.test(k));
}
// Outra conta entrou sem passar pelo "Sair" (sessão vencida, por exemplo): nada da anterior fica no aparelho.
function conferirConta(uid) {
  try {
    const antes = localStorage.getItem(CHAVE_CONTA);
    if (antes === uid) return;
    if (antes) apagarChaves((k) => RX_DA_CONTA.test(k));
    localStorage.setItem(CHAVE_CONTA, uid);
  } catch (_) {}
}
function apagarChaves(vale) {
  for (const area of [localStorage, sessionStorage]) {
    try {
      const chaves = [];
      for (let i = 0; i < area.length; i++) {
        const k = area.key(i);
        if (k && vale(k)) chaves.push(k);
      }
      chaves.forEach((k) => area.removeItem(k));
    } catch (_) {}
  }
}

// Lista pública de turmas ativas (onboarding). Sem a tabela ainda, usa a Turma 1 como padrão.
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
      return error || !data?.length ? TURMAS_PADRAO : data;
    } catch (_) {
      return TURMAS_PADRAO;
    }
  })();
  return turmasPromise;
}

export async function preencherSelectTurmas(select, { incluirSemTurma = true, selecionado = "" } = {}) {
  const turmas = await listarTurmas();
  const vazio = new Option("Escolha sua turma", "");
  vazio.disabled = true;
  const opcoes = [vazio];
  for (const t of turmas) {
    if (t.aceita_solicitacoes === false) continue;
    opcoes.push(new Option(t.nome, t.id == null ? `slug:${t.slug}` : String(t.id)));
  }
  if (incluirSemTurma) opcoes.push(new Option("Ainda não estou em turma / Quero solicitar entrada", "nenhuma"));
  select.replaceChildren(...opcoes);
  select.value = selecionado && [...select.options].some((o) => o.value === selecionado) ? selecionado : "";
  if (!select.value) vazio.selected = true;
}

/* ===================== CAIXA DE LOGIN ===================== */
// Uma caixa só: serve para entrar e para criar conta (o código cria a conta no primeiro acesso).
// Nome, turma e WhatsApp são pedidos depois, no passo rápido de onboarding da página Conteúdos.

let modalEl = null;
let emailAtual = "";
let timerReenvio = null;

function segundosRestantes(email) {
  try {
    const t = Number(sessionStorage.getItem(`cc-membros-otp-${email}`) || 0);
    return Math.max(0, Math.ceil((t + ESPERA_REENVIO * 1000 - Date.now()) / 1000));
  } catch (_) {
    return 0;
  }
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
      <h2 id="auth-titulo">Entrar ou criar conta</h2>
      <p class="auth-sub">O mesmo caminho serve para quem já tem conta e para quem está chegando. Sem senha.</p>
      <p class="auth-aviso-config" data-auth-config hidden></p>

      <div class="auth-oauth" data-auth-oauth hidden>
        <button type="button" class="auth-google" data-auth-google>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
            <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.2-1.5 3.6-5.4 3.6-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"/>
          </svg>
          <span>Continuar com Google</span>
        </button>
        <p class="auth-nota-app" data-auth-nota-app>Abriu pelo WhatsApp? Se o Google não deixar entrar, abra este link no Chrome ou no Safari, ou use o código por e-mail aqui embaixo.</p>
        <div class="auth-sep" aria-hidden="true"><span>ou receba um código no e-mail</span></div>
      </div>

      <form class="caixa-msg-form auth-form" data-auth-etapa="email" novalidate>
        <label>
          E-mail
          <input name="email" type="email" autocomplete="email" inputmode="email" maxlength="160" required>
        </label>
        <p class="caixa-msg-status auth-status" data-auth-status-email role="status" aria-live="polite"></p>
        <button type="submit" class="caixa-msg-enviar">Enviar código</button>
      </form>

      <form class="caixa-msg-form auth-form" data-auth-etapa="codigo" novalidate hidden>
        <p class="auth-enviado">Enviamos um código para <strong data-auth-email></strong>. Confira também o spam.</p>
        <label>
          Código do e-mail
          <input name="codigo" class="auth-codigo" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,8}" maxlength="8" required>
        </label>
        <p class="caixa-msg-status auth-status" data-auth-status-codigo role="status" aria-live="polite"></p>
        <button type="submit" class="caixa-msg-enviar">Entrar</button>
        <div class="auth-links">
          <button type="button" class="auth-link" data-auth-reenviar>Reenviar código</button>
          <button type="button" class="auth-link" data-auth-trocar>Usar outro e-mail</button>
        </div>
      </form>

      <p class="auth-lgpd">Seus dados servem só para liberar e organizar seu acesso por turma (LGPD). <a href="privacidade.html">Privacidade</a>.</p>
    </div>
  `;
  document.body.appendChild(dialog);
  modalEl = dialog;

  const q = (s) => dialog.querySelector(s);
  const formEmail = q('[data-auth-etapa="email"]');
  const formCodigo = q('[data-auth-etapa="codigo"]');
  const inEmail = formEmail.elements.email;
  const inCodigo = formCodigo.elements.codigo;
  const btReenviar = q("[data-auth-reenviar]");
  if (emNavegadorDeApp()) q("[data-auth-nota-app]").classList.add("auth-nota-app-destaque");

  const status = (qual, msg, tipo = "erro") => {
    const el = q(qual === "email" ? "[data-auth-status-email]" : "[data-auth-status-codigo]");
    el.textContent = msg || "";
    el.dataset.tipo = msg ? tipo : "";
  };

  const atualizarReenvio = () => {
    clearInterval(timerReenvio);
    const tick = () => {
      const s = segundosRestantes(emailAtual);
      btReenviar.disabled = s > 0;
      btReenviar.textContent = s > 0 ? `Reenviar código em ${s}s` : "Reenviar código";
      if (s <= 0) clearInterval(timerReenvio);
    };
    tick();
    timerReenvio = setInterval(tick, 1000);
  };

  const irParaCodigo = () => {
    formEmail.hidden = true;
    formCodigo.hidden = false;
    q("[data-auth-email]").textContent = emailAtual;
    inCodigo.value = "";
    status("codigo", "");
    atualizarReenvio();
    setTimeout(() => inCodigo.focus(), 50);
  };

  const enviar = async (qual) => {
    const email = qual === "email" ? inEmail.value : emailAtual;
    const s = segundosRestantes(String(email).trim().toLowerCase());
    if (s > 0) {
      if (qual === "email") {
        emailAtual = String(email).trim().toLowerCase();
        irParaCodigo();
      }
      return;
    }
    emailAtual = await enviarCodigo(email);
    try {
      sessionStorage.setItem(`cc-membros-otp-${emailAtual}`, String(Date.now()));
    } catch (_) {}
  };

  dialog.querySelector("[data-auth-fechar]").addEventListener("click", () => closeAuthModal());
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) closeAuthModal();
  });

  q("[data-auth-google]").addEventListener("click", async (e) => {
    const bt = e.currentTarget;
    status("email", "");
    bt.disabled = true;
    try {
      await signInWithGoogle();
    } catch (err) {
      status("email", traduzirErro(err, { comDetalhe: true }));
      bt.disabled = false;
    }
  });

  formEmail.addEventListener("submit", async (e) => {
    e.preventDefault();
    status("email", "");
    if (!state.configured) return status("email", state.configError || "Login indisponível no momento.");
    const bt = formEmail.querySelector("button[type=submit]");
    bt.disabled = true;
    bt.textContent = "Enviando…";
    try {
      await enviar("email");
      irParaCodigo();
    } catch (err) {
      status("email", err?.message?.startsWith("Esse e-mail") ? err.message : traduzirErro(err, { comDetalhe: true }));
    } finally {
      bt.disabled = false;
      bt.textContent = "Enviar código";
    }
  });

  // Aceita colar o código inteiro (até com espaço ou traço). O Supabase pode mandar 6 ou 8 dígitos:
  // com 8, confere na hora; com 6, confere se nada mais for digitado em 1,2 s.
  let esperaCodigo = null;
  inCodigo.addEventListener("input", () => {
    const d = inCodigo.value.replace(/\D/g, "").slice(0, 8);
    if (inCodigo.value !== d) inCodigo.value = d;
    clearTimeout(esperaCodigo);
    if (d.length === 8) formCodigo.requestSubmit();
    else if (d.length === 6) esperaCodigo = setTimeout(() => inCodigo.value.length === 6 && formCodigo.requestSubmit(), 1200);
  });

  let conferindo = false;
  formCodigo.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (conferindo) return;
    status("codigo", "");
    const bt = formCodigo.querySelector("button[type=submit]");
    conferindo = true;
    bt.disabled = true;
    bt.textContent = "Conferindo…";
    try {
      await verificarCodigo(emailAtual, inCodigo.value);
      try {
        sessionStorage.removeItem(`cc-membros-otp-${emailAtual}`);
      } catch (_) {}
      closeAuthModal();
    } catch (err) {
      status("codigo", err?.message?.startsWith("Digite todos") ? err.message : traduzirErro(err, { comDetalhe: true }));
      inCodigo.select();
    } finally {
      conferindo = false;
      bt.disabled = false;
      bt.textContent = "Entrar";
    }
  });

  btReenviar.addEventListener("click", async () => {
    status("codigo", "");
    btReenviar.disabled = true;
    try {
      await enviar("codigo");
      status("codigo", "Enviamos um novo código.", "ok");
    } catch (err) {
      status("codigo", traduzirErro(err, { comDetalhe: true }));
    }
    atualizarReenvio();
  });

  q("[data-auth-trocar]").addEventListener("click", () => {
    clearInterval(timerReenvio);
    formCodigo.hidden = true;
    formEmail.hidden = false;
    status("email", "");
    inEmail.focus();
  });

  dialog.addEventListener("close", () => clearInterval(timerReenvio));
  onAuthChange(() => syncModalState());
  return dialog;
}

function syncModalState() {
  if (!modalEl) return;
  const aviso = modalEl.querySelector("[data-auth-config]");
  const oauth = modalEl.querySelector("[data-auth-oauth]");
  const enviarBt = modalEl.querySelector('[data-auth-etapa="email"] button[type=submit]');
  if (!state.loading && !state.configured) {
    aviso.textContent = state.configError || "Login indisponível no momento.";
    aviso.hidden = false;
    oauth.hidden = true;
    enviarBt.disabled = true;
  } else {
    aviso.hidden = true;
    oauth.hidden = !(ENABLE_GOOGLE_LOGIN && state.configured);
    enviarBt.disabled = state.loading;
  }
}

// mode é aceito por compatibilidade ("entrar"/"cadastro"); a caixa é a mesma.
export function openAuthModal(_mode = "entrar", { erro = null } = {}) {
  const dialog = ensureModal();
  syncModalState();
  const st = dialog.querySelector("[data-auth-status-email]");
  if (erro) {
    dialog.querySelector('[data-auth-etapa="codigo"]').hidden = true;
    dialog.querySelector('[data-auth-etapa="email"]').hidden = false;
    st.textContent = traduzirErro(erro, { comDetalhe: true });
    st.dataset.tipo = "erro";
  }
  const abrir = () => {
    if (!dialog.open) dialog.showModal();
  };
  const vt = document.activeViewTransition;
  if (vt?.finished) vt.finished.catch(() => {}).then(abrir);
  else abrir();
}

export function closeAuthModal() {
  if (modalEl?.open) modalEl.close();
  if (location.hash === "#entrar" || location.hash === "#cadastro") history.replaceState(null, "", location.pathname + location.search);
}
