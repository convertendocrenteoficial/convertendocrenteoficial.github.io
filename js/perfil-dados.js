// Dados e regras da Anamnese Interativa e da página "Meu Perfil" (Ciclo 1 · CC-MET 1.2-RC2.1).
// Fonte única para as duas páginas. Especificação: docs/spec-anamnese-perfil.md
// Regras de método: nada de nota única, soma ou ranking; os 5 critérios sempre separados;
// linguagem de treino ("hábito em prática", "ponto de treino"), nunca diagnóstico.

import { getClient } from "./auth.js";

export const CICLO_DIAS = 90;
export const SLUG_COFRE = "cofre-ciclo-1";
export const CHAVE_LOCAL = "cc-membros-perfil"; // apagada no "Sair" (limparDadosLocais)
export const CHAVE_ADIADA = "cc-membros-anamnese-adiada";

/* ---------- Etapa 1 · Bloco A ---------- */
export const TEMPOS = [
  { v: "menos_30", t: "< 30 min" },
  { v: "30_60", t: "30 a 60 min" },
  { v: "1_2h", t: "1 a 2h" },
  { v: "mais_2h", t: "Mais de 2h" },
];

export const OBJETIVOS = [
  { v: "argumentar", t: "Aprender a argumentar", frase: "aprender a argumentar" },
  { v: "entender_fe", t: "Entender minha fé/visão", frase: "entender melhor a sua fé ou a sua visão" },
  { v: "conversar_diferente", t: "Conversar com quem pensa diferente", frase: "conversar com quem pensa diferente" },
  { v: "sair_duvidas", t: "Sair de dúvidas", frase: "sair de dúvidas" },
  { v: "repertorio", t: "Montar repertório", frase: "montar repertório" },
];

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
  { k: "i7", n: 7, t: "Quando ouço um argumento contra a minha posição, procuro reconstruir a melhor versão dele antes de responder.", habito: "Reconstruir a melhor versão do argumento contrário antes de responder" },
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
    leitura: "A premissa (\"a maioria adota a religião dos pais\") é plausível e tem apoio em pesquisas. O problema do argumento não está no dado, está no salto que ele faz a partir dele.",
  },
];
export const ESCALA_CCMET = [1, 2, 3, 4, 5];

/* ---------- Etapa 4 · Bloco D ---------- */
export const HABILIDADES = [
  {
    v: "ouvir",
    t: "Ouvir o outro lado",
    trilha: "Ouvir sem Armadura",
    caminho: "ouvir o outro lado sem armadura",
    frase: "Neste ciclo, cada conversa difícil é treino: primeiro entender, depois responder.",
  },
  {
    v: "argumentar",
    t: "Argumentar melhor",
    trilha: "Afiar a Argumentação",
    caminho: "afiar a sua argumentação",
    frase: "Neste ciclo, o foco é deixar cada razão no lugar certo: clara, relevante e forte o bastante para a conclusão.",
  },
  {
    v: "fontes",
    t: "Checar fontes",
    trilha: "Curadoria de Fontes",
    caminho: "fazer a curadoria das suas fontes",
    frase: "Neste ciclo, cada dado que aparecer passa por uma pergunta simples: de onde veio e até onde ele vai.",
  },
  {
    v: "duvida",
    t: "Lidar com dúvida",
    trilha: "Habitar a Dúvida",
    caminho: "aprender a habitar a dúvida com calma",
    frase: "Neste ciclo, dúvida não é ameaça: é o lugar onde o pensamento trabalha.",
  },
  {
    v: "mudar_sem_culpa",
    t: "Mudar de ideia sem culpa",
    trilha: "Revisar sem Culpa",
    caminho: "revisar ideias sem culpa",
    frase: "Neste ciclo, manter, restringir ou mudar uma convicção valem o mesmo: o que conta é a honestidade do caminho.",
  },
];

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
  { k: "debate", t: "Primeiro Debate", d: "Acende quando você concluir o seu primeiro debate." },
  { k: "protocolo", t: "Protocolo Completo", d: "Acende quando os 6 passos do Cofre estiverem feitos." },
  { k: "reavaliacao", t: "Reavaliação 90d", d: "Acende quando você fizer a reavaliação do fim do ciclo." },
  { k: "calibracao", t: "1ª Calibração Semanal", d: "Acende quando você registrar a sua primeira microcalibração." },
];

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
  const obj = achar(OBJETIVOS, objetivo);
  const ganchos = {
    argumentar: "Observe como cada lado monta as razões, e onde elas ficam fortes ou fracas.",
    entender_fe: "Leia pensando na sua própria visão: onde ela aparece ali, e com que régua.",
    conversar_diferente: "Repare como os dois lados podem ser ouvidos com a mesma régua.",
    sair_duvidas: "Anote uma dúvida sua que o debate toca. Ela vai para o seu Cofre depois.",
    repertorio: "Guarde os estudos citados: eles entram no seu repertório do ciclo.",
  };
  const gancho = ganchos[obj?.v] || "Leia com a régua CC-MET em mãos.";
  if (tempo === "menos_30") {
    return {
      kicker: "Cabe em 10 minutos",
      t: "Comece pela síntese em texto do Debate 03",
      d: `Com menos de 30 minutos por semana, o melhor começo é a síntese escrita: dá para ler em uns 10 minutos. ${gancho}`,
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
    t: "Vídeo completo do Debate 03 + a análise interativa",
    d: `Você tem tempo para o mergulho completo: assista ao debate inteiro e depois abra a análise em HTML, critério por critério. ${gancho}`,
    cta: "Assistir e abrir a análise",
  };
}

