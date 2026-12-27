// Dados e regras da Anamnese Interativa e da página "Meu Perfil" (Ciclo 1 · CC-MET 1.2-RC2.1).
// Fonte única para as duas páginas. Especificação: docs/spec-anamnese-perfil.md
// Regras de método: nada de nota única, soma ou ranking; os 5 critérios sempre separados;
// linguagem de treino ("hábito em prática", "ponto de treino"), nunca diagnóstico.

import { getClient } from "./auth.js";
import { ehGuia, registroConta } from "./guia-regras.js";

export const CICLO_DIAS = 90;
// Protocolo do Cofre: um registro por ciclo (o do Ciclo 1 continua com o slug de sempre).
export const slugCofre = (ciclo = 1) => `cofre-ciclo-${ciclo}`;
export const CHAVE_LOCAL = "cc-membros-perfil"; // apagada no "Sair" (limparDadosLocais)
export const CHAVE_ADIADA = "cc-membros-anamnese-adiada";

/* ---------- Etapa 1 · Bloco A ---------- */
export const TEMPOS = [
  { v: "menos_30", t: "< 30 min" },
  { v: "30_60", t: "30 a 60 min" },
  { v: "1_2h", t: "1 a 2h" },
  { v: "mais_2h", t: "Mais de 2h" },
];

// Textos do dono da página: não reescrever. `partida` e `segundo` aceitam **negrito** (ver textoRico).
// O objetivo só orienta por onde começar: nunca entra em Lente, Contraponto, Trilha Adaptativa ou critérios CC-MET.
const VER_COFRE = { cta: "Abrir meu Cofre", href: "meu-perfil.html#cofre" };
const VER_DEBATE = { cta: "Abrir o Debate 03", href: "conteudos.html#ler=debate-03-a-mesma-regua" };
export const OBJETIVOS = [
  {
    v: "entender_fe", t: "Examinar minha fé ou visão de mundo", frase: "examinar sua fé ou visão de mundo",
    gancho: "Leia pensando na sua própria visão: onde ela aparece ali, e com que régua.",
    partida: "Seu ponto de partida: guarde uma convicção no **Cofre** (100% privado) e abra o **Debate 03** na Biblioteca testando a sua própria régua.",
    segundo: "Segundo foco: quando quiser, guarde uma convicção no **Cofre** (privado) para testar ao longo do ciclo.",
    atalho: VER_COFRE,
  },
  {
    v: "repertorio", t: "Aprofundar bagagem e repertório de estudos", frase: "aprofundar sua bagagem e repertório de estudos",
    gancho: "Guarde as fontes e os estudos citados: eles entram no seu repertório do ciclo.",
    partida: "Seu ponto de partida: comece pelas análises e fontes do **Debate 03** na Biblioteca e fique de olho nas enquetes do **Clube de Fontes e Leitura** nos Avisos.",
    segundo: "Segundo foco: acompanhe as fontes do **Debate 03** na Biblioteca e as enquetes do **Clube de Fontes e Leitura** nos Avisos.",
    atalho: VER_DEBATE,
  },
  {
    v: "conversar_diferente", t: "Debater e trocar fora da minha bolha", frase: "debater e trocar fora da sua bolha",
    gancho: "Repare como os dois lados podem ser ouvidos com a mesma régua antes de responder.",
    partida: "Seu ponto de partida: entre no **Mural da Turma** dentro do Debate 03 para trocar objeções com a mesma régua e participe do **Debate temático de terça às 19h na turma**.",
    segundo: "Segundo foco: passe no **Mural da Turma** e participe do **Debate temático de terça às 19h na turma**.",
    atalho: VER_DEBATE,
  },
  {
    v: "conexoes_reais", t: "Conhecer pessoas e criar conexões reais", frase: "conhecer pessoas e criar conexões reais",
    gancho: "Repare nos pontos que rendem boa conversa — eles são ótimo gancho para trocar na Ágora.",
    partida: "Seu ponto de partida: monte seu card na **Ágora** para encontrar gente na mesma sintonia (amizades, trocas e vínculos reais), ver o **Quórum da sua cidade** e usar **Afinidade** ou **Fio** — seus contatos ficam trancados até a conexão.",
    segundo: "Segundo foco: quando quiser abrir espaço para vínculos reais, monte seu card na **Ágora** (contatos trancados até a conexão).",
    atalho: { cta: "Montar meu card na Ágora", href: "agora.html" },
  },
  {
    v: "transicao_conflito", t: "Atravessar uma fase de transição ou conflito", frase: "atravessar uma fase de transição ou conflito",
    gancho: "Anote no seu Cofre o que mexeu com você — sem pressa de fechar conclusão agora.",
    partida: "Seu ponto de partida: use o **Cofre** para organizar o que está vivendo em sigilo — e, se quiser um espaço fechado para compartilhar histórias, vivências e desabafar com quem passa por fase parecida (fora de debate ou análise), conheça a **Escuta Ativa** (entrada própria; não substitui terapia).",
    segundo: "Segundo foco: use o **Cofre** em sigilo ou conheça a **Escuta Ativa**, espaço fechado para trocar vivências e desabafar fora do formato de debate (entrada própria; não substitui terapia).",
    atalho: VER_COFRE,
  },
  {
    v: "acompanhar_ritmo", t: "Acompanhar os debates no meu próprio ritmo", frase: "acompanhar os debates no seu próprio ritmo",
    gancho: "Leia no seu tempo e guarde só o ponto que fizer sentido testar esta semana.",
    partida: "Seu ponto de partida: acompanhe os resumos nos **Avisos** e leia a síntese escrita da **Biblioteca** no seu tempo, sem pressão de entrar ao vivo.",
    segundo: "Segundo foco: sem pressa — os resumos nos **Avisos** e as sínteses escritas deixam você seguir no seu tempo.",
    atalho: { cta: "Ir para a Biblioteca", href: "conteudos.html#analises" },
  },
];
// Valores aposentados em 25/12/2026: registro ou histórico antigo continua sendo lido.
const OBJETIVOS_ANTIGOS = { argumentar: "repertorio", sair_duvidas: "transicao_conflito" };
/** Opção atual para um valor salvo (antigo ou novo); null se ele não existe mais. */
export const objetivoDe = (v) => achar(OBJETIVOS, OBJETIVOS_ANTIGOS[v] || v);
/** [principal, complementar] do perfil, já válidos. Sem principal válido, a seleção fica vazia. */
export function objetivosDoPerfil(perfil) {
  const a = objetivoDe(perfil?.objetivo_comunidade)?.v || "";
  const b = objetivoDe(perfil?.objetivo_secundario)?.v || "";
  return [a, a && b !== a ? b : ""];
}
/** Um toque na opção `v`: marca, troca a complementar, desmarca ou promove. Devolve [principal, complementar]. */
export function alternarObjetivo([principal, complementar], v) {
  if (v === principal) return [complementar, ""];
  if (v === complementar) return [principal, ""];
  return principal ? [principal, v] : [v, ""];
}
/** Texto com **negrito** em nós de DOM (sem HTML). */
export const textoRico = (t) => t.split("**").map((x, i) => (i % 2 ? Object.assign(document.createElement("strong"), { textContent: x }) : x));

export const POSICOES = [
  { v: "crente_praticante", t: "Crente praticante" },
  { v: "crente_sem_igreja", t: "Crente sem igreja" },
  { v: "em_duvida", t: "Em dúvida" },
  { v: "sem_religiao", t: "Sem religião" },
  { v: "outro", t: "Outro" },
  { v: "prefiro_nao", t: "Prefiro não informar" },
];

export const INFANCIA = [
  { v: "sim", t: "Sim" },
  { v: "mudou_uma", t: "Mudou uma vez" },
  { v: "mudou_mais", t: "Mudou mais de uma vez" },
  { v: "prefiro_nao", t: "Prefiro não informar" },
];

export const INFLUENCIAS = [
  { v: "familia", t: "Família" },
  { v: "igreja", t: "Igreja/comunidade" },
  { v: "leitura", t: "Leitura/estudo" },
  { v: "experiencia", t: "Experiência pessoal" },
  { v: "amigos", t: "Amigos" },
  { v: "crise", t: "Crise ou perda" },
  { v: "outro", t: "Outro" },
];

