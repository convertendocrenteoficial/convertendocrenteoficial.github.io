// Dados e peças comuns da Ágora. O banco só é alcançado pelas funções agora_* (supabase/migrations/20261224120000_agora.sql):
// o contato de alguém só chega aqui quando já está liberado para quem pediu.
// No modo "Ver como membro novo", tudo roda em memória nesta aba e nada é gravado (ver ENSAIO, no fim do arquivo).

import { getClient, getState, traduzirErro } from "./auth.js";
import { modoMembroNovo } from "./modo-membro-novo.js";
import { iniciais, lenteDe, LENTES } from "./perfil-dados.js";
import { apagarArquivos, apagarTodas, enderecoDaFoto } from "./agora-midia.js";
import { buscarApple } from "./agora-itunes.js";
import { TEXTOS_LENTE, ehExemplo, apiExemplo } from "./agora-exemplos.js";

/* ---------- Listas (os códigos são os mesmos aceitos pelo banco) ---------- */
export const AREAS = {
  tecnologia: "Tecnologia", educacao: "Educação", direito: "Direito", saude: "Saúde", psicologia: "Psicologia", engenharia: "Engenharia",
  negocios: "Negócios", comunicacao: "Comunicação", artes: "Artes", ciencias: "Ciências", humanas: "Humanas", servico_publico: "Serviço público",
  oficios: "Ofícios e serviços", estudante: "Estudante", outra: "Outra área",
};
export const ABERTURAS = {
  papo_profundo: "Papo profundo", troca_profissional: "Troca profissional", minha_cidade: "Conhecer gente da minha cidade", so_observando: "Só observando",
};
// No card da lista cabem três etiquetas em uma linha.
export const ABERTURAS_CURTAS = { papo_profundo: "Papo profundo", troca_profissional: "Troca", minha_cidade: "Minha cidade", so_observando: "Observando" };
export const UFS = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO", "EX"];
// As perguntas que a pessoa escolhe, na ordem do seletor: [pergunta, exemplo do campo]. A primeira é a padrão.
export const PERGUNTAS = {
  horas_conversando: ["Fico horas conversando sobre...", "Ex.: livros de história, música, psicologia, cinema, viagem..."],
  mudar_opiniao: ["Tente mudar minha opinião sobre...", "Ex.: trabalho remoto, livros físicos vs. Kindle, cinema..."],
  pedem_conselho: ["As pessoas costumam me pedir conselho sobre...", "Ex.: carreira, educação, finanças, treino, indicação de livros..."],
  quero_aprender: ["Algo que eu quero aprender ou explorar agora", "Ex.: outro idioma, investir melhor, filosofia, cozinhar..."],
  quase_nao_converso: ["O que quase não converso fora daqui", "Ex.: dúvidas sobre sentido, política sem torcida, livros difíceis..."],
};
// Rótulos no card. "digerindo" é a pergunta antiga: não é mais oferecida, mas quem já respondeu continua com ela.
export const FRASES = { digerindo: "O que tô digerindo nessa fase", ...Object.fromEntries(Object.entries(PERGUNTAS).map(([k, [t]]) => [k, t])) };
export const REFERENCIAS = { livro: "Livro", musica: "Música", filme: "Filme" };
export const TIPOS_INDICACAO = { livro: "Livro", musica: "Música", filme: "Filme", documentario: "Documentário", podcast: "Podcast", artigo_video: "Artigo / Vídeo" };
export const nomeTipo = (t) => TIPOS_INDICACAO[t] || TIPOS_INDICACAO.artigo_video; // "texto" e "video" são os antigos
export const MOTIVOS = { visao: "Pela visão", trabalho: "Pelo trabalho", repertorio: "Pelo repertório", momento: "Pelo momento" };
export const ANCORAS = { trabalho: "Sobre seu trabalho", busca: "Sobre o que busca", referencia: "Sobre essa referência", momento: "Sobre o momento", fotos: "Sobre suas fotos / recortes", mesa: "Sobre o seu aviso na Mesa" };
export const NIVEIS = { mutual_only: "🔒 Só após conexão", public: "Visível para todos", hidden: "Oculto" };
export const NIVEIS_EXPLICA = {
  mutual_only: "aparece trancado com cadeado e só abre após Afinidade mútua ou Fio aceito.",
  public: "qualquer membro da Ágora vê e pode clicar direto no seu card.",
  hidden: "não aparece para ninguém.",
};
export const NIVEIS_RETORNO = {
  mutual_only: "No seu card: trancado com cadeado até haver conexão",
  public: "No seu card: visível para qualquer membro",
  hidden: "Não aparece no seu card",
};
export const CANAIS = {
  whatsapp: { t: "WhatsApp", dica: "DDD e número", link: (v) => `https://wa.me/${v}` },
  instagram: { t: "Instagram", dica: "@seu.perfil", link: (v) => `https://www.instagram.com/${v}/` },
  linkedin: { t: "LinkedIn", dica: "linkedin.com/in/voce", link: (v) => `https://www.linkedin.com/in/${v}/` },
};

