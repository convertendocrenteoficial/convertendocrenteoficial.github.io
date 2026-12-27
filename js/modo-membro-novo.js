// "Ver como membro novo" (só admin): percorre a jornada inteira do primeiro acesso sem tocar em nada real.
//
// Como funciona, enquanto o modo está ligado nesta aba:
// - Tudo o que é pessoal no banco (anamnese, ciclos, Sementes, Caderno, Cofre, Mural...) é lido e gravado em uma
//   cópia de ensaio, que nasce vazia e fica só no sessionStorage. Nenhuma escrita chega ao Supabase.
// - O que é da turma (conteúdos, pautas, destaques, posts do Mural) é lido do banco, com o recorte de um membro.
// - As chaves do localStorage que contam a jornada neste aparelho (tour visto, progresso, preferências) são
//   desviadas para o ensaio. As de verdade não são lidas, mudadas nem apagadas.
// - O papel vira "membro" (js/auth.js), então as telas de admin somem.
// "Ver só o tour" (soTour) liga o mesmo modo, mas fechar o tour já encerra tudo e volta ao Meu Perfil.
// Sair, encerrar a sessão ou fechar o app descarta o ensaio e tudo volta a ser como era.
//
// Tabela que não estiver em COMPARTILHADAS cai no ensaio: uma tabela nova nunca é gravada por engano.
import { ehGuia, registroConta } from "./guia-regras.js";

const CHAVE = "cc-membros-ensaio"; // prefixo "cc-membros": também some no "Sair" (limparDadosLocais)
const DESVIO = `${CHAVE}:`;
const DESVIADAS = /^(fruto_tour_|cc-progresso-debates$|cc-guia-audio$|cc-membros-perfil$|cc-membros-leitura$|cc-membros-autopedido-|cc-cofre-visto-|cc-partida-vista-|fruto_estagio_celebrado_|cc-som$|cc-leitor-tema$)/;
const DA_SESSAO = /^(cc-membros-ensaio|cc-membros-anamnese-adiada$|cc-membros-perfil-novo$|cc-membros-festa$|cc-membros-(?:origem|volta|bib-aba|levar-conviccao)$|cc-jornada-|cc-lente-previa$)/;

const nativo = { getItem: Storage.prototype.getItem, setItem: Storage.prototype.setItem, removeItem: Storage.prototype.removeItem };

function lerEnsaio() {
  try {
    return JSON.parse(nativo.getItem.call(sessionStorage, CHAVE) || "null");
  } catch (_) {
    return null;
  }
}
function gravarEnsaio(e) {
  nativo.setItem.call(sessionStorage, CHAVE, JSON.stringify(e));
}
function limparSessao() {
  try {
    Object.keys(sessionStorage).filter((k) => DA_SESSAO.test(k)).forEach((k) => nativo.removeItem.call(sessionStorage, k));
  } catch (_) {}
}

export const modoMembroNovo = () => Boolean(lerEnsaio());
/** O admin pediu só o tour de início? (js/conteudos-membros.js) */
export const modoSoTour = () => Boolean(lerEnsaio()?.soTour);

// Mesma regra de cc_guia_concluido: 40 letras no Caderno, participação no Mural ou desafio aberto pelo guia.
const praticou = (t, guia) =>
  t("caderno_friccao").some((x) => x.conteudo_slug === guia && registroConta(x.texto)) ||
  t("mural_posts").some((x) => x.conteudo_slug === guia && !x.oculto_moderacao) ||
  t("eventos_jornada").some((x) => x.tipo === "desafio_respondido" && x.meta?.guia === guia);

// Guia concluído cumpre o passo da microcalibração; com casos de auditoria no livro, só depois de avaliar os 5 critérios.
// O leitor anota no marco se o livro tem casos (aqui não dá para consultar o banco).
const guiaComMicro = (t) =>
  t("eventos_jornada").some((e) => e.tipo === "guia_concluido" && (!e.meta?.casos || t("calibracoes").some((x) => x.conteudo_slug === e.alvo && x.clareza >= 1)));