/* ---------- Etapa 2 · Bloco B (1 a 6, sem ponto neutro) ---------- */
// reverso: no espelho, 6 vira 1 (concordar com a frase indica o hábito oposto).
// habito: como o item aparece no perfil, sempre como prática a treinar, nunca como rótulo.
export const BLOCO_B = [
  { k: "i6", n: 6, reverso: true, t: "Quando alguém critica uma convicção importante minha, costumo sentir como um ataque pessoal.", habito: "Separar a crítica à ideia de uma crítica a você" },
  { k: "i7", n: 7, t: "Antes de rebater quem discorda de mim, busco entender o ponto mais forte do argumento dessa pessoa.", habito: "Entender o ponto mais forte do argumento contrário antes de rebater" },
  { k: "i8", n: 8, t: "Exijo das ideias com que concordo o mesmo nível de prova que exijo das ideias de que discordo.", habito: "Usar a mesma régua para as ideias de que gosta e para as de que discorda" },
  { k: "i9", n: 9, t: "Consigo dizer claramente que tipo de evidência ou argumento me faria revisar uma convicção importante.", habito: "Dizer com clareza o que faria você revisar uma convicção" },
  { k: "i10", n: 10, reverso: true, t: "Se uma crença me traz paz ou sentido, isso já pesa mais para mim do que saber se ela se sustenta.", habito: "Separar o conforto de uma crença da pergunta sobre se ela se sustenta" },
  { k: "i11", n: 11, t: "Antes de concluir algo sobre um grupo inteiro (crentes, ateus, igrejas), penso nos casos que não conheço.", habito: "Lembrar dos casos que você não conhece antes de falar de um grupo inteiro" },
  { k: "i12", n: 12, t: "Sei explicar por que confio nas minhas principais fontes de informação — e em quais assuntos não confiaria nelas.", habito: "Saber por que confia nas suas fontes, e em que assuntos não confiaria" },
];
export const ESCALA_B = [1, 2, 3, 4, 5, 6];

/* ---------- Etapa 3 · Bloco C ---------- */
export const CENARIO_13 =
  "Uma pesquisa entrevistou 200 universitários religiosos e constatou que 60% passaram a questionar ensinamentos da infância no primeiro ano de curso.";
export const ALCANCES = [
  { v: "possibilidade", t: "Possibilidade" },
  { v: "frequencia", t: "Frequência" },
  { v: "garantia", t: "Garantia" },
];
export const FRASES_13 = [
  { k: "a", rotulo: "A", t: "A convivência universitária pode levar jovens religiosos a revisar crenças da infância.", gabarito: "possibilidade" },
  { k: "b", rotulo: "B", t: "Na amostra entrevistada, a maioria relatou questionamentos no primeiro ano.", gabarito: "frequencia" },
  { k: "c", rotulo: "C", t: "Todo jovem religioso que entrar na universidade vai abandonar a fé.", gabarito: "garantia" },
];

export const ARGUMENTO_14 =
  "A maioria das pessoas adota a religião dos pais na infância; portanto, a crença religiosa dessas pessoas não pode ser verdadeira.";

// Referência pedagógica (falácia genética): Clareza alta, Exatidão plausível na premissa;
// Relevância, Suficiência e Força Inferencial baixas. "Perto da referência" = diferença de até 1 ponto.
export const CCMET = [
  {
    k: "clareza",
    t: "Clareza",
    avalia: "Se dá para entender exatamente o que está sendo afirmado, sem ambiguidade.",
    ref: 5,
    leitura: "A frase é muito clara: dá para saber exatamente o que ela afirma. Clareza alta não garante que o raciocínio funcione — é justamente o que torna essa frase um bom treino.",
  },
  {
    k: "relevancia",
    t: "Relevância",
    avalia: "Se as razões apresentadas têm a ver com a conclusão.",
    ref: 2,
    leitura: "Como alguém chegou a uma crença (herdou dos pais) não diz nada sobre se ela é verdadeira ou falsa. A razão fala da origem; a conclusão fala da verdade. Por isso a relevância fica baixa.",
  },
  {
    k: "suficiencia",
    t: "Suficiência",
    avalia: "Se as razões, juntas, bastam para sustentar a conclusão.",
    ref: 1,
    leitura: "Mesmo que a premissa seja verdadeira, ela não basta para concluir \"não pode ser verdadeira\". Faltaria mostrar algo sobre o conteúdo da crença, não sobre a forma como foi adquirida.",
  },
  {
    k: "forca_inferencial",
    t: "Força Inferencial",
    avalia: "Se a conclusão realmente decorre das premissas.",
    ref: 1,
    leitura: "Aqui está o ponto central: é a falácia genética. A origem de uma ideia não prova sua falsidade (nem sua verdade). A frase pode ser muito clara e, ainda assim, ter força inferencial baixa.",
  },
  {
    k: "exatidao",
    t: "Exatidão",
    avalia: "Se as afirmações de fato usadas são corretas ou bem apoiadas.",
    ref: 4,
    leitura: "A premissa (\"a maioria adota a religião dos pais\") é plausível e tem apoio em pesquisas, como a do Pew Research Center de 2025, feita em 36 países. O problema do argumento não está no dado, está no salto que ele faz a partir dele.",
  },
];
export const ESCALA_CCMET = [1, 2, 3, 4, 5];

/* ---------- Etapa 4 · Bloco D ---------- */
// `d` é o subtítulo do botão. Textos do dono da página: não reescrever.
export const HABILIDADES = [
  {
    v: "argumentar",
    t: "Construir argumentos mais sólidos e claros",
    d: "Organizar minhas razões, testar a lógica e identificar falhas de raciocínio.",
    trilha: "Afiar a Argumentação",
    caminho: "afiar a sua argumentação",
    frase: "Neste ciclo, o foco é deixar cada razão no lugar certo: clara, relevante e forte o bastante para a conclusão.",
  },
  {
    v: "fontes",
    t: "Checar fontes e medir até onde um dado vai",
    d: "Ir à fonte original, separar fato de exagero e respeitar o limite da evidência.",
    trilha: "Curadoria de Fontes",
    caminho: "fazer a curadoria das suas fontes",
    frase: "Neste ciclo, cada dado que aparecer passa por uma pergunta simples: de onde veio e até onde ele vai.",
  },
  {
    v: "ouvir",
    t: "Ouvir quem discorda sem entrar na defensiva",
    d: "Entender o ponto mais forte do outro lado antes de reagir ou responder.",
    trilha: "Ouvir sem Armadura",
    caminho: "ouvir quem discorda sem armadura",
    frase: "Neste ciclo, cada conversa difícil é treino: primeiro entender o ponto mais forte, depois responder.",
  },
  {
    v: "mudar_sem_culpa",
    t: "Sustentar dúvidas e revisar convicções sem culpa",
    d: 'Ficar no "ainda não sei" sem pressa e mudar de ideia com honestidade quando fizer sentido.',
    trilha: "Revisar sem Culpa",
    caminho: "sustentar dúvidas e revisar ideias sem culpa",
    frase: 'Neste ciclo, ficar no "ainda não sei", restringir ou mudar uma convicção valem o mesmo: o que conta é a honestidade do caminho.',
  },
  {
    v: "piloto_automatico",
    t: "Sair do piloto automático e aplicar no dia a dia",
    d: "Frear respostas prontas do meu grupo e transformar o método em hábito real na rotina.",
    trilha: "Fora do Piloto Automático",
    caminho: "sair do piloto automático e aplicar o método no dia a dia",
    frase: "Neste ciclo, pensar bem sai da teoria: cada semana é treino de constância e pensamento próprio na rotina.",
  },
];
/** Habilidade-foco de um valor salvo; "duvida" (aposentada em 25/12/2026) virou "mudar_sem_culpa". null se não existe. */
export const habilidadeDe = (v) => achar(HABILIDADES, v === "duvida" ? "mudar_sem_culpa" : v);

/* ---------- Cofre · Protocolo de 5 Passos + Hipótese Concorrente ---------- */
export const PROTOCOLO = [
  { k: "p1", t: "Formular com precisão", d: "Escreva a convicção numa frase que outra pessoa entenderia do mesmo jeito." },
  { k: "p2", t: "Identificar razões", d: "Liste as razões que hoje sustentam essa convicção para você." },
  { k: "p3", t: "Delimitar alcance", d: "É uma possibilidade, uma frequência ou uma garantia? Até onde ela vai?" },
  { k: "p4", t: "Procurar objeção", d: "Encontre a melhor objeção que alguém sério faria a ela." },
  { k: "p5", t: "Dizer o que faria mudar", d: "Que evidência ou argumento faria você revisar essa convicção?" },
  { k: "p6", t: "Repetir com a hipótese concorrente", d: "Passe a hipótese rival pelos mesmos 5 passos, com a mesma régua." },
];