export const local = (c) => [c?.cidade, c?.uf === "EX" ? "Exterior" : c?.uf].filter(Boolean).join("/");
// O banco devolve "Lisboa, Portugal/EX" no quórum.
export const lugarDoBanco = (t) => String(t || "").replace(/\/EX$/, "/Exterior");
export const ehAdmin = () => getState().role === "admin";

// Membros de exemplo para o admin testar a Ágora com o próprio card ligado. Só ele vê, e nada vai ao banco.
const CHAVE_TESTE = "cc-agora-exemplos";
let testeDesligado = null;
/** O admin pode usar o teste? No "Ver como membro novo", não: ali a Ágora aparece como o membro a encontra. */
export const podeTestar = () => ehAdmin() && !modoMembroNovo();
export function modoTeste() {
  if (testeDesligado === null) {
    try {
      testeDesligado = localStorage.getItem(CHAVE_TESTE) === "desligado";
    } catch (_) {
      testeDesligado = false;
    }
  }
  return podeTestar() && !testeDesligado;
}
export function ligarTeste(sim) {
  testeDesligado = !sim;
  try {
    localStorage.setItem(CHAVE_TESTE, sim ? "ligado" : "desligado");
  } catch (_) {}
}

/* ---------- Peças de tela ---------- */
export function el(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "text") n.textContent = v; // texto de membro entra sempre por aqui, nunca como HTML
    else if (k.startsWith("on")) n.addEventListener(k.slice(2).toLowerCase(), v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  n.append(...filhos.flat().filter((f) => f != null && f !== false));
  return n;
}
export function icone(d) {
  const s = el("span", { class: "ag-ic", "aria-hidden": "true" });
  s.innerHTML = `<svg viewBox="0 0 24 24" focusable="false">${d}</svg>`;
  return s;
}
export function avatar(nome, url) {
  const a = el("span", { class: "ag-avatar", "aria-hidden": "true", text: iniciais(nome) });
  if (url) {
    const img = new Image();
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    img.onload = () => a.replaceChildren(img);
    enderecoDaFoto(url).then((u) => (img.src = u), () => {}); // sem foto, fica a inicial
  }
  return a;
}
export const opcoes = (lista, vazio) => [el("option", { value: "", text: vazio }), ...Object.entries(lista).map(([v, t]) => el("option", { value: v, text: t }))];

/** Evento limpo para um futuro observador do app: só o tipo e, no máximo, o slug do filósofo. */
export function avisar(tipo, lente = null) {
  dispatchEvent(new CustomEvent("cc-agora", { detail: lenteDe(lente) ? { tipo, lente } : { tipo } }));
}