/* ---------- localStorage desviado ---------- */
for (const metodo of Object.keys(nativo)) {
  Storage.prototype[metodo] = function (chave, ...resto) {
    const k = String(chave);
    if (DESVIADAS.test(k) && this === window.localStorage && modoMembroNovo()) return nativo[metodo].call(sessionStorage, DESVIO + k, ...resto);
    return nativo[metodo].call(this, chave, ...resto);
  };
}

/* ---------- liga, recomeça e desliga ---------- */
function comecar({ uid, turma, soTour = false }) {
  limparSessao();
  const agora = new Date().toISOString();
  const tabelas = {
    turma_membros: [{ id: 1, user_id: uid, turma_id: turma.id, status: "aprovada", created_at: agora, turmas: { nome: turma.nome, slug: turma.slug } }],
  };
  gravarEnsaio({ uid, turma, soTour, tabelas });
  location.replace("conteudos.html"); // onde o membro cai depois de entrar
}

/** Liga o modo. `client` é o cliente real, usado só para ler qual é a turma aberta. */
export async function iniciarModoMembroNovo(client, uid, { soTour = false } = {}) {
  const { data, error } = await client.from("turmas").select("id, slug, nome").eq("ativa", true).order("ordem", { ascending: true }).limit(1);
  if (error) throw error;
  if (!data?.length) throw new Error("Nenhuma turma ativa.");
  comecar({ uid, turma: data[0], soTour });
}

export function encerrarModoMembroNovo() {
  limparSessao();
  document.querySelector(".modo-novo")?.remove();
}

/** Encerra o modo e volta ao cartão do admin, em Meu Perfil > Conta. */
export function sairDoModo() {
  encerrarModoMembroNovo();
  location.replace("meu-perfil.html#conta");
}

/**
 * Chamado por js/auth.js com o papel verdadeiro. Só um admin confirmado pelo banco fica no modo;
 * se o perfil não pôde ser lido (sem conexão), o modo continua, e nada é gravado de verdade.
 */
export function papelNoModo(user, profile, role) {
  const e = lerEnsaio();
  if (!e) return { profile, role };
  if (e.uid !== user.id || (profile && role !== "admin")) {
    encerrarModoMembroNovo();
    return { profile, role };
  }
  mostrarFaixa();
  return { profile: { ...profile, role: "membro", turma: e.turma.slug }, role: "membro" };
}

function mostrarFaixa() {
  if (document.querySelector(".modo-novo")) return;
  const faixa = document.createElement("div");
  faixa.className = "modo-novo";
  faixa.setAttribute("role", "region");
  faixa.setAttribute("aria-label", "Modo membro novo");
  const botao = (texto, fazer) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = texto;
    b.addEventListener("click", fazer);
    return b;
  };
  const rotulo = document.createElement("span");
  rotulo.textContent = "Modo membro novo";
  faixa.append(
    rotulo,
    botao("Recomeçar", () => {
      const e = lerEnsaio();
      if (e) comecar(e);
    }),
    botao("Sair", sairDoModo)
  );
  document.body.append(faixa);
}

// Voltar do navegador pode reabrir uma página congelada antes de o modo mudar: recarrega para não misturar os dois.
const ligadoAoAbrir = modoMembroNovo();
addEventListener("pageshow", (e) => {
  if (e.persisted && modoMembroNovo() !== ligadoAoAbrir) location.reload();
});

/* ---------- cliente de ensaio (o mesmo jeito de usar do supabase-js) ---------- */
const COMPARTILHADAS = {
  turmas: (q) => q.eq("ativa", true),
  conteudos: (q, t) => q.eq("publicado", true).neq("role_minima", "admin").or(`turma.is.null,turma.eq.${t.slug},is_public_sample.eq.true`),
  analises_debates: (q, t) => q.eq("turma_id", t.id),
  conteudos_guias: (q, t) => q.or(`turma_id.is.null,turma_id.eq.${t.id}`),
  desafios_acervo: (q) => q.eq("status", "aprovado"),
  pautas_votacao: (q, t) => q.eq("ativa", true).or(`turma_id.is.null,turma_id.eq.${t.id}`),
};