export const SELOS = [
  { k: "anamnese", t: "Anamnese Ciclo 1", d: "Seu ponto de partida está registrado." },
  { k: "friccao", t: "Primeira Fricção", d: "Acende quando você salvar a sua primeira reflexão no Caderno." },
  { k: "debate", t: "Primeiro Debate", d: "Acende quando você concluir o Exercício de transferência do seu primeiro debate." },
  { k: "espelho", t: "Espelho Vivo", d: "Acende quando você fechar o Espelho e o protocolo de um debate." },
  { k: "protocolo", t: "Protocolo Vivo", d: "Acende quando os 6 passos do Cofre estiverem feitos." },
  { k: "calibracao", t: "1ª Microcalibração", d: "Acende quando você fizer a sua primeira microcalibração." },
  { k: "investigacao", t: "Investigação Recíproca", d: "Acende quando você investigar a contribuição de um colega no Mural." },
  { k: "pauta", t: "Pauta da Turma", d: "Acende quando uma contribuição sua virar pauta do encontro." },
  { k: "reavaliacao", t: "Volta ao Espelho", d: "Acende quando você fizer a reavaliação do fim do ciclo de 90 dias." },
  { k: "rigor", t: "Rigor na Mesa", d: "Acende quando você concluir uma Expedição de Fricção." },
];

// Estágios do membro, iguais em todas as turmas. Quem calcula é o banco (função meu_estagio, em
// supabase/migrations/20270102120000_ordem_estagios.sql); aqui ficam só os nomes e os textos.
// Ordem oficial (vivek, 25/12/2026): Semente, Raiz, Broto, Tronco e Fruto.
export const ESTAGIOS = [
  { k: "semente", t: "Semente", passos: [["turma", "Entrar na turma"]] },
  { k: "raiz", t: "Raiz", passos: [["anamnese", "Concluir a Anamnese"]] },
  { k: "broto", t: "Broto", passos: [["caderno", "Salvar uma reflexão no Caderno"], ["debate", "Concluir um debate ou um Guia"]] },
  { k: "tronco", t: "Tronco", passos: [["cofre", "Fazer os 6 passos do Cofre"], ["micro", "Fazer a microcalibração de um debate ou concluir um Guia"], ["investigacao", "Investigar a contribuição de um colega no Mural do debate ou na Ágora (Guias)"]] },
  { k: "fruto", t: "Fruto", passos: [["reavaliacao", "Fazer a reavaliação no fim dos 90 dias"]] },
];
/** Posição na ordem oficial (1 a 5; 0 se o nome não existe). "copa" é o nome antigo do último estágio no banco. */
export const posEstagio = (k) => ESTAGIOS.findIndex((e) => e.k === (k === "copa" ? "fruto" : k)) + 1;
export const nomeEstagio = (k) => ESTAGIOS[posEstagio(k) - 1]?.t || "";

/* ---------- Utilitários ---------- */
export const rotulo = (lista, v) => lista.find((x) => x.v === v)?.t || "";
export const achar = (lista, v) => lista.find((x) => x.v === v) || null;

export function turmaCurta(nome) {
  const s = String(nome || "").trim();
  if (!s) return "";
  return s.split(/\s+[—–-]\s+/)[0].trim();
}

export function iniciais(nome) {
  return (
    String(nome || "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0])
      .join("")
      .toUpperCase() || "M"
  );
}

export function avatarDe(user) {
  const m = user?.user_metadata || {};
  const url = m.avatar_url || m.picture || "";
  return /^https:\/\//i.test(url) ? url : "";
}

export function calmo() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function guardarLocal(dados) {
  try {
    const atual = JSON.parse(localStorage.getItem(CHAVE_LOCAL) || "{}");
    localStorage.setItem(CHAVE_LOCAL, JSON.stringify({ ...atual, ...dados }));
    window.dispatchEvent(new CustomEvent("cc-perfil"));
  } catch (_) {}
}

// Turma aprovada do membro (nome curto, ex.: "Turma 1").
export async function buscarTurma(user, profile) {
  const client = getClient();
  try {
    const { data } = await client
      .from("turma_membros")
      .select("status, turmas(nome, slug)")
      .eq("user_id", user.id)
      .eq("status", "aprovada")
      .limit(1);
    const nome = data?.[0]?.turmas?.nome;
    if (nome) return turmaCurta(nome);
  } catch (_) {}
  if (profile?.turma) return turmaCurta(String(profile.turma).replace(/^turma-(\d+)$/i, "Turma $1"));
  return "";
}

/* ---------- Leituras do perfil ---------- */

// Nota de hábito em prática (1 a 6), já com os itens reversos invertidos.
export function habitoAjustado(item, valor) {
  const v = Number(valor);
  if (!(v >= 1 && v <= 6)) return null;
  return item.reverso ? 7 - v : v;
}

export function acertosAlcance(blocoC) {
  const r = blocoC?.alcance || {};
  return FRASES_13.filter((f) => r[f.k] === f.gabarito).length;
}

export function criteriosPerto(blocoC) {
  const m = blocoC?.ccmet || {};
  return CCMET.filter((c) => Number.isFinite(Number(m[c.k])) && Math.abs(Number(m[c.k]) - c.ref) <= 1).length;
}

// Espelho de calibração: cruza autoavaliação (Bloco B + confiança) com a prática (itens 13 e 14).
// Os números ficam só aqui dentro; a tela mostra frases, nunca uma nota.
export function espelho(blocoB, blocoC) {
  const habitos = BLOCO_B.map((it) => ({ it, v: habitoAjustado(it, blocoB?.[it.k]) })).filter((h) => h.v !== null);
  const mediaHabitos = habitos.length ? habitos.reduce((s, h) => s + h.v, 0) / habitos.length : 3.5;
  const conf = Math.max(50, Math.min(100, Number(blocoC?.confianca_pct) || 75));
  const confN = (conf - 50) / 50;
  const auto = 0.5 * confN + 0.5 * ((mediaHabitos - 1) / 5);

  const alc = acertosAlcance(blocoC);
  const perto = criteriosPerto(blocoC);
  const pratica = 0.5 * (alc / 3) + 0.5 * (perto / 5);

  const m = blocoC?.ccmet || {};
  const errouGarantia = blocoC?.alcance?.c !== "garantia";
  const forcaAlta = Number(m.forca_inferencial) >= 4 || Number(m.relevancia) >= 4 || Number(m.suficiencia) >= 4;
  const deslize = errouGarantia || forcaAlta;

  let tipo = "alinhada";
  if ((conf >= 80 && deslize) || auto - pratica > 0.25) tipo = "frente";
  else if (pratica - auto > 0.2 || (pratica >= 0.75 && conf <= 70)) tipo = "rigor";

  // Ponto forte: acerto completo no alcance, ou o hábito mais firme do Bloco B.
  const ordenados = [...habitos].sort((a, b) => b.v - a.v);
  let forte;
  if (alc === 3 && (!ordenados.length || ordenados[0].v < 5)) {
    forte = { t: "Ler o alcance de uma frase", d: "Você separou possibilidade, frequência e garantia nas três frases do desafio." };
  } else if (ordenados.length) {
    forte = { t: ordenados[0].it.habito, d: "É o hábito que você já traz mais firme. Ele é a base para o resto do ciclo." };
  } else {
    forte = { t: "Chegar com disposição", d: "Você topou olhar para o próprio raciocínio, o que já é o primeiro passo." };
  }
  if (perto >= 4 && alc === 3) {
    forte = { t: "Calibrar argumentos critério por critério", d: "Sua régua ficou perto da referência e você acertou o alcance das três frases." };
  }

  // Hábito-foco: o hábito menos firme (o ponto de treino dos próximos 90 dias).
  const foco = ordenados.length
    ? { t: ordenados[ordenados.length - 1].it.habito, d: "Este é o seu ponto de treino para os próximos 90 dias. Volte a ele a cada debate." }
    : { t: "Separar origem de verdade", d: "Treine perguntar: isso fala de onde a ideia veio ou de se ela se sustenta?" };

  return { tipo, conf, alc, perto, errouGarantia, forcaAlta, forte, foco, mediaHabitos };
}

export const LEITURAS_ESPELHO = {
  alinhada: {
    t: "Calibração alinhada",
    d: "A confiança que você marcou combina com o que aconteceu na prática. Isso é calibração: saber o quanto você sabe. O treino agora é manter essa honestidade quando o tema for pessoal.",
  },
  frente: {
    t: "Confiança à frente da prática",
    d: "Sua confiança ficou um passo à frente do que a prática mostrou. É um convite a desacelerar antes de concluir: perguntar \"até onde isso vai?\" e \"isso fala da origem ou da verdade?\" antes de bater o martelo.",
  },
  rigor: {
    t: "Rigor maior do que a confiança",
    d: "Você acertou mais do que imaginava. Marcar uma confiança mais baixa do que o resultado é sinal de boa cautela epistêmica. O treino é confiar um pouco mais no próprio método quando ele já está funcionando.",
  },
};

// Próximo passo pelo tempo semanal (item 4) e objetivo (item 5).
export function proximoPasso(tempo, objetivo) {
  const gancho = objetivoDe(objetivo)?.gancho || "Leia com a régua CC-MET em mãos.";
  if (tempo === "menos_30") {
    return {
      kicker: "Cabe em 15 minutos",
      t: "Comece pela síntese em texto do Debate 03",
      d: `Com menos de 30 minutos por semana, o melhor começo é a síntese escrita: dá para ler em uns 15 minutos. ${gancho}`,
      cta: "Abrir a síntese do Debate 03",
    };
  }
  if (tempo === "30_60") {
    return {
      kicker: "Para a sua meia hora a uma hora",
      t: "Síntese do Debate 03 + um trecho do vídeo",
      d: `Leia a síntese do Debate 03 e assista ao trecho que mais te provocar. ${gancho}`,
      cta: "Ir para o Debate 03",
    };
  }
  return {
    kicker: tempo === "mais_2h" ? "Para quem tem mais de 2h" : "Para a sua 1 a 2h",
    t: "Vídeo do Debate 03 + a análise interativa",
    d: `Você tem tempo para o mergulho completo: assista ao vídeo de síntese do debate e depois abra a análise, critério por critério. ${gancho}`,
    cta: "Assistir e abrir a análise",
  };
}

export function fraseTrilha(objetivo, habilidade) {
  const obj = objetivoDe(objetivo);
  const hab = habilidadeDe(habilidade);
  if (!hab) return "";
  const inicio = obj ? `Você chegou querendo ${obj.frase}, e o caminho até lá passa por ${hab.caminho}.` : "";
  return [inicio, hab.frase].filter(Boolean).join(" ");
}

// Dias de calendário entre duas datas, sempre no horário de Brasília. O banco usa a mesma conta
// (cc_ciclos_historico_guarda), então o dia 90 abre a reavaliação no perfil, na anamnese e no servidor.
export function diasCorridos(de, ate = new Date()) {
  const dia = (d) => Date.parse(new Date(d).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }));
  return Math.round((dia(ate) - dia(de)) / 86400000);
}
export function diaDoCiclo(concluidaEm) {
  const d = concluidaEm ? diasCorridos(concluidaEm) + 1 : 1;
  return Number.isNaN(d) ? 1 : Math.max(1, Math.min(CICLO_DIAS, d));
}

