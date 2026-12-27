// Telemetria da jornada (PR C). Grava marcos em public.eventos_jornada e pede Sementes pela RPC
// creditar_semente_marco. Tabelas e regras: supabase/migrations/20261221120000_gamificacao_epistemica.sql.
//
// Regras deste arquivo:
// - Nunca envia texto do membro (Cofre, Caderno, Mural, Contraponto). Só tipo, alvo (slug) e marcadores curtos.
// - Falha em silêncio: sem a migration no banco, nada quebra e nada aparece no console do membro.
// - Debounce por sessão: marcos vão uma vez por aba; eventos repetíveis no máximo a cada 10 minutos.
// - Os marcos de debate seguem a ponte de checkpoints (docs/ponte-checkpoints.md).

import { getClient, getState } from "./auth.js";
import { festejarSemente } from "./semente-festa.js";
import { ehGuia } from "./guia-regras.js";
import { progressoDaConta, conciliarProgresso, marcarEnviado } from "./leitor-percurso.js";

export const TIPOS_EVENTO = [
  "video_parte_concluida", "leitura_engajada", "bloco_1_concluido", "bloco_2_concluido", "espelho_protocolo_ok",
  "exercicio_transferencia_ok", "micro_concluida", "caderno_salvo", "cofre_revisitado", "lente_audio_ouvido",
  "stories_gerado", "contraponto_respondido", "mural_postado", "mural_reacao_recebida", "expedicao_concluida", "ciclo_reavaliado",
  "guia_concluido", "desafio_respondido",
];
// Marcos: uma vez por alvo (o banco também barra a repetição).
const MARCOS = new Set([
  "video_parte_concluida", "bloco_1_concluido", "bloco_2_concluido", "espelho_protocolo_ok", "exercicio_transferencia_ok",
  "micro_concluida", "contraponto_respondido", "expedicao_concluida", "ciclo_reavaliado", "guia_concluido",
]);
const JANELA_REPETIVEL_MS = 10 * 60 * 1000;

// Checkpoint da ponte -> [motivo do crédito, Sementes]. Teto por debate: 1 + 1 + 1 + 2 = 5.
export const SEMENTES_DO_CHECKPOINT = {
  bloco_1_concluido: ["bloco_1", 1],
  bloco_2_concluido: ["bloco_2", 1],
  espelho_protocolo_ok: ["espelho_protocolo", 1],
  exercicio_transferencia_ok: ["exercicio_transferencia", 2],
};
export const SEMENTES_MICRO = 1;
export const SEMENTES_EXPEDICAO = 3;
export const TETO_SEMANAL = 10;

const RX_ALVO = /^[a-z0-9][a-z0-9_:#-]{0,159}$/;
const RX_REF = /^[a-z0-9][a-z0-9_-]{0,119}$/;
const CHAVE_SESSAO = "cc-jornada-enviados";

let indisponivel = false; // a tabela/RPC ainda não existe: para de tentar nesta aba

function semBanco(err) {
  const c = String(err?.code || "");
  const m = String(err?.message || "").toLowerCase();
  return c === "42P01" || c === "PGRST205" || c === "PGRST202" || c === "42883" || m.includes("could not find") || m.includes("does not exist");
}

function enviados() {
  try {
    const v = JSON.parse(sessionStorage.getItem(CHAVE_SESSAO) || "{}");
    return v && typeof v === "object" ? v : {};
  } catch (_) {
    return {};
  }
}
function lembrar(chave) {
  const v = enviados();
  v[chave] = Date.now();
  try {
    sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify(v));
  } catch (_) {}
}

function esquecer(chave) {
  const v = enviados();
  delete v[chave];
  try {
    sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify(v));
  } catch (_) {}
}

// Só marcadores curtos: números, booleanos e textos de até 40 caracteres no formato de slug (o slug do guia vai até 120).
function metaSegura(meta) {
  const out = {};
  if (!meta || typeof meta !== "object") return out;
  for (const [k, v] of Object.entries(meta).slice(0, 8)) {
    if (!/^[a-z_]{1,24}$/.test(k)) continue;
    if (typeof v === "number" && Number.isFinite(v)) out[k] = Math.round(v * 100) / 100;
    else if (typeof v === "boolean") out[k] = v;
    else if (typeof v === "string" && /^[a-z0-9_:-]+$/.test(v) && v.length <= (k === "guia" ? 120 : 40)) out[k] = v;
  }
  return out;
}