/* ---------- Banco ---------- */
const MENSAGENS = {
  card_inativo: "Ative o seu card antes: na Ágora, ninguém aborda escondido.",
  card_indisponivel: "Este card não está mais na Ágora.",
  outra_lente: "Esta pergunta é respondida por quem está nesta lente agora.",
  musica_invalida: "Esta música não pôde ser salva. Escolha outra ou cole um link do Spotify ou do YouTube.",
  sem_banco: "A Ágora ainda está sendo ligada. Por enquanto, só as prévias funcionam.",
  foto_tipo: "Este arquivo não é uma foto. Escolha uma imagem JPG, PNG, WebP ou HEIC.",
  foto_corrompida: "Não consegui abrir esta foto. O arquivo pode estar corrompido ou em um formato que o seu navegador não lê. Tente outra.",
  foto_envio: "A foto não foi enviada. Confira a internet e tente de novo.",
  foto_invalida: "Esta foto não está mais aqui. Feche e abra o Meu Card.",
  foto_apagar: "Não consegui apagar as fotos agora, então nada foi apagado. Tente de novo.",
  galeria_cheia: "A galeria vai até 6 fotos. Remova uma para colocar outra.",
  sem_anamnese: "Conclua a Anamnese para destravar o seu card.",
};
export function mensagemErro(err) {
  const m = String(err?.message || "");
  if (MENSAGENS[m]) return MENSAGENS[m];
  if (err?.code === "23514" || err?.code === "22P02") return "Algum campo está fora do formato. Confira e tente de novo.";
  return traduzirErro(err);
}
export const semAcesso = (err) => err?.code === "42501";
export const semBanco = (err) => ["PGRST202", "42883"].includes(String(err?.code || ""));

// Antes de a migration rodar, a página abre mesmo assim, só com os exemplos, e nada pode ser salvo.
let semMigration = false;
const LEITURAS_SEM_BANCO = new Set(["agora_mapa", "agora_listar_cards", "agora_meu_card", "agora_respostas", "agora_caixa"]);

async function rpc(nome, args = {}) {
  if (modoMembroNovo()) return ENSAIO[nome](args);
  if (!semMigration) {
    const { data, error } = await getClient().rpc(nome, args);
    if (!error) return data;
    if (!semBanco(error)) throw error;
    if (!LEITURAS_SEM_BANCO.has(nome)) throw new Error("sem_banco");
    semMigration = true;
  }
  if (LEITURAS_SEM_BANCO.has(nome)) return ENSAIO[nome](args);
  throw new Error("sem_banco");
}
// Música e podcast saem direto do aparelho e, se a Apple não responder, pela Edge Function.
// Livro passa sempre por ela (a chave do Google fica lá).
// Qualquer falha vira lista vazia: a pessoa preenche à mão.
async function buscarMidia(kind, q) {
  if (kind !== "book") {
    const items = await buscarApple(kind, q).catch(() => null);
    if (items) return { items };
  }
  try {
    const { data, error } = await getClient().functions.invoke(`agora-media-search?${new URLSearchParams({ kind, q })}`, { method: "GET" });
    if (error) throw error;
    return { items: data?.items || [], aviso: data?.aviso };
  } catch (_) {
    return { items: [], aviso: "A busca está fora do ar agora. Preencha à mão ou cole um link." };
  }
}
// Só leitura: os guias da Biblioteca que esta conta já pode ver (quem decide é o banco).
let guias = null;
const semAcento = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
async function buscarBiblioteca(q) {
  guias ||= Promise.all([
    getClient().from("conteudos").select("slug,titulo").eq("publicado", true).eq("tipo", "guia_leitura_ficcao"),
    getClient().from("conteudos_guias").select("*"),
  ]).then(([novos, antigos]) => [
    ...(novos.data || []).map((g) => ({ titulo: g.titulo, slug: g.slug })),
    ...(antigos.data || []).filter((g) => g.publicado !== false).map((g) => ({ titulo: g.livro || g.titulo, autor: g.autor, slug: g.slug || String(g.id) })),
  ]);
  const alvo = semAcento(q);
  return (await guias).filter((g) => semAcento(`${g.titulo} ${g.autor || ""}`).includes(alvo)).slice(0, 4)
    .map((g) => ({ provider: "biblioteca", kind: "book", title: g.titulo, subtitle: g.autor || undefined, slug: String(g.slug || "").toLowerCase() }));
}
const filtros = (f) => ({ p_area: f.area || null, p_uf: f.uf || null, p_cidade: f.cidade || null, p_abertura: f.abertura || null });