/* ===================== MICROCALIBRAÇÃO DO DEBATE (60–90s) =====================
   Um exercício por conteúdo, guardado por slug. Para um debate ou guia novo, basta
   acrescentar uma entrada aqui com o mesmo formato: o painel e o perfil leem deste mapa.
   CC-MET: os 5 critérios ficam sempre separados; nada aqui soma ou ranqueia. */
export const MICROCALIBRACOES = {
  "debate-03-a-mesma-regua": {
    titulo: "Debate 03 · A mesma régua",
    alcance: {
      frase: "Em algumas pesquisas, pessoas que frequentam cultos com regularidade relatam, em média, mais bem-estar do que as que não frequentam.",
      gabarito: "frequencia",
      porque: {
        possibilidade:
          "Possibilidade seria só “pode acontecer”. A frase vai além: relata algo que apareceu, em média, nos dados de pesquisas. Mas ainda não promete nada para cada pessoa.",
        frequencia:
          "A frase descreve uma regularidade observada num grupo: o que aparece em média nas pesquisas. Ela não diz que vai acontecer com todo mundo, nem explica por que acontece.",
        garantia:
          "Garantia seria “sempre” ou “com todo mundo”. A frase fala de média em algumas pesquisas: ela não garante o resultado para cada pessoa e nem diz qual é a causa.",
      },
    },
    argumento:
      "Um estudo encontrou que pessoas religiosas relatam mais bem-estar do que as não religiosas. Logo, a religião prova que a fé é verdadeira para todos.",
    ref: { clareza: 4, relevancia: 2, suficiencia: 1, forca_inferencial: 1, exatidao: 3 },
    leituras: {
      clareza:
        "Dá para entender o que a frase quer dizer, mas “a religião” e “verdadeira para todos” são amplos: qual religião, qual fé, verdadeira em que sentido? Clara o bastante para ser avaliada, não totalmente precisa.",
      relevancia:
        "Bem-estar fala de efeito prático: como as pessoas se sentem. A conclusão fala de verdade: se o que a fé afirma corresponde à realidade. Uma coisa encosta na outra, mas não é a mesma pergunta.",
      suficiencia:
        "Um estudo isolado, sobre relato de bem-estar, não basta nem para dizer que a religião causa bem-estar, quanto mais para provar a verdade de uma fé. Faltariam outras evidências, de outro tipo.",
      forca_inferencial:
        "É o ponto central. Do fato de uma crença fazer bem não decorre que ela seja verdadeira: algo pode confortar e estar errado, ou incomodar e estar certo. Além disso, o salto vai de uma média para “todos”.",
      exatidao:
        "A premissa tem algum apoio: há pesquisas que encontram associação entre religiosidade e bem-estar, como as reunidas na revisão de Koenig (2012). Mas “um estudo” e “prova” exageram o que esses dados mostram, e associação não é causa.",
    },
  },
};

export const microDe = (slug) => MICROCALIBRACOES[String(slug || "")] || null;

/* Referência de qualquer calibração com os 5 critérios: a microcalibração de um debate (exercício no app) ou a
   micro-auditoria de um guia (as notas de referência vêm do JSON do livro e ficam na própria linha). */
export function referenciaDe(cal) {
  if (!ehGuia(cal?.conteudo_slug)) return microDe(cal?.conteudo_slug);
  const a = cal.respostas_json?.auditoria;
  return CCMET.every((c) => cal[c.k] >= 1 && a?.referencia?.[c.k] >= 1) ? { titulo: a.titulo || "Guia", ref: a.referencia, guia: true } : null;
}
const calibradaEm = (cal) => (ehGuia(cal.conteudo_slug) && cal.respostas_json?.auditoria?.em) || cal.updated_at || cal.created_at;
/** A mais recente, seja de debate ou de guia. Guia sem auditoria (só a pergunta final) não entra: não tem os 5 critérios. */
export const calibracaoRecente = (linhas) => linhas.filter((c) => !ehGuia(c.conteudo_slug) || referenciaDe(c)).sort((a, b) => new Date(calibradaEm(b)) - new Date(calibradaEm(a)))[0] || null;

// Semana ISO 8601 no formato "2026-W51".
export function semanaIso(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dia = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dia);
  const ano = t.getUTCFullYear();
  const semana = Math.ceil(((t - Date.UTC(ano, 0, 1)) / 864e5 + 1) / 7);
  return `${ano}-W${String(semana).padStart(2, "0")}`;
}

// Mesma régua do perfil: "perto da referência" = diferença de até 1 ponto.
export function comparaCriterio(v, ref) {
  v = Number(v);
  if (!(v >= 1)) return "";
  const d = v - ref;
  if (Math.abs(d) <= 1) return "Sua leitura ficou perto da referência. Esse é um hábito em prática.";
  if (d > 1) return "Você deu mais força a este critério do que a referência. Ponto de treino: perguntar se a razão realmente sustenta a conclusão, e não só se ela soa bem ou faz bem.";
  return "Você foi mais exigente que a referência aqui. Vale conferir se o argumento não cumpre este critério melhor do que pareceu.";
}