/** Registra um marco da jornada. Nunca lança erro; devolve true se gravou (ou já existia). */
export async function registrarEvento(tipo, alvo = null, meta = {}) {
  try {
    if (indisponivel || !TIPOS_EVENTO.includes(tipo) || tipo === "mural_reacao_recebida") return false;
    const uid = getState().user?.id;
    const client = getClient();
    if (!uid || !client) return false;
    const a = alvo == null ? null : String(alvo).toLowerCase().slice(0, 160);
    if (a !== null && !RX_ALVO.test(a)) return false;
    const m = metaSegura(meta);
    // No card de Stories, abrir, compartilhar e baixar são ações diferentes: uma não segura a outra.
    const chave = `${uid}|${tipo}|${a || ""}${tipo === "stories_gerado" ? `|${Object.values(m).join("|")}` : ""}`;
    const ultimo = enviados()[chave];
    if (ultimo && (MARCOS.has(tipo) || Date.now() - ultimo < JANELA_REPETIVEL_MS)) return true;
    lembrar(chave);
    const { error } = await client.from("eventos_jornada").insert({ user_id: uid, tipo, alvo: a, meta: m });
    if (!error || error.code === "23505") {
      avisar();
      return true;
    }
    esquecer(chave); // não gravou: pode tentar de novo nesta aba
    if (semBanco(error)) indisponivel = true;
    return false;
  } catch (_) {
    return false;
  }
}

/** Pede Sementes por um marco. O banco confere o marco, o teto do debate (5) e o semanal (10). */
export async function creditarSemente(motivo, referencia, delta) {
  try {
    if (indisponivel || !RX_REF.test(String(referencia || ""))) return null;
    const client = getClient();
    if (!getState().user?.id || !client) return null;
    const { data, error } = await client.rpc("creditar_semente_marco", { p_motivo: motivo, p_referencia: referencia, p_delta: delta });
    if (error) {
      if (semBanco(error)) indisponivel = true;
      return null;
    }
    if (data?.creditada) {
      festejarSemente(motivo === "micro" && ehGuia(referencia) ? "guia" : motivo, delta);
      avisar();
    }
    return data || null;
  } catch (_) {
    return null;
  }
}

// Avisa a página (Meu Perfil) que algo mudou na jornada, para redesenhar saldo e selos.
let timerAviso = 0;
function avisar() {
  clearTimeout(timerAviso);
  timerAviso = setTimeout(() => dispatchEvent(new CustomEvent("cc-jornada-mudou")), 400);
}

/** Checkpoint da ponte do leitor: grava o evento e, se valer Sementes, pede o crédito em seguida. */
export async function marcoDeDebate(slug, chave) {
  if (!RX_REF.test(String(slug || "")) || !TIPOS_EVENTO.includes(chave)) return;
  const ok = await registrarEvento(chave, slug);
  if (ok) marcarEnviado(slug, chave);
  const s = SEMENTES_DO_CHECKPOINT[chave];
  if (ok && s) await creditarSemente(s[0], slug, s[1]);
}

/** Microcalibração salva: evento + 1 Semente. */
export async function marcoMicro(slug) {
  const ok = await registrarEvento("micro_concluida", slug);
  if (ok) await creditarSemente("micro", slug, SEMENTES_MICRO);
}

/** Guia concluído (Microcalibração final + 1 registro de 40 letras; o banco confere): marco próprio + 1 Semente. */
export async function marcoGuia(slug, casos = false) {
  const ok = await registrarEvento("guia_concluido", slug, casos ? { casos } : {});
  if (ok) await creditarSemente("micro", slug, SEMENTES_MICRO);
}

/**
 * Ao abrir o app: leva ao banco o progresso local salvo pela PR A (cc-progresso-debates) e as
 * microcalibrações já feitas, e tenta de novo créditos que ficaram para depois (teto semanal).
 * Roda uma vez por aba e por conta.
 */