export const api = {
  mapa: (f) => rpc("agora_mapa", filtros(f)),
  listar: (f, pular = 0) => rpc("agora_listar_cards", { ...filtros(f), p_lente: f.lente || null, p_pular: pular }),
  abrir: async (card, minhaLente) => (ehExemplo(card) ? apiExemplo.abrir(card, minhaLente, modoTeste()) : rpc("agora_abrir_card", { p_card: card })),
  meuCard: () => rpc("agora_meu_card"),
  salvar: (dados) => rpc("agora_salvar_card", { p_dados: dados }),
  // As fotos saem primeiro: se o Storage falhar, o card fica e a pessoa pode tentar de novo.
  apagar: async (comFotos) => {
    if (comFotos) await apagarTodas();
    return rpc("agora_apagar_card");
  },
  salvarAvatar: (path, oculto) => rpc("agora_salvar_avatar", { p_path: path, p_oculto: oculto }),
  galeria: (acao, path, { legenda = null, posicao = null } = {}) => rpc("agora_galeria", { p_acao: acao, p_path: path, p_legenda: legenda, p_posicao: posicao }),
  respostas: (lente) => rpc("agora_respostas", { p_lente: lente }),
  responder: (lente, texto) => rpc("agora_responder_lente", { p_lente: lente, p_texto: texto }),
  caixa: () => rpc("agora_caixa"),
  marcarLidos: () => rpc("agora_marcar_lidos"),
  ressoar: async (card, motivo) => (ehExemplo(card) ? apiExemplo.ressoar(card, motivo) : rpc("agora_ressoar", { p_card: card, p_motivo: motivo })),
  puxarFio: async (card, ancora, texto) => (ehExemplo(card) ? apiExemplo.puxarFio(card, ancora, texto, modoTeste()) : rpc("agora_puxar_fio", { p_card: card, p_ancora: ancora, p_texto: texto })),
  responderFio: async (fio, aceitar) => (ehExemplo(fio) ? apiExemplo.responderFio(fio, aceitar) : rpc("agora_responder_fio", { p_fio: fio, p_aceitar: aceitar })),
  indicar: async (card, tipo, titulo, nota, meta = null) => (ehExemplo(card) ? { ok: true } : rpc("agora_indicar", { p_card: card, p_tipo: tipo, p_titulo: titulo, p_nota: nota, ...(meta && { p_meta: meta }) })),
  musicaTema: (faixa) => rpc("agora_musica_tema", { p_faixa: faixa }),
  formatosAdmin: () => rpc("admin_agora_formatos"),
  buscarMidia,
  buscarBiblioteca,
  moderar: (tipo, id, ocultar) => rpc("agora_moderar", { p_tipo: tipo, p_id: id, p_ocultar: ocultar }),
  radar: () => rpc("agora_radar"),
  fotosAdmin: () => rpc("agora_fotos_admin"),
  preferencias: ({ encontro = null, email = null, leitura = null } = {}) => rpc("agora_preferencias", { p_encontro: encontro, p_email: email, p_leitura: leitura }),
  lendo: (titulo) => rpc("agora_lendo", { p_titulo: titulo || null }),
  quorum: () => rpc("get_agora_city_quorum"),
  pares: () => rpc("get_agora_weekly_pairs"),
  leituras: () => rpc("agora_leituras"),
  guias: () => rpc("agora_debates_guias"),
  mesa: () => rpc("agora_mesa_listar"),
  mesaPublicar: (categoria, texto, naCidade) => rpc("agora_mesa_publicar", { p_categoria: categoria, p_texto: texto, p_na_cidade: naCidade }),
  mesaEncerrar: (id) => rpc("agora_mesa_encerrar", { p_id: id }),
  quorunsAdmin: () => rpc("admin_get_city_quorums"),
  niveisAdmin: () => rpc("admin_agora_niveis"),
  removerFoto: async (card, path) => {
    await rpc("agora_remover_foto", { p_card: card, p_path: path }); // já some para todo mundo
    await apagarArquivos([path]);
  },
};