// Direção da calibração de uma microcalibração: compara a confiança marcada com a prática
// (alcance + critérios perto da referência). Os números ficam só aqui; a tela mostra frases.
export function direcaoCalibracao(cal) {
  const m = referenciaDe(cal);
  if (!m || !cal) return null;
  const perto = CCMET.filter((c) => Number(cal[c.k]) >= 1 && Math.abs(Number(cal[c.k]) - m.ref[c.k]) <= 1).length;
  // A auditoria do guia não tem a pergunta do alcance, e a confiança dela vai de 0% a 100%.
  const pratica = m.guia ? perto / 5 : 0.5 * (cal.acerto_alcance ? 1 : 0) + 0.5 * (perto / 5);
  // Mesma escala da anamnese: 50% é chute, 100% é certeza.
  const conf = m.guia ? (Number(cal.confianca_pct) || 0) / 100 : (Math.max(50, Math.min(100, Number(cal.confianca_pct) || 50)) - 50) / 50;
  const tipo = conf - pratica > 0.25 ? "frente" : pratica - conf > 0.2 ? "rigor" : "alinhada";
  return { tipo, perto };
}

export const LEITURAS_MICRO = {
  alinhada: {
    t: "Calibração alinhada",
    d: "A confiança que você marcou combina com o que a sua análise mostrou. É isso que a microcalibração treina: saber o quanto você sabe.",
  },
  frente: {
    t: "Confiança à frente da prática",
    d: "Você marcou mais confiança do que a análise sustentou desta vez. O treino: antes de bater o martelo, perguntar “isso fala do efeito ou da verdade?” e “até onde isso vai?”.",
  },
  rigor: {
    t: "Cautela maior que a confiança",
    d: "Sua análise ficou melhor do que a confiança que você marcou. Boa cautela. O treino é confiar um pouco mais no próprio método quando ele já está funcionando.",
  },
};

/* ===================== MURAL DA TURMA · INVESTIGAÇÃO RECÍPROCA =====================
   Tags obrigatórias (1 por contribuição) e reações epistêmicas. Sem contagem e sem
   ordenação por reações: a ordem do Mural é sempre cronológica. */
export const MURAL_TAGS = [
  { v: "pergunta_pauta", t: "Pergunta para pauta", d: "Uma dúvida ou provocação para levar ao próximo encontro.", resposta: false },
  { v: "examinar_premissa", t: "Examinar premissa", d: "Apontar o que o argumento está pressupondo sem dizer.", resposta: true },
  { v: "testar_consequencia", t: "Testar consequência", d: "Ver o que decorre do argumento se ele for levado a sério.", resposta: true },
  { v: "pedir_fonte", t: "Pedir fonte", d: "Pedir a base ou a referência de uma afirmação.", resposta: true },
];
export const MURAL_REACOES = [
  { v: "friccao", t: "Fricção", d: "Isso me fez repensar algo." },
  { v: "expandiu", t: "Expandiu", d: "Abriu um ângulo que eu não tinha visto." },
  { v: "pediu_fonte", t: "Pediu fonte", d: "Também quero ver a base disso." },
  { v: "boa_objecao", t: "Boa objeção", d: "Uma objeção que vale levar a sério." },
];
export const MURAL_TEXTO_MIN = 10;
export const MURAL_TEXTO_MAX = 1200;

/* ===================== 12 LENTES FILOSÓFICAS · COMPANHEIRO DE MESA =====================
   Enquadramento pedagógico e temporário: "Lente do Ciclo X", nunca rótulo de personalidade.
   Cálculo SÓ com Bloco B (hábitos), Bloco C (prática e critérios CC-MET, separados),
   Bloco D (habilidade-foco) e calibracoes. NUNCA com o Bloco A (dados sensíveis).
   Frases de card travadas (aprovadas pelo dono da página em 20/12/2026). */