export async function sincronizarJornada() {
  try {
    const uid = getState().user?.id;
    const client = getClient();
    if (!uid || !client || indisponivel) return;
    const chave = `cc-jornada-sync-${uid}`;
    try {
      if (sessionStorage.getItem(chave)) return;
      sessionStorage.setItem(chave, "1");
    } catch (_) {}

    // Traz os marcos feitos em outro aparelho e tira os que a pessoa apagou por lá.
    const doBanco = await client.from("eventos_jornada").select("tipo,alvo,criado_em").eq("user_id", uid).order("criado_em", { ascending: false }).limit(1000);
    if (!doBanco.error) conciliarProgresso(doBanco.data || []);

    // Semente de boas-vindas: o banco dá uma só vez, a quem já tem turma liberada.
    const bv = await client.rpc("receber_semente_boas_vindas");
    if (!bv.error && Number(bv.data) > 0) {
      festejarSemente("boas_vindas", Number(bv.data));
      avisar();
    }

    const prog = progressoDaConta();
    for (const [slug, deb] of Object.entries(prog)) {
      if (!RX_REF.test(slug)) continue;
      const cps = deb?.checkpoints || {};
      for (const k of Object.keys(SEMENTES_DO_CHECKPOINT)) {
        if (!cps[k]) continue;
        await marcoDeDebate(slug, k);
        if (indisponivel) return;
      }
    }
    const { data, error } = await client.from("calibracoes").select("conteudo_slug").eq("user_id", uid).limit(60);
    if (!error) for (const r of data || []) if (RX_REF.test(r.conteudo_slug) && !ehGuia(r.conteudo_slug)) await marcoMicro(r.conteudo_slug);
    const gu = await client.from("progresso_conteudos").select("conteudo_slug,protocolo_passos").eq("user_id", uid);
    if (!gu.error) for (const r of gu.data || []) if (ehGuia(r.conteudo_slug) && r.protocolo_passos?.concluido_em) await marcoGuia(r.conteudo_slug);
    // Expedições concluídas cujo crédito ficou para depois (teto semanal).
    const ex = await client.from("expedicoes_membro").select("slug").eq("user_id", uid).eq("status", "concluida");
    if (!ex.error) for (const r of ex.data || []) await creditarSemente("expedicao", r.slug, SEMENTES_EXPEDICAO);
    // Sementes que colegas mandaram quando a semana já estava no teto.
    const pend = await client.rpc("creditar_sementes_recebidas");
    if (!pend.error && Number(pend.data) > 0) avisar();
    await festejarRecebidas(client, uid);
    await client.rpc("meu_estagio"); // guarda o estágio que os colegas veem no Mural
  } catch (_) {}
}

// Semente enviada por um colega entra direto no banco: a festa acontece quando a pessoa abre o app.
async function festejarRecebidas(client, uid) {
  const { data, error } = await client.from("sementes_ledger").select("id").eq("user_id", uid).eq("motivo", "semente_recebida").limit(500);
  if (error) return;
  const chave = `cc-jornada-recebidas-${uid}`;
  const total = (data || []).length;
  try {
    const vistas = Number(localStorage.getItem(chave)) || 0;
    if (total !== vistas) localStorage.setItem(chave, String(total));
    if (total > vistas) festejarSemente("semente_recebida", total - vistas);
  } catch (_) {}
}

/** true quando a camada de gamificação já existe no banco (a migration da PR C foi aplicada). */
let sondagem = null;
export function gamificacaoDisponivel() {
  if (indisponivel) return Promise.resolve(false);
  sondagem ||= (async () => {
    try {
      const client = getClient();
      if (!client || !getState().user?.id) return false;
      const { error } = await client.from("sementes_ledger").select("id").limit(1);
      if (error) {
        if (semBanco(error)) indisponivel = true;
        return false;
      }
      return true;
    } catch (_) {
      return false;
    }
  })();
  return sondagem;
}

// Outros módulos (ex.: js/leitor-percurso.js) avisam por evento de janela, sem importar este arquivo.
addEventListener("cc-jornada", (e) => {
  const d = e.detail || {};
  if (typeof d.tipo === "string") registrarEvento(d.tipo, d.alvo ?? null, d.meta || {});
});