export function fraseTrilha(objetivo, habilidade) {
  const obj = achar(OBJETIVOS, objetivo);
  const hab = achar(HABILIDADES, habilidade);
  if (!hab) return "";
  const inicio = obj ? `Você chegou querendo ${obj.frase}, e o caminho até lá passa por ${hab.caminho}.` : "";
  return [inicio, hab.frase].filter(Boolean).join(" ");
}

export function diaDoCiclo(concluidaEm) {
  const ini = concluidaEm ? new Date(concluidaEm) : new Date();
  if (Number.isNaN(ini.getTime())) return 1;
  const um = 24 * 60 * 60 * 1000;
  const hoje = new Date();
  const d = Math.floor((Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()) - Date.UTC(ini.getFullYear(), ini.getMonth(), ini.getDate())) / um) + 1;
  return Math.max(1, Math.min(CICLO_DIAS, d));
}

/* ---------- Microcalibração semanal (60–90s) · PR 2 ----------
   Um bloco por conteúdo (chave = conteudo_slug). Para o Debate 04 ou um Guia, basta
   acrescentar outro bloco com a mesma forma. Nada de nota total: cada critério fica separado.
   "ref" é a leitura pedagógica do argumento; "perto" = diferença de até 1 ponto. */
export const MICROCALIBRACAO = {
  "debate-03": {
    titulo: "Microcalibração · Debate 03",
    alcance: {
      texto: "Uma pessoa religiosa pode manter convicções e, ao mesmo tempo, examiná-las criticamente.",
      gabarito: "possibilidade",
      porque: "A frase fala de capacidade (\"pode\"). Não diz que isso acontece sempre (frequência) nem que é garantido (garantia).",
    },
    argumento:
      "Um estudo isolado encontrou mais bem-estar entre frequentadores de comunidades religiosas. Logo, a religião prova que a fé é verdadeira para todos.",
    criterios: {
      clareza: { ref: 5, porque: "A frase é direta: dá para ver o que está sendo afirmado. Clareza alta não garante que o raciocínio funcione." },
      relevancia: { ref: 1, porque: "Bem-estar é um efeito prático. Ele não diz se a crença é verdadeira. A razão fala de conforto; a conclusão fala de verdade." },
      suficiencia: { ref: 1, porque: "Mesmo que o estudo esteja certo, ele não basta para concluir que a fé é verdadeira para todos. Faltaria mostrar algo sobre o conteúdo da crença." },
      forca_inferencial: { ref: 1, porque: "O salto é do efeito para a verdade. Uma crença pode trazer conforto e, ainda assim, não ser verdadeira." },
      exatidao: { ref: 3, porque: "O dado pode estar correto, mas é um estudo isolado. Sem replicação e sem comparação mais ampla, ele sustenta pouco." },
    },
    cobertura: "Um estudo isolado não estabelece uma conclusão geral. Vale checar se o resultado se repete em outros contextos.",
  },
};

export const CRITERIOS_MICRO = ["clareza", "relevancia", "suficiencia", "forca_inferencial", "exatidao"];

// Feedback explicativo: nunca "certo/errado" seco; mostra o porquê de cada critério e separa
// efeito prático de sustentação inferencial. Não soma nada.
export function feedbackMicro(slug, respostas) {
  const cfg = MICROCALIBRACAO[slug];
  if (!cfg) return null;
  const alcanceOk = respostas?.alcance === cfg.alcance.gabarito;
  const alcance = {
    acertou: alcanceOk,
    escolha: respostas?.alcance || null,
    texto: alcanceOk
      ? `Você leu o alcance certo. ${cfg.alcance.porque}`
      : `A leitura mais precisa é ${cfg.alcance.gabarito}. ${cfg.alcance.porque}`,
  };
  const criterios = CRITERIOS_MICRO.map((k) => {
    const sua = Number(respostas?.criterios?.[k]);
    const ref = cfg.criterios[k].ref;
    const perto = Number.isFinite(sua) && Math.abs(sua - ref) <= 1;
    return {
      k,
      t: CCMET.find((c) => c.k === k)?.t || k,
      sua: Number.isFinite(sua) ? sua : null,
      ref,
      perto,
      texto: `${cfg.criterios[k].porque}${perto ? " Sua leitura ficou perto dessa referência." : " Compare com a sua nota e veja o que mudaria no seu raciocínio."}`,
    };
  });
  return { alcance, criterios, cobertura: cfg.cobertura };
}

// Direção da microcalibração (espelho): confiança × prática, sem nota total.
export function direcaoCalibracao(linha) {
  const cfg = linha ? MICROCALIBRACAO[linha.conteudo_slug] : null;
  if (!cfg) return null;
  const conf = Math.max(0, Math.min(100, Number(linha.confianca_pct) || 0)) / 100;
  const perto = CRITERIOS_MICRO.filter((k) => Math.abs(Number(linha[k]) - cfg.criterios[k].ref) <= 1).length;
  const pratica = 0.5 * (linha.acerto_alcance ? 1 : 0) + 0.5 * (perto / CRITERIOS_MICRO.length);
  if (conf - pratica > 0.25) return { tipo: "frente", t: "Confiança à frente da prática", d: "Nesta calibração você se sentiu mais seguro do que a sua leitura sustentou. Vale desacelerar antes de concluir." };
  if (pratica - conf > 0.25) return { tipo: "cautela", t: "Cautela maior que a confiança", d: "Sua leitura saiu mais firme do que você se deu crédito. Vale confiar mais no que já sustentou." };
  return { tipo: "alinhada", t: "Confiança e prática alinhadas", d: "Nesta calibração, o quanto você confiou acompanhou o que a sua leitura sustentou." };
}