export const LENTES = [
  { slug: "socrates", nome: "Sócrates", subtitulo: "Arquiteto da Pergunta", contraponto_slug: "aristoteles",
    criterio_gatilho: "Força inferencial e critérios perto da referência; habilidade-foco em argumentar ou sair do piloto automático.",
    treina: "Fazer a segunda pergunta antes de aceitar uma conclusão.",
    frase_card: "Você tem certeza absoluta ou só ninguém te fez a segunda pergunta ainda?",
    pergunta_contraponto: "Se você tivesse que escrever sua tese principal em duas premissas e uma conclusão, qual palavra precisaria definir primeiro?",
    // Vídeo enviado pelo dono da página: "Ouvir a frase dele" e o fim da anamnese.
    video: "assets/socrates/frase-card.mp4",
    video_capa: "assets/socrates/frase-card-capa.webp", quadro_vivo: "assets/socrates/", quadro: { ar: 0.473, olho: 24.9, pescoco: 46.8 } },
  { slug: "popper", nome: "Karl Popper", subtitulo: "Caçador de Refutações", contraponto_slug: "montaigne",
    criterio_gatilho: "Hábito firme de dizer o que faria revisar uma convicção (item 9); suficiência bem calibrada.",
    treina: "Dizer de antemão o que faria você mudar de ideia.",
    frase_card: "Se nada no mundo te faria mudar de ideia, você não tem um argumento — tem um álibi.",
    pergunta_contraponto: "Onde você pode estar exigindo certeza demais num tema em que suspender o juízo por enquanto seria mais honesto?",
    // Vídeo enviado pelo dono da página: "Ouvir a frase dele" e o fim da anamnese.
    video: "assets/popper/frase-card.mp4",
    video_capa: "assets/popper/frase-card-capa.webp", quadro_vivo: "assets/popper/", quadro: { ar: 0.465, olho: 21.5, pescoco: 38.2 } },
  { slug: "tomas-de-aquino", nome: "Tomás de Aquino", subtitulo: "Advogado da Melhor Objeção", contraponto_slug: "nietzsche",
    criterio_gatilho: "Hábito firme de entender o ponto mais forte do argumento contrário (item 7).",
    treina: "Defender a tese do outro melhor do que ele antes de discordar.",
    frase_card: "Se eu não consigo defender a sua tese melhor do que você, ainda não ganhei o direito de discordar.",
    pergunta_contraponto: "Essa síntese que parece resolver o conflito realmente se sustenta ou só alivia a tensão rápido demais?",
    // Vídeo enviado pelo dono da página: "Ouvir a frase dele" e o fim da anamnese.
    video: "assets/tomas-de-aquino/frase-card.mp4",
    video_capa: "assets/tomas-de-aquino/frase-card-capa.webp", quadro_vivo: "assets/tomas-de-aquino/", quadro: { ar: 0.469, olho: 13.4, pescoco: 27.9 } },
  { slug: "aristoteles", nome: "Aristóteles", subtitulo: "Construtor de Premissas", contraponto_slug: "socrates",
    criterio_gatilho: "Habilidade-foco em argumentar; clareza perto da referência e régua bem calibrada nas calibrações.",
    treina: "Definir os termos e montar as premissas antes da briga.",
    frase_card: "Antes de a gente brigar, define a palavra — metade das discussões são só dois dicionários diferentes.",
    pergunta_contraponto: "Qual premissa escondida você está tratando como óbvia sem ter testado com a segunda pergunta?",
    // Vídeo enviado pelo dono da página: "Ouvir a frase dele" e o fim da anamnese.
    video: "assets/aristoteles/frase-card.mp4",
    video_capa: "assets/aristoteles/frase-card-capa.webp", quadro_vivo: "assets/aristoteles/", quadro: { ar: 0.471, olho: 19.2, pescoco: 35.0 } },
  { slug: "hume", nome: "David Hume", subtitulo: "Guardião do Alcance", contraponto_slug: "peirce",
    criterio_gatilho: "Acerto no alcance (possibilidade, frequência, garantia); hábito de lembrar dos casos que não conhece (item 11).",
    treina: "Medir até onde um dado realmente vai.",
    frase_card: "Conheceu três casos na sua bolha e já decretou lei universal pra 8 bilhões de pessoas.",
    pergunta_contraponto: "Depois de apontar o limite da amostra, que hipótese concreta você colocaria na mesa para a turma testar junto?",
    // Vídeo enviado pelo dono da página: "Ouvir a frase dele" e o fim da anamnese.
    video: "assets/hume/frase-card.mp4",
    video_capa: "assets/hume/frase-card-capa.webp", quadro_vivo: "assets/hume/", quadro: { ar: 0.683, olho: 19.1, pescoco: 34.6 } },
  { slug: "arendt", fem: true, nome: "Hannah Arendt", subtitulo: "Antídoto ao Automático", contraponto_slug: "hipatia",
    criterio_gatilho: "Hábito firme de usar a mesma régua para as ideias de que gosta e as de que discorda (item 8); habilidade-foco em sair do piloto automático.",
    treina: "Pensar por conta própria em vez de repetir a frase pronta do grupo.",
    frase_card: "Você pensou nisso sozinho ou só deu Ctrl+C na frase pronta do seu grupo?",
    pergunta_contraponto: "Para além de sair do bordão do grupo, qual fonte primária concreta sustenta o que você quer afirmar?",
    // Vídeo enviado pelo dono da página: "Ouvir a frase dele" e o fim da anamnese.
    video: "assets/arendt/frase-card.mp4",
    video_capa: "assets/arendt/frase-card-capa.webp", quadro_vivo: "assets/arendt/", quadro: { ar: 0.393, olho: 23.0, pescoco: 37.8 } },
  { slug: "montaigne", nome: "Michel de Montaigne", subtitulo: "Ensaísta da Cautela", contraponto_slug: "popper",
    criterio_gatilho: "Habilidade-foco em sustentar dúvidas e revisar convicções; cautela maior que a confiança na calibração.",
    treina: "Sustentar o “ainda não sei” sem ansiedade.",
    frase_card: "Opinião forte sobre tudo em 15 segundos? Prefiro o luxo raro de dizer 'ainda não sei'.",
    pergunta_contraponto: "Mesmo com cautela, qual critério objetivo te faria sair do 'ainda não sei' e descartar uma das hipóteses?",
    // Vídeo enviado pelo dono da página: "Ouvir a frase dele" e o fim da anamnese.
    video: "assets/montaigne/frase-card.mp4",
    video_capa: "assets/montaigne/frase-card-capa.webp", quadro_vivo: "assets/montaigne/", quadro: { ar: 0.645, olho: 18.9, pescoco: 34.2 } },
  { slug: "nietzsche", nome: "Friedrich Nietzsche", subtitulo: "Detector de Conforto", contraponto_slug: "tomas-de-aquino",
    criterio_gatilho: "Hábito firme de separar o conforto de uma crença da pergunta sobre se ela se sustenta (item 10); relevância bem calibrada.",
    treina: "Separar o que conforta do que se sustenta.",
    frase_card: "Você acredita nisso porque se sustenta ou porque dói menos do que a alternativa?",
    pergunta_contraponto: "Antes de suspeitar da motivação de quem pensa diferente, qual é a versão mais forte e honesta do argumento dele?",
    // Quadro vivo igual aos outros, sem reação ao toque (as gravações antigas seguem em assets/nietzsche/).
    nome_curto: "Nietzsche",
    video: "assets/nietzsche/frase-card.mp4",
    video_capa: "assets/nietzsche/frase-card-capa.webp", quadro_vivo: "assets/nietzsche/", quadro: { ar: 0.574, olho: 23.9, pescoco: 40.5 } },
  { slug: "spinoza", nome: "Baruch Spinoza", subtitulo: "Lente Sem Armadura", contraponto_slug: "beauvoir",
    criterio_gatilho: "Hábito firme de separar a crítica à ideia da crítica à pessoa (item 6); habilidade-foco em ouvir o outro lado.",
    treina: "Examinar uma crítica sem vestir armadura.",
    frase_card: "Criticaram a minha ideia, não o meu CPF — dá pra respirar e examinar sem vestir armadura.",
    pergunta_contraponto: "Mesmo mantendo a cabeça fria, o que essa ideia exige mudar na prática da vida real se ela estiver certa?",
    // Vídeo enviado pelo dono da página: "Ouvir a frase dele" e o fim da anamnese.
    video: "assets/spinoza/frase-card.mp4",
    video_capa: "assets/spinoza/frase-card-capa.webp", quadro_vivo: "assets/spinoza/", quadro: { ar: 0.45, olho: 18.9, pescoco: 35.6 } },
  { slug: "beauvoir", fem: true, nome: "Simone de Beauvoir", subtitulo: "Investigadora da Dúvida", contraponto_slug: "spinoza",
    criterio_gatilho: "Habilidade-foco em sustentar dúvidas e revisar convicções sem culpa.",
    treina: "Revisar uma ideia sem tratar isso como traição.",
    frase_card: "Mudar de ideia não é traição — às vezes é só a primeira vez que você pensou sem o roteiro pronto.",
    pergunta_contraponto: "Tirando o peso emocional da mudança, quais razões permanecem de pé quando você olha o argumento de fora?",
    // Vídeo enviado pelo dono da página: "Ouvir a frase dela" e o fim da anamnese.
    video: "assets/beauvoir/frase-card.mp4",
    video_capa: "assets/beauvoir/frase-card-capa.webp", quadro_vivo: "assets/beauvoir/", quadro: { ar: 0.478, olho: 23.0, pescoco: 39.4 } },
  { slug: "hipatia", fem: true, nome: "Hipátia de Alexandria", subtitulo: "Curadora de Fontes", contraponto_slug: "hume",
    criterio_gatilho: "Hábito firme de saber por que confia nas suas fontes (item 12); habilidade-foco em checar fontes; exatidão bem calibrada.",
    treina: "Ir à fonte original antes de repetir um dado.",
    frase_card: "'Vi num corte de podcast' não é fonte — manda o original que eu mesmo confiro.",
    pergunta_contraponto: "Mesmo com a fonte original na mão, o dado autoriza uma garantia geral ou apenas uma frequência restrita àquela amostra?",
    // Vídeo enviado pelo dono da página: "Ouvir a frase dela" e o fim da anamnese.
    video: "assets/hipatia/frase-card.mp4",
    video_capa: "assets/hipatia/frase-card-capa.webp", quadro_vivo: "assets/hipatia/", quadro: { ar: 0.736, olho: 15.7, pescoco: 27.8 } },
  { slug: "peirce", nome: "Charles S. Peirce", subtitulo: "Investigador Recíproco", contraponto_slug: "arendt",
    criterio_gatilho: "Calibração alinhada (confiança combinando com a prática); habilidade-foco em ouvir o outro lado.",
    treina: "Levar a ideia para a mesa e deixar a turma achar o furo.",
    frase_card: "Sozinho na minha bolha eu sou um gênio; só descubro onde furei quando coloco a ideia na mesa.",
    pergunta_contraponto: "O consenso que se formou na conversa veio de investigação real ou de um atalho confortável que ninguém questionou?",
    // Vídeo enviado pelo dono da página: "Ouvir a frase dele" e o fim da anamnese.
    video: "assets/peirce/frase-card.mp4",
    video_capa: "assets/peirce/frase-card-capa.webp", quadro_vivo: "assets/peirce/", quadro: { ar: 0.813, olho: 14.2, pescoco: 27.6 } },
];
export const lenteDe = (slug) => LENTES.find((l) => l.slug === slug) || null;
export function iniciaisLente(nome) {
  const partes = String(nome || "").split(/\s+/).filter((p) => !/^(de|da|do|of|s\.)$/i.test(p));
  const ult = partes[partes.length - 1] || "";
  return ((partes[0]?.[0] || "") + (partes.length > 1 ? ult[0] : "")).toUpperCase();
}

export const imagemLente = (slug) => `assets/filosofos/${slug}.webp`;
// A pergunta "na voz" de um pensador Y é a pergunta_contraponto da lente cujo contraponto é Y
// (os 12 pares formam uma troca completa). Assim qualquer par lente × contraponto (132) tem pergunta.
export const perguntaNaVozDe = (slug) => LENTES.find((l) => l.contraponto_slug === slug)?.pergunta_contraponto || "";
export const SLUG_CONTRAPONTO = (ciclo = 1) => `contraponto-ciclo-${ciclo}`;