// Chaves únicas do banco: repetir devolve o mesmo erro 23505.
const MARCOS_REPETIVEIS = new Set(["leitura_engajada", "caderno_salvo", "cofre_revisitado", "lente_audio_ouvido", "stories_gerado", "mural_postado", "desafio_respondido"]);
const UNICAS = {
  perfis_membros: ["user_id"],
  anamnese_dados_sensiveis: ["user_id"],
  anamnese_ciclos: ["user_id", "ciclo_num"],
  progresso_conteudos: ["user_id", "conteudo_slug"],
  caderno_friccao: ["user_id", "conteudo_slug", "caixa_id"],
  calibracoes: ["user_id", "conteudo_slug"],
  mural_reacoes: ["post_id", "user_id", "tipo"],
  expedicoes_membro: ["user_id", "slug"],
  ciclos_historico: ["user_id", "numero_ciclo"],
  mural_sementes_envios: ["remetente_id", "post_id"],
  planta_progresso: ["user_id"],
};
const PADROES = {
  perfis_membros: { estagio: "semente", anamnese_ciclo_atual: 0 },
  progresso_conteudos: { concluido: false, protocolo_passos: {} },
  expedicoes_membro: { status: "ativa", caderno_id: null, concluida_em: null },
  mural_posts: { parent_id: null, destaque_pauta: false, oculto_moderacao: false },
};
const novaLinha = (tabela, dados) => {
  const agora = new Date().toISOString();
  return { id: crypto.randomUUID(), created_at: agora, criado_em: agora, iniciada_em: agora, updated_at: agora, ...PADROES[tabela], ...dados };
};

class Consulta {
  constructor(tabela) {
    this.tabela = tabela;
    this.acao = "select";
    this.filtros = [];
    this.ordens = [];
  }
  select(_colunas, opcoes = {}) {
    this.devolver = true;
    this.opcoes = opcoes;
    return this;
  }
  gravar(acao, dados, opcoes = {}) {
    return Object.assign(this, { acao, dados, conflito: opcoes });
  }
  insert(dados) {
    return this.gravar("insert", dados);
  }
  upsert(dados, opcoes) {
    return this.gravar("upsert", dados, opcoes);
  }
  update(dados) {
    return this.gravar("update", dados);
  }
  delete() {
    return this.gravar("delete");
  }
  eq(coluna, valor) {
    this.filtros.push((l) => String(l[coluna]) === String(valor));
    return this;
  }
  order(coluna, { ascending = true } = {}) {
    this.ordens.push([coluna, ascending ? 1 : -1]);
    return this;
  }
  limit(n) {
    this.maximo = n;
    return this;
  }
  maybeSingle() {
    this.uma = true;
    return this;
  }
  then(ok, falha) {
    return Promise.resolve()
      .then(() => this.executar())
      .then(ok, falha);
  }
  executar() {
    const e = lerEnsaio();
    if (!e) return { data: null, count: null, error: { message: "O modo membro novo foi encerrado." } };
    const linhas = (e.tabelas[this.tabela] ||= []);
    const passa = (l) => this.filtros.every((f) => f(l));
    let saida;
    if (this.acao === "select") {
      saida = linhas.filter(passa);
    } else {
      const r = this.escrever(e, linhas, passa);
      if (r.error) return { data: null, count: null, error: r.error };
      saida = r;
      gravarEnsaio(e);
    }
    for (const [c, s] of [...this.ordens].reverse()) saida.sort((a, b) => (a[c] === b[c] ? 0 : a[c] > b[c] ? s : -s));
    const count = this.opcoes?.count ? saida.length : null;
    if (this.maximo != null) saida = saida.slice(0, this.maximo);
    if (!this.devolver || this.opcoes?.head) return { data: null, count, error: null };
    return { data: this.uma ? saida[0] || null : saida, count, error: null };
  }
  escrever(e, linhas, passa) {
    if (this.acao === "update") {
      const alvo = linhas.filter(passa);
      alvo.forEach((l) => Object.assign(l, this.dados, { updated_at: new Date().toISOString() }));
      return alvo;
    }
    if (this.acao === "delete") {
      const saem = linhas.filter(passa);
      const ids = new Set(saem.map((l) => l.id));
      // As respostas a uma publicação apagada saem junto, como no banco.
      e.tabelas[this.tabela] = linhas.filter((l) => !ids.has(l.id) && !(this.tabela === "mural_posts" && ids.has(l.parent_id)));
      return saem;
    }
    const feitas = [];
    for (const dados of [this.dados].flat()) {
      const chave = this.conflito.onConflict?.split(",") || UNICAS[this.tabela];
      let igual = chave && linhas.find((l) => chave.every((c) => String(l[c]) === String(dados[c])));
      if (this.tabela === "eventos_jornada" && !MARCOS_REPETIVEIS.has(dados.tipo)) igual = linhas.find((l) => l.tipo === dados.tipo && l.alvo === dados.alvo);
      if (igual && this.acao === "insert") return { error: { code: "23505", message: "duplicate key value" } };
      if (igual) {
        if (!this.conflito.ignoreDuplicates) feitas.push(Object.assign(igual, dados, { updated_at: new Date().toISOString() }));
        continue;
      }
      const nova = novaLinha(this.tabela, dados);
      linhas.push(nova);
      feitas.push(nova);
    }
    return feitas;
  }
}