/* ---------- ENSAIO: modo "Ver como membro novo" ----------
   Mostra a Ágora como ela nasce: sem outros membros, e só com o que a pessoa criar no ensaio.
   A chave começa com "cc-membros-ensaio", então some ao recomeçar, sair do modo ou sair da conta. */
const CHAVE_ENSAIO = "cc-membros-ensaio:agora";
const lerEnsaio = () => {
  try {
    return JSON.parse(sessionStorage.getItem(CHAVE_ENSAIO)) || { card: null, respostas: {} };
  } catch (_) {
    return { card: null, respostas: {} };
  }
};
const gravarEnsaio = (e) => sessionStorage.setItem(CHAVE_ENSAIO, JSON.stringify(e));
async function perfilEnsaio() {
  const { data: p } = await getClient().from("perfis_membros").select("*").eq("user_id", getState().user.id).maybeSingle();
  return { nome: p?.nome || "Membro", avatar: p?.avatar_url || null, lente: p?.lente_atual || null, estagio: p?.estagio || "semente", anamnese: p?.anamnese_ciclo_atual >= 1 && Boolean(p?.lente_atual) };
}
// Fotos do ensaio: só na memória, somem ao recarregar. O endereço é local, então nem caberia no sessionStorage.
let fotosEnsaio = { avatar_path: null, avatar_oculto: false, gallery_photos: [] };
async function meuVisivel() {
  const { card } = lerEnsaio();
  if (!card?.is_visible) return null;
  const { anamnese: _, ...p } = await perfilEnsaio();
  const f = fotosEnsaio;
  return { ...card, ...p, avatar: f.avatar_path || (f.avatar_oculto ? null : p.avatar), fotos: f.gallery_photos, e_meu: true, mutuo: false };
}
const passa = (c, a) =>
  (!a.p_lente || c.lente === a.p_lente) && (!a.p_area || c.area === a.p_area) && (!a.p_uf || c.uf === a.p_uf) && (!a.p_cidade || c.cidade === a.p_cidade) && (!a.p_abertura || c.aberturas.includes(a.p_abertura));