/** Atrito do dia (Caderno): 3 gatilhos fechados. `k` começa a caixa_id e é conferido pelo banco; os textos são do dono da página. */
export const SLUG_ATRITO = "atrito-do-dia";
export const GATILHOS_ATRITO = [
  { k: "argumento", t: "Ouvi um argumento que me travou", p: "Qual foi o argumento e por que ele te fez parar para pensar?" },
  { k: "vies", t: "Flagrei um viés meu hoje", p: "Em que situação você percebeu o piloto automático ou uma defesa rápida demais?" },
  { k: "mudanca", t: "Mudei de ideia sobre algo", p: "O que você defendia antes e o que te fez revisar esse ponto?" },
];
export const gatilhoAtrito = (chave) => GATILHOS_ATRITO.find((g) => g.k === String(chave).split("-")[0]);
/** Entradas do Caderno que não são reflexão de um debate: não contam para o Broto nem para o selo Primeira Fricção. */
export const foraDosDebates = (slug) => slug === SLUG_ATRITO || /^(contraponto|expedicao)-/.test(slug);
/** Linha do Caderno que vale para o Broto e para o selo: nos guias, só a partir de 40 letras. Mesma regra do banco. */
export const reflexaoConta = (l) => Boolean(String(l.texto || "").trim()) && !foraDosDebates(l.conteudo_slug) && (!ehGuia(l.conteudo_slug) || registroConta(l.texto));

// Hábito do Bloco B -> lente que ele alimenta (e que puxa como contraponto quando está fraco).
const LENTE_DO_HABITO = { i6: "spinoza", i7: "tomas-de-aquino", i8: "arendt", i9: "popper", i10: "nietzsche", i11: "hume", i12: "hipatia" };
// Bloco D (habilidade-foco) -> pontos por lente. "mudar_sem_culpa" juntou duas opções antigas e por isso soma 8, não 4.
// Beauvoir vale 4 ali porque empataria com Montaigne, que vem antes na ordem de desempate.
const LENTE_DA_HABILIDADE = {
  argumentar: { aristoteles: 3, socrates: 1 },
  fontes: { hipatia: 3, hume: 1 },
  ouvir: { spinoza: 3, peirce: 1 },
  mudar_sem_culpa: { beauvoir: 4, montaigne: 3, popper: 1 },
  piloto_automatico: { arendt: 3, socrates: 1 },
};
// Critério CC-MET -> lente que treina aquele critério
const LENTE_DO_CRITERIO = { clareza: "aristoteles", relevancia: "nietzsche", suficiencia: "popper", forca_inferencial: "socrates", exatidao: "hipatia" };

/* ---------- Contraponto didático: ponto de treino e provocações por gatilho ----------
   Textos aprovados pelo dono da página em 24/12/2026. As 12 provocações clássicas (pergunta_contraponto,
   em LENTES) valem quando quem pergunta é o contraponto clássico. A definição de cada critério vem de CCMET. */
export const PONTO_ALCANCE = { k: "alcance", t: "Alcance", avalia: "Medir até onde um dado vai — possibilidade, frequência ou garantia." };
const PLACEHOLDER_CLASSICO = "Em 2 a 4 linhas: responda pensando em uma ideia ou debate real que você está examinando agora.";
const habitoTestado = (fim) => `Em 2 a 4 linhas: traga 1 situação real em que esse hábito foi testado ${fim}`;
const PROVOCACOES = {
  clareza: {
    p: "Pegue uma tese forte que você defende. Qual palavra-chave dela pode significar duas coisas diferentes para quem te ouve — e como você a definiria em uma frase?",
    campo: "Em 2 a 4 linhas: escreva a palavra e a definição precisa que você daria a ela.",
  },
  relevancia: {
    p: "Olhe para uma convicção sua (ou do seu Cofre). Qual argumento você costuma usar porque soa bonito ou dá alívio — mas que, no fundo, não prova se a ideia é verdadeira?",
    campo: "Em 2 a 4 linhas: diga qual razão é só conforto ou desvio, e o que sobra quando você corta isso.",
  },
  suficiencia: {
    p: "Pensando em uma certeza que você sustenta hoje: as provas que você tem realmente fecham a conclusão — ou que evidência concreta ainda falta (e qual te faria recuar)?",
    campo: "Em 2 a 4 linhas: aponte o que ainda falta provar e o que te faria rever essa posição.",
  },
  forca_inferencial: {
    p: "Escolha um argumento que você aceita como óbvio. Entre o fato de que você parte e a conclusão a que você chega, qual passo invisível você pulou sem testar?",
    campo: "Em 2 a 4 linhas: mostre o fato inicial, a conclusão e o salto que existe entre os dois.",
  },
  exatidao: {
    p: "Lembre de um dado, história ou frase de autoridade que você já repetiu em conversa. Você viu na fonte original ou só de segunda mão — e o que precisaria checar?",
    campo: "Em 2 a 4 linhas: cite a afirmação e diga qual fonte primária você checaria para confirmá-la.",
  },
  alcance: {
    p: "Pense em uma generalização que você costuma fazer ('todo mundo...', 'sempre...'). Se você olhasse só para os casos que realmente conhece, até onde essa frase se sustenta?",
    campo: "Em 2 a 4 linhas: reescreva a frase reduzindo o exagero ao que os casos realmente sustentam.",
  },
  i6: {
    p: "Lembre da última vez em que criticaram uma ideia sua e você sentiu como ataque. Tirando o tom e a pessoa, o que a crítica dizia sobre a ideia?",
    campo: habitoTestado("e reescreva a crítica sem o tom de ataque."),
  },
  i7: {
    p: "Pense em alguém de quem você discorda. Como você explicaria a posição dessa pessoa a ponto de ela dizer: 'é isso mesmo que eu penso'?",
    campo: habitoTestado("e escreva o ponto mais forte do argumento do outro."),
  },
  i8: {
    p: "Lembre de uma notícia ou argumento que você aceitou rápido porque combinava com o seu lado. Que prova você teria exigido se viesse do lado oposto?",
    campo: habitoTestado("e diga que prova você cobraria dos dois lados."),
  },
  i9: {
    p: "Escolha uma convicção importante para você. Que fato ou argumento, se aparecesse amanhã, te faria revisar essa posição?",
    campo: habitoTestado("e diga o que te faria revisar a posição."),
  },
  i10: {
    p: "Pense em uma ideia que te traz paz. Se ela não trouxesse conforto nenhum, que razões ainda sobrariam para você aceitá-la?",
    campo: habitoTestado("e separe o que conforta do que sustenta a ideia."),
  },
  i11: {
    p: "Lembre de algo que você já disse sobre um grupo inteiro. Quantas pessoas desse grupo você conhece de verdade, e quem ficou de fora da sua frase?",
    campo: habitoTestado("e diga que casos ficaram de fora."),
  },
  i12: {
    p: "Pense na fonte em que você mais confia. Por que ela merece essa confiança, e em que assunto você não confiaria nela?",
    campo: habitoTestado("e diga até onde a sua fonte vai."),
  },
};

/** Ponto de treino em uso no Contraponto e na Trilha Adaptativa. Nunca usa dados de fé ou trajetória. */
function pontoTreinoDe(tipo, chave, origem) {
  if (tipo === "habito") return { tipo, chave, rotulo: BLOCO_B.find((b) => b.k === chave).habito, definicao: "", origem };
  if (tipo === "classico") return { tipo, chave: "classico", rotulo: "", definicao: "", origem: "classico" };
  const c = tipo === "alcance" ? PONTO_ALCANCE : CCMET.find((x) => x.k === chave);
  return { tipo, chave: c.k, rotulo: c.t, definicao: c.avalia, origem };
}

/* ---------- Trilha Adaptativa: o que cada Expedição ou conteúdo treina ---------- */
const CRITERIOS_TREINO = [...CCMET, PONTO_ALCANCE];
export const rotuloCriterio = (k) => CRITERIOS_TREINO.find((c) => c.k === k)?.t || "";
/** `criterios_alvo` de um conteúdo da Biblioteca. Sem a tag, um debate com microcalibração treina os cinco critérios e o alcance. */
export function criteriosDoConteudo(c) {
  const tags = Array.isArray(c?.criterios_alvo) ? c.criterios_alvo.filter(rotuloCriterio) : [];
  return tags.length || !microDe(c?.slug) ? tags : CRITERIOS_TREINO.map((x) => x.k);
}
/** O item ({ criterios_alvo, habitos_alvo }) treina o ponto de treino atual? */
export function treinaPonto(item, ponto) {
  if (!ponto || ponto.tipo === "classico") return false;
  return Boolean((ponto.tipo === "habito" ? item.habitos_alvo : item.criterios_alvo)?.includes(ponto.chave));
}