/* ---------- funções do banco (RPC) com as mesmas regras da migration da PR C ---------- */
const somar = (linhas) => linhas.reduce((s, l) => s + l.delta, 0);
// Segunda-feira, 00h em Brasília (UTC-3).
function inicioSemana() {
  const br = new Date(Date.now() - 3 * 3600e3);
  const dia = Date.UTC(br.getUTCFullYear(), br.getUTCMonth(), br.getUTCDate() - ((br.getUTCDay() + 6) % 7));
  return new Date(dia + 3 * 3600e3).toISOString();
}
const EVENTO_DO_MOTIVO = {
  bloco_1: "bloco_1_concluido",
  bloco_2: "bloco_2_concluido",
  espelho_protocolo: "espelho_protocolo_ok",
  exercicio_transferencia: "exercicio_transferencia_ok",
};

// Planta de 90 regas: no ensaio tudo acontece no mesmo dia, então dá para plantar, e a rega fica para "amanhã".
const MARCOS_PRATICA = new Set([...Object.values(EVENTO_DO_MOTIVO), "video_parte_concluida", "leitura_engajada", "cofre_revisitado", "expedicao_concluida", "mural_postado"]);
function plantaDoEnsaio(e) {
  const t = (nome) => e.tabelas[nome] || [];
  return {
    plantada: t("planta_progresso").length > 0, ciclo_numero: 1, regas_no_ciclo: 0, frutos_colhidos: 0, regada_hoje: false, rega_liberada: false,
    praticou_hoje: t("caderno_friccao").some((x) => String(x.texto || "").trim()) || t("calibracoes").length > 0 || t("eventos_jornada").some((x) => MARCOS_PRATICA.has(x.tipo)),
    acao_origem: null, acao_ontem: null,
  };
}