const ENSAIO = {
  async agora_mapa(a) {
    const p = await perfilEnsaio();
    const eu = await meuVisivel();
    return {
      eu: { lente: p.lente, anamnese: p.anamnese, visivel: Boolean(eu) },
      nao_lidos: 0,
      lentes: LENTES.map((l) => ({ slug: l.slug, sintese: TEXTOS_LENTE[l.slug]?.[0] || l.treina, pergunta: TEXTOS_LENTE[l.slug]?.[1] || l.pergunta_contraponto, membros: eu && passa(eu, { ...a, p_lente: l.slug }) ? 1 : 0, censo: eu?.lente === l.slug && eu.area ? [eu.area] : [] })),
      locais: eu?.uf ? [{ uf: eu.uf, cidade: eu.cidade }] : [],
    };
  },
  async agora_listar_cards(a) {
    const eu = await meuVisivel();
    return eu && passa(eu, a) ? [eu] : [];
  },
  async agora_abrir_card() {
    const eu = await meuVisivel();
    if (!eu) throw new Error("card_indisponivel");
    const abertos = Object.keys(CANAIS).filter((c) => eu[c]).map((c) => ({ canal: c, valor: eu[c], nivel: eu[`${c}_nivel`] }));
    return { ...eu, minha_lente: eu.lente, meu_motivo: null, fio: "nenhum", contatos: { abertos, condicionais: [] } };
  },
  agora_debates_guias: async () => [],
  agora_meu_card: async () => ({ perfil: await perfilEnsaio(), card: lerEnsaio().card && { ...lerEnsaio().card, ...fotosEnsaio }, midia: { orfaos: [] } }),
  async agora_salvar_card({ p_dados }) {
    const e = lerEnsaio();
    e.card = { ...e.card, ...p_dados, card_id: e.card?.card_id || crypto.randomUUID() };
    gravarEnsaio(e);
    return ENSAIO.agora_meu_card();
  },
  async agora_apagar_card() {
    gravarEnsaio({ card: null, respostas: {} });
    fotosEnsaio = { avatar_path: null, avatar_oculto: false, gallery_photos: [] };
  },
  async agora_salvar_avatar({ p_path, p_oculto }) {
    fotosEnsaio = { ...fotosEnsaio, avatar_path: p_path, avatar_oculto: !p_path && p_oculto };
    return { antigo: null };
  },
  async agora_galeria({ p_acao, p_path, p_legenda, p_posicao }) {
    let g = fotosEnsaio.gallery_photos.map((f) => ({ ...f }));
    const f = g.find((x) => x.path === p_path);
    if (p_acao === "adicionar") g.push({ id: p_path, path: p_path, caption: null });
    if (p_acao === "legenda") f.caption = p_legenda.trim() || null;
    if (p_acao === "remover" || p_acao === "mover") g = g.filter((x) => x !== f);
    if (p_acao === "mover") g.splice(p_posicao, 0, f);
    fotosEnsaio = { ...fotosEnsaio, gallery_photos: g };
    return g;
  },
  async agora_respostas({ p_lente }) {
    const eu = await meuVisivel();
    const texto = lerEnsaio().respostas[p_lente];
    return eu && texto ? [{ id: "ensaio", texto, nome: eu.nome, avatar: eu.avatar, card_id: eu.card_id, e_meu: true, oculto: false }] : [];
  },
  async agora_responder_lente({ p_lente, p_texto }) {
    const e = lerEnsaio();
    e.respostas[p_lente] = p_texto.trim();
    gravarEnsaio(e);
  },
  agora_caixa: async () => ({ ressonancias: [], fios: [], enviados: [], indicacoes: [] }),
  agora_marcar_lidos: async () => {},
  async agora_preferencias({ p_encontro, p_email, p_leitura }) {
    const e = lerEnsaio();
    if (!e.card) throw new Error("card_inativo");
    if (p_encontro != null) e.card.meetup_opt_in = p_encontro;
    if (p_email != null) e.card.email_notifications = p_email;
    if (p_leitura != null) e.card.compartilhar_leitura = p_leitura;
    gravarEnsaio(e);
  },
  async get_agora_city_quorum() {
    const { card } = lerEnsaio();
    const eu = Boolean(card?.meetup_opt_in);
    return { city_display: card?.cidade ? local(card) : null, count_opt_in: eu ? 1 : 0, quorum_target: 5, user_opted_in: eu, quorum_reached: false };
  },
  async agora_lendo({ p_titulo }) {
    const e = lerEnsaio();
    if (!e.card) throw new Error("card_inativo");
    e.card.lendo_livro = p_titulo;
    gravarEnsaio(e);
  },
  async agora_musica_tema({ p_faixa }) {
    const e = lerEnsaio();
    if (!e.card) throw new Error("card_inativo");
    e.card.featured_track = p_faixa;
    gravarEnsaio(e);
    return p_faixa;
  },
  admin_agora_formatos: async () => [],
  get_agora_weekly_pairs: async () => [],
  agora_leituras: async () => [],
  async agora_mesa_listar() {
    const eu = await meuVisivel();
    const { mesa } = lerEnsaio();
    return eu && mesa ? [{ ...mesa, card_id: eu.card_id, nome: eu.nome, avatar: eu.avatar, lente: eu.lente, cidade: eu.cidade, uf: eu.uf, e_meu: true }] : [];
  },
  async agora_mesa_publicar({ p_categoria, p_texto, p_na_cidade }) {
    const e = lerEnsaio();
    if (e.mesa) return { ok: false, motivo: "ja_tem" };
    e.mesa = { id: "ensaio", category: p_categoria, content: p_texto.trim(), city_normalized: p_na_cidade ? "ensaio" : null, expires_at: new Date(Date.now() + 7 * 864e5).toISOString() };
    gravarEnsaio(e);
    return { ok: true };
  },
  async agora_mesa_encerrar() {
    const e = lerEnsaio();
    delete e.mesa;
    gravarEnsaio(e);
    return { ok: true };
  },
};