/**
 * Lente do Ciclo + Contraponto de Treino. Afinidade qualitativa: os pesos ficam só aqui dentro;
 * a tela mostra apenas frases ("por que apareceu" / "por que este contraponto te desafia").
 * @param {object} perfil   perfis_membros (usa só habilidade_foco = Bloco D)
 * @param {object} ciclo    anamnese_ciclos (bloco_b, bloco_c)
 * @param {object[]} calibracoes  linhas de calibracoes (a mais recente primeiro)
 */
export function calcularLenteDoCiclo(perfil, ciclo, calibracoes = []) {
  const pontos = Object.fromEntries(LENTES.map((l) => [l.slug, 0]));
  const motivos = Object.fromEntries(LENTES.map((l) => [l.slug, []]));
  const somar = (slug, p, motivo) => {
    pontos[slug] += p;
    if (motivo && !motivos[slug].includes(motivo)) motivos[slug].push(motivo);
  };

  // Bloco B: hábitos que você já traz firmes.
  const habitos = BLOCO_B.map((it) => ({ it, v: habitoAjustado(it, ciclo?.bloco_b?.[it.k]) })).filter((h) => h.v !== null);
  for (const { it, v } of habitos) {
    if (v >= 5) somar(LENTE_DO_HABITO[it.k], v - 3, `Você marcou como hábito firme: “${it.habito}”.`);
    else if (v === 4) somar(LENTE_DO_HABITO[it.k], 1, `Hábito em construção que já aparece: “${it.habito}”.`);
  }

  // Bloco D: habilidade-foco do ciclo.
  const hab = habilidadeDe(perfil?.habilidade_foco);
  if (hab) {
    for (const [slug, p] of Object.entries(LENTE_DA_HABILIDADE[hab.v])) somar(slug, p, `A habilidade que você escolheu treinar neste ciclo: ${hab.t}.`);
  }

  // Bloco C: prática (alcance e critérios CC-MET, cada um separado).
  const blocoC = ciclo?.bloco_c || {};
  if (acertosAlcance(blocoC) === 3) somar("hume", 2, "No desafio, você leu o alcance das três frases como a referência.");
  const m = blocoC.ccmet || {};
  for (const c of CCMET) {
    const v = Number(m[c.k]);
    if (v >= 1 && Math.abs(v - c.ref) <= 1) somar(LENTE_DO_CRITERIO[c.k], 1, `Seu critério “${c.t}” ficou perto da referência no desafio.`);
  }
  if (criteriosPerto(blocoC) >= 4) somar("socrates", 2, "No desafio, quatro ou cinco critérios ficaram perto da referência: você já faz a segunda pergunta.");
  const esp = espelho(ciclo?.bloco_b, blocoC);
  if (esp.tipo === "rigor") somar("montaigne", 2, "Sua cautela ficou maior que a confiança que você marcou.");
  if (esp.tipo === "alinhada") somar("peirce", 3, "Sua confiança combinou com o que a prática mostrou.");

  // Calibrações semanais (a mais recente).
  const cal = (calibracoes || [])[0] || null;
  const dir = direcaoCalibracao(cal);
  if (dir) {
    if (cal.acerto_alcance) somar("hume", 1, "Na microcalibração mais recente, você leu o alcance como a referência.");
    if (dir.perto >= 4) somar("aristoteles", 1, "Na calibração mais recente, sua régua ficou perto da referência na maioria dos critérios.");
    if (dir.tipo === "rigor") somar("montaigne", 1, "Na microcalibração mais recente, sua cautela ficou maior que a confiança.");
    if (dir.tipo === "alinhada") somar("peirce", 1, "Na microcalibração mais recente, sua confiança combinou com a sua análise.");
  }

  // Lente: maior afinidade; empate decidido pela ordem fixa da matriz (sem sorteio).
  let lente = LENTES[0];
  for (const l of LENTES) if (pontos[l.slug] > pontos[lente.slug]) lente = l;
  const porque = motivos[lente.slug].slice(0, 3);
  if (!porque.length) porque.push("Você está no começo do ciclo: esta é a lente de partida, para abrir a conversa com perguntas.");

  return { lente, porque, contraponto: contrapontoDe(lente, ciclo, cal) };
}

// Contraponto de Treino: parte do contraponto clássico da lente e muda para outro pensador
// quando há um ponto específico mais fraco na prática ou no Bloco B.
export function contrapontoDe(lente, ciclo, cal) {
  let alvo = null;
  let motivo = "";
  let ponto = pontoTreinoDe("classico");
  const apontar = (slug, texto, ...p) => {
    alvo = slug;
    motivo = texto;
    ponto = pontoTreinoDe(...p);
  };
  const blocoC = ciclo?.bloco_c || {};

  // 1) Prática: a microcalibração mais recente pesa mais (é mais nova). A de um ciclo anterior não vale mais:
  //    a Anamnese do ciclo em curso é mais recente do que ela.
  const antiga = ciclo?.ciclo_num > 1 && cal && new Date(calibradaEm(cal)) < new Date(ciclo.created_at);
  const micro = cal && !antiga ? referenciaDe(cal) : null;
  if (micro) {
    if (cal.acerto_alcance === false) {
      apontar("hume", "Na microcalibração mais recente, o alcance da frase escapou: o treino agora é medir até onde um dado vai.", "alcance", "alcance", "microcalibracao");
    } else {
      const longe = CCMET.map((c) => ({ c, d: Math.abs(Number(cal[c.k]) - micro.ref[c.k]) })).filter((x) => x.d >= 2).sort((a, b) => b.d - a.d)[0];
      if (longe) {
        apontar(LENTE_DO_CRITERIO[longe.c.k], `${micro.guia ? "Na auditoria mais recente de um guia" : "Na microcalibração mais recente"}, o critério “${longe.c.t}” ficou longe da referência.`, "criterio", longe.c.k, "microcalibracao");
      }
    }
  }
  // 2) Anamnese: alcance da frase de garantia ou critério longe da referência.
  //    Quem já foi bem na microcalibração não volta a um ponto antigo da Anamnese.
  if (!alvo && !micro) {
    if (blocoC.alcance && blocoC.alcance.c !== "garantia") {
      apontar("hume", "No desafio da anamnese, a frase de garantia (“todo jovem…”) passou como outra coisa: o treino é medir o alcance.", "alcance", "alcance", "anamnese");
    } else {
      const m = blocoC.ccmet || {};
      const longe = CCMET.map((c) => ({ c, d: Math.abs(Number(m[c.k]) - c.ref) })).filter((x) => x.d >= 2).sort((a, b) => b.d - a.d)[0];
      if (longe) {
        apontar(LENTE_DO_CRITERIO[longe.c.k], `No desafio da anamnese, o critério “${longe.c.t}” ficou longe da referência.`, "criterio", longe.c.k, "anamnese");
      }
    }
  }
  // 3) Bloco B: o hábito menos firme (só se for de fato fraco).
  if (!alvo) {
    const fracos = BLOCO_B.map((it) => ({ it, v: habitoAjustado(it, ciclo?.bloco_b?.[it.k]) })).filter((h) => h.v !== null && h.v <= 3).sort((a, b) => a.v - b.v);
    if (fracos.length) {
      apontar(LENTE_DO_HABITO[fracos[0].it.k], `O hábito que você marcou como menos firme: “${fracos[0].it.habito}”.`, "habito", fracos[0].it.k, "bloco_b");
    }
  }

  const padrao = lenteDe(lente.contraponto_slug);
  const pensador = alvo && alvo !== lente.slug ? lenteDe(alvo) : padrao;
  const dinamico = pensador.slug !== padrao.slug;
  // Sem ponto de treino, ou quando ele é o da própria lente, quem pergunta é o par clássico, com a provocação clássica.
  const especifica = alvo && alvo !== lente.slug ? PROVOCACOES[ponto.chave] : null;
  return {
    pensador,
    pergunta: especifica?.p || perguntaNaVozDe(pensador.slug),
    placeholder: especifica?.campo || PLACEHOLDER_CLASSICO,
    classica: !especifica,
    pontoTreino: ponto,
    // Uma resposta por ponto de treino no Caderno (a da provocação clássica continua só com o slug do pensador).
    caixa: especifica ? `${pensador.slug}-${ponto.chave}` : pensador.slug,
    dinamico,
    porque: dinamico
      ? `${motivo} ${pensador.nome} puxa exatamente para esse ponto.`
      : `É o contraponto clássico da sua lente: onde ${lente.nome} é forte, ${pensador.nome} pergunta o que ficou de fora.${motivo ? ` ${motivo}` : ""}`,
  };
}