const FUNCOES = {
  async planta_estado() {
    return plantaDoEnsaio(lerEnsaio());
  },
  async registrar_rega_planta({ acao }) {
    const e = lerEnsaio();
    if (acao !== "plantar") return { ...plantaDoEnsaio(e), ok: false, motivo: "sem_pratica" };
    await new Consulta("planta_progresso").upsert({ user_id: e.uid }, { onConflict: "user_id" });
    return { ...plantaDoEnsaio(lerEnsaio()), ok: true };
  },
  async meu_estagio() {
    const { ESTAGIOS, posEstagio, reflexaoConta } = await import("./perfil-dados.js"); // só aqui: perfil-dados.js importa auth.js, que importa este arquivo
    const e = lerEnsaio();
    const t = (nome) => e.tabelas[nome] || [];
    const evento = (tipo) => t("eventos_jornada").some((x) => x.tipo === tipo);
    const perfil = t("perfis_membros")[0];
    const passos = {
      turma: true, // o ensaio começa com o membro já aprovado
      anamnese: perfil?.anamnese_ciclo_atual >= 1,
      caderno: t("eventos_jornada").some((x) => x.tipo === "caderno_salvo" && !ehGuia(x.alvo)) || t("caderno_friccao").some(reflexaoConta),
      debate: evento("exercicio_transferencia_ok") || evento("guia_concluido"),
      cofre: t("progresso_conteudos").some((x) => /^cofre-ciclo-\d+$/.test(x.conteudo_slug) && x.concluido),
      micro: evento("micro_concluida") || t("calibracoes").some((x) => !ehGuia(x.conteudo_slug)) || guiaComMicro(t),
      investigacao: t("mural_posts").some((x) => x.parent_id && !t("mural_posts").some((o) => o.id === x.parent_id)),
      reavaliacao: t("ciclos_historico").some((x) => x.numero_ciclo >= 2),
    };
    const falta = ESTAGIOS.findIndex((s) => !s.passos.every(([k]) => passos[k]));
    const pos = Math.max(falta < 0 ? ESTAGIOS.length : falta, posEstagio(perfil?.estagio));
    const estagio = ESTAGIOS[pos - 1].k;
    if (perfil) {
      perfil.estagio = estagio;
      gravarEnsaio(e);
    }
    const frutos = pos === ESTAGIOS.length ? t("ciclos_historico").filter((x) => x.numero_ciclo >= 2).length : 0;
    return { estagio, nivel: pos - 1, frutos, passos }; // como no banco: 0 na Semente, 4 no Fruto
  },
  async receber_semente_boas_vindas() {
    const e = lerEnsaio();
    if ((e.tabelas.sementes_ledger || []).some((l) => l.motivo === "boas_vindas")) return 0;
    await new Consulta("sementes_ledger").insert({ user_id: e.uid, delta: 1, motivo: "boas_vindas", referencia: "boas-vindas" });
    return 1;
  },
  async creditar_semente_marco({ p_motivo: motivo, p_referencia: ref, p_delta: delta }) {
    const e = lerEnsaio();
    const t = (nome) => e.tabelas[nome] || [];
    const temMarco = EVENTO_DO_MOTIVO[motivo]
      ? t("eventos_jornada").some((x) => x.tipo === EVENTO_DO_MOTIVO[motivo] && x.alvo === ref)
      : motivo === "micro"
        ? t("calibracoes").some((x) => x.conteudo_slug === ref) && (!ehGuia(ref) || (t("calibracoes").some((x) => x.conteudo_slug === ref && x.respostas_json?.final) && praticou(t, ref)))
        : t("expedicoes_membro").some((x) => x.slug === ref && x.status === "concluida");
    if (!temMarco) return { ok: false, motivo: "sem_marco" };
    const razao = t("sementes_ledger");
    if (razao.some((l) => l.motivo === motivo && l.referencia === ref)) return { ok: true, creditada: false, motivo: "ja_creditado" };
    const semana = somar(razao.filter((l) => l.delta > 0 && l.criado_em >= inicioSemana()));
    if (semana + delta > 10) return { ok: false, motivo: "teto_semanal", restante: Math.max(0, 10 - semana) };
    await new Consulta("sementes_ledger").insert({ user_id: e.uid, delta, motivo, referencia: ref });
    return { ok: true, creditada: true, delta };
  },
  async votar_pauta_com_sementes({ p_pauta_id: pauta, p_qtd: qtd }) {
    const e = lerEnsaio();
    const saldo = somar(e.tabelas.sementes_ledger || []);
    if (saldo < qtd) return { ok: false, motivo: "saldo_insuficiente", saldo };
    await new Consulta("pautas_votos").insert({ pauta_id: pauta, user_id: e.uid, sementes: qtd });
    await new Consulta("sementes_ledger").insert({ user_id: e.uid, delta: -qtd, motivo: "voto_pauta", referencia: pauta });
    return { ok: true, saldo: saldo - qtd };
  },
  async semear_colega_mural({ p_post_id: post }) {
    const e = lerEnsaio();
    if ((e.tabelas.mural_posts || []).some((p) => p.id === post)) return { ok: false, motivo: "auto_envio" };
    const envios = e.tabelas.mural_sementes_envios || [];
    if (envios.some((x) => x.post_id === post)) return { ok: false, motivo: "ja_semeado" };
    const naSemana = envios.filter((x) => x.criado_em >= inicioSemana()).length;
    if (naSemana >= 3) return { ok: false, motivo: "limite_semanal" };
    await new Consulta("mural_sementes_envios").insert({ remetente_id: e.uid, post_id: post });
    return { ok: true, restantes: 2 - naSemana };
  },
};

// Leituras da turma: vêm do banco, mas sem marcar nada como "meu", e o Mural soma o que foi escrito no ensaio.
async function lerDaTurma(real, nome, args) {
  const r = await real.rpc(nome, args);
  if (r.error || nome === "destaques_mesa_listar") return { ...r, data: r.data?.map((d) => ({ ...d, e_meu: false })) ?? null };
  const e = lerEnsaio();
  const perfil = e.tabelas.perfis_membros?.[0];
  const reacoes = e.tabelas.mural_reacoes || [];
  const meus = (e.tabelas.mural_posts || [])
    .filter((p) => p.conteudo_slug === args.p_conteudo_slug)
    .map((p) => ({ ...p, e_meu: true, autor_nome: perfil?.nome || "Membro", autor_avatar: perfil?.avatar_url || null, autor_estagio: perfil?.estagio || "semente", autor_lente: perfil?.lente_atual || null, reacoes_presentes: [] }));
  const daTurma = r.data.filter((p) => !p.oculto_moderacao).map((p) => ({ ...p, e_meu: false }));
  const data = [...daTurma, ...meus].map((p) => {
    const minhas = reacoes.filter((x) => x.post_id === p.id).map((x) => x.tipo);
    return { ...p, minhas_reacoes: minhas, reacoes_presentes: [...new Set([...(p.reacoes_presentes || []), ...minhas])] };
  });
  return { data, error: null };
}

let ensaio = null;
/** Cliente que as páginas recebem de getClient() enquanto o modo está ligado. */
export function clienteDoModo(real) {
  ensaio ||= {
    from(tabela) {
      const recorte = COMPARTILHADAS[tabela];
      const consulta = new Consulta(tabela);
      if (recorte) consulta.select = (...a) => recorte(real.from(tabela).select(...a), lerEnsaio().turma);
      return consulta;
    },
    async rpc(nome, args = {}) {
      if (nome === "cc_mural_listar" || nome === "destaques_mesa_listar") return lerDaTurma(real, nome, args);
      if (nome === "obter_estatisticas_desafio") return real.rpc(nome, args); // só leitura, números somados
      if (FUNCOES[nome]) return { data: await FUNCOES[nome](args), error: null };
      return { data: null, error: { message: `Sem efeito no modo membro novo: ${nome}` } };
    },
    storage: { from: (balde) => ({ createSignedUrl: (...a) => real.storage.from(balde).createSignedUrl(...a) }) },
    auth: { updateUser: async () => ({ data: null, error: null }) },
  };
  return ensaio;
}
