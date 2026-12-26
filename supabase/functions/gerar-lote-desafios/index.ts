// Fábrica de Conteúdo: gera RASCUNHOS genéricos para o acervo de Desafios. Só admin.
//
// O que vai para o Gemini: a categoria, um catálogo de mecanismos e os temas que JÁ existem no acervo.
// Nenhum dado de membro é lido aqui (nem perfil, nem respostas, nem Cofre, nem nome).
// Tudo é feito com o login do próprio admin (RLS), sem chave de serviço.
//
// Segredo: GEMINI_API_KEY. Opcional: GEMINI_FACTORY_MODEL. verify_jwt: ligado.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responder = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" } });

const MODELO = Deno.env.get("GEMINI_FACTORY_MODEL") || "gemini-3.8-flash";

class Falha extends Error {
  constructor(public motivo: string, public status = 502) {
    super(motivo);
  }
}

const CATEGORIAS: Record<string, { nome: string; tipos: string[]; guia: string; factual?: boolean }> = {
  mesma_regua: { nome: "Mesma Régua", tipos: ["duplo_padrao", "pegadinha"], guia: "viés de confirmação e duplo padrão. Mecanismos: assimilação enviesada, raciocínio motivado, ônus da prova seletivo, erro de atribuição do nós contra eles, exceção especial para o próprio lado." },
  caca_falacia: { nome: "Caça à Falácia", tipos: ["pegadinha"], guia: "um argumento curto que falha em um dos 5 critérios (clareza, relevância, suficiência, força inferencial, exatidão). Mecanismos: equivocação, espantalho, falso dilema, apelo à autoridade, à popularidade, à tradição e à ignorância, post hoc, generalização apressada, petição de princípio, composição, afirmação do consequente." },
  armadilhas_intuicao: { nome: "Armadilhas da Intuição", tipos: ["pegadinha", "estimativa"], guia: "vieses, heurísticas e raciocínio: reflexão cognitiva (CRT), tarefa de Wason, taxa de base, conjunção, falácia do apostador, ancoragem, regressão à média, sobrevivência, juros compostos. As contas precisam estar certas e a explicação mostra a conta." },
  calibracao_certeza: { nome: "Calibração de Certeza", tipos: ["estimativa", "pegadinha"], factual: true, guia: "excesso de confiança e diferença entre possibilidade, frequência e garantia. Use um dado real, estável e verificável (IBGE, Our World in Data, órgãos oficiais), com ano." },
  dilemas_experimentos: { nome: "Dilemas & Experimentos", tipos: ["dilema"], guia: "conflito ético ou Teoria dos Jogos, sem gabarito: ultimato, ditador, dilema do prisioneiro, bens públicos, lealdade contra justiça, verdade contra cuidado, véu da ignorância." },
  fonte_checagem: { nome: "De Onde Você Tirou Isso?", tipos: ["pegadinha"], factual: true, guia: "leitura lateral, origem de citação famosa mal atribuída ou checagem de um boato atemporal já desmentido (Quote Investigator, agências de checagem). Nada sobre eleições em curso nem sobre pessoa privada." },
};

const REGRAS = `Escreva em português do Brasil, direto, seco e editorial, tratando quem lê por "você". Sem metáforas, sem clichê. Sem emojis em nenhum campo, com uma exceção: o "card_texto".
Público adulto; situações do dia a dia. Crentes e não crentes passam pela mesma régua: não presuma que um lado está certo.
Nunca cite pessoa viva acusando-a de algo, nunca invente estudo, número, autor ou citação.
"card_texto": de 110 a 190 caracteres, para um fundo preto no Instagram. Provoca sem entregar a resposta.
Emoji do "card_texto": sempre exatamente 1, colado ao ponto de maior impacto: o primeiro ou o último caractere do texto, nunca no meio.
 - Precisão: ele fala do objeto, da cena ou da provocação daquele desafio específico e faz parte da mensagem. Se o mesmo emoji servisse para qualquer outro desafio, troque.
 - Zero clichê: nada de ✨, 🔥, 🚀, 💡 e parecidos, a não ser que a frase trate literalmente daquilo. Não repita emoji entre os itens do lote.
 - O emoji não pode entregar a resposta nem zombar de crença, pessoa ou grupo.
Formato de cada item (JSON):
{"tipo":"pegadinha|dilema|estimativa|duplo_padrao","conceito_chave":"mecanismo em poucas palavras","titulo_curto":"até 40 caracteres","enunciado":"...",
 "etapas": pegadinha/dilema: [{"opcoes":[{"id":"a","texto":"..."},{"id":"b","texto":"..."}]}]  (pegadinha: 2 a 4 opções; dilema: 2 ou 3)
           duplo_padrao: [{"rotulo":"Cena 1","texto":"...","opcoes":[...]},{"rotulo":"Cena 2","texto":"...","opcoes":[...]}]  (mesma estrutura, só o alvo muda; MESMAS opções e ids nas duas)
           estimativa: [],
 "config_estimativa": só em estimativa: {"min":0,"max":100,"passo":1,"unidade":"%","valor_real":0,"tolerancia":0}, senão null,
 "revelacao":{"conceito":"...","autor_ref":"...","explicacao":"2 ou 3 frases","correta":"id (só pegadinha)","por_escolha":{"a":"princípio priorizado e custo"} (só dilema, uma por opção)},
 "card_texto":"..."}`;

async function gemini(corpo: unknown) {
  const chave = Deno.env.get("GEMINI_API_KEY");
  if (!chave) throw new Falha("sem_chave", 503);
  let r: Response;
  try {
    r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODELO}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": chave, "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(60000),
    });
  } catch (_) {
    throw new Falha("demorou", 504);
  }
  if (r.ok) return await r.json();
  const erro = await r.text();
  console.error("gemini", MODELO, r.status, erro.slice(0, 300));
  if (r.status === 429) throw new Falha("limite", 429);
  if (r.status === 404) throw new Falha("modelo");
  if (r.status === 401 || /api.?key/i.test(erro)) throw new Falha("chave");
  throw new Falha("gemini");
}

const textoDe = (d: any): string => (d?.candidates?.[0]?.content?.parts || []).filter((p: any) => !p.thought).map((p: any) => p.text || "").join("");

/** Tira a lista de itens de uma resposta que pode vir com texto ou cercas em volta. */
export function extrairItens(t: string): any[] {
  for (let i = 0; i < t.length; i++) {
    const abre = t[i];
    if (abre !== "[" && abre !== "{") continue;
    let nivel = 0, texto = false, escapa = false;
    for (let j = i; j < t.length; j++) {
      const c = t[j];
      if (texto) {
        if (escapa) escapa = false;
        else if (c === "\\") escapa = true;
        else if (c === '"') texto = false;
      } else if (c === '"') texto = true;
      else if (c === "[" || c === "{") nivel++;
      else if (c === "]" || c === "}") {
        if (--nivel) continue;
        try {
          const v = JSON.parse(t.slice(i, j + 1));
          const lista = Array.isArray(v) ? v : Array.isArray(v?.itens) ? v.itens : [v];
          if (lista.some((x: any) => x && typeof x === "object" && x.tipo)) return lista;
        } catch (_) { /* segue procurando */ }
        break;
      }
    }
  }
  return [];
}

/** O endereço vem dos metadados da busca (nunca do texto da IA). O redirecionamento temporário é resolvido aqui. */
async function fontesDa(d: any): Promise<string[]> {
  const uris: string[] = (d?.candidates?.[0]?.groundingMetadata?.groundingChunks || []).map((c: any) => c?.web?.uri).filter(Boolean).slice(0, 4);
  const finais = await Promise.all(uris.map(async (u) => {
    try {
      const url = new URL(u);
      if (url.hostname !== "vertexaisearch.cloud.google.com") return url.protocol === "https:" ? u : null;
      const r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(8000) });
      const destino = r.headers.get("location") || "";
      return destino.startsWith("https://") ? destino : null;
    } catch (_) {
      return null;
    }
  }));
  return [...new Set(finais.filter((u): u is string => Boolean(u)))];
}

const s = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const opcoes = (v: any, min: number, max: number) => {
  if (!Array.isArray(v) || v.length < min || v.length > max) return null;
  const l = v.map((o: any, i: number) => ({ id: "abcd"[i], texto: s(o?.texto, 220), original: String(o?.id ?? "abcd"[i]) }));
  return l.every((o) => o.texto) ? l : null;
};
const limpas = (l: { id: string; texto: string }[]) => l.map(({ id, texto }) => ({ id, texto }));

const EMOJI = /\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3|(?![©®™])\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]*(?:\u200D\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]*)*/gu;
/** Regra do card: exatamente 1 emoji colorido, no começo ou no fim do texto. */
export function umEmoji(t: string) {
  const achados = t.match(EMOJI) || [];
  const [e] = achados;
  return achados.length === 1 && /\p{Emoji_Presentation}|\uFE0F|\p{Regional_Indicator}/u.test(e) && (t.startsWith(e) || t.endsWith(e));
}

/** Confere a estrutura; devolve a linha pronta ou null. */
export function conferir(x: any, categoria: string) {
  const cat = CATEGORIAS[categoria];
  if (!x || !cat.tipos.includes(x.tipo)) return null;
  const rv = x.revelacao || {};
  const base = {
    categoria,
    tipo: x.tipo as string,
    conceito_chave: s(x.conceito_chave, 120),
    titulo_curto: s(x.titulo_curto, 60),
    enunciado: s(x.enunciado, 700),
    card_texto: s(x.card_texto, 400),
    etapas: [] as unknown[],
    config_estimativa: null as Record<string, unknown> | null,
    revelacao: { conceito: s(rv.conceito, 120), autor_ref: s(rv.autor_ref, 160), explicacao: s(rv.explicacao, 600), fonte_url: null } as Record<string, unknown>,
  };
  if (!base.conceito_chave || !base.titulo_curto || !base.enunciado || !base.revelacao.explicacao) return null;
  const letras = [...base.card_texto].length; // conta como o banco: um emoji simples vale 1
  if (letras < 90 || letras > 210 || !umEmoji(base.card_texto)) return null;

  if (x.tipo === "estimativa") {
    const c = x.config_estimativa || {};
    const n = ["min", "max", "passo", "valor_real", "tolerancia"].map((k) => Number(c[k]));
    const [min, max, passo, valor, tol] = n;
    if (!n.every(Number.isFinite) || !(min < max) || !(passo > 0) || valor < min || valor > max || tol < 0) return null;
    base.config_estimativa = { min, max, passo, unidade: s(c.unidade, 30), valor_real: valor, tolerancia: tol };
  } else if (x.tipo === "duplo_padrao") {
    const cenas = (Array.isArray(x.etapas) ? x.etapas : []).map((e: any, i: number) => ({ rotulo: `Cena ${i + 1}`, texto: s(e?.texto, 500), opcoes: opcoes(e?.opcoes, 2, 3) }));
    if (cenas.length !== 2 || cenas.some((c: any) => !c.texto || !c.opcoes) || cenas[0].opcoes!.length !== cenas[1].opcoes!.length) return null;
    base.etapas = cenas.map((c: any) => ({ ...c, opcoes: limpas(c.opcoes) }));
  } else {
    const l = opcoes(x.etapas?.[0]?.opcoes, 2, x.tipo === "dilema" ? 3 : 4);
    if (!l) return null;
    base.etapas = [{ opcoes: limpas(l) }];
    if (x.tipo === "pegadinha") {
      const certa = l.find((o) => o.original === String(rv.correta));
      if (!certa) return null;
      base.revelacao.correta = certa.id;
    } else {
      const por = Object.fromEntries(l.map((o) => [o.id, s(rv.por_escolha?.[o.original], 400)]));
      if (Object.values(por).some((t) => !t)) return null;
      base.revelacao.por_escolha = por;
    }
  }
  return base;
}

const pedido = (categoria: string, n: number, usados: string) => `Crie ${n} desafio(s) NOVO(S) de pensamento crítico da categoria "${CATEGORIAS[categoria].nome}": ${CATEGORIAS[categoria].guia}
Tipos permitidos: ${CATEGORIAS[categoria].tipos.join(", ")}.
Não repita tema nem mecanismo com os mesmos exemplos destes que já existem:
${usados || "(nenhum)"}

${REGRAS}
Responda APENAS com um array JSON.`;

const chamada = (texto: string, busca: boolean) => ({
  contents: [{ role: "user", parts: [{ text: texto }] }],
  // Com a busca ligada a API pode recusar o modo JSON: por isso o JSON é extraído do texto.
  ...(busca ? { tools: [{ google_search: {} }] } : { generationConfig: { responseMimeType: "application/json" } }),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return responder({ error: "metodo" }, 405);
  try {
    const autorizacao = req.headers.get("Authorization") || "";
    const eu = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: autorizacao } }, auth: { persistSession: false } });
    const { data: u } = await eu.auth.getUser(autorizacao.replace(/^Bearer\s+/i, ""));
    if (!u?.user) throw new Falha("login", 401);
    const { data: admin } = await eu.rpc("cc_eh_admin");
    if (admin !== true) throw new Falha("acesso", 403);

    const p = await req.json().catch(() => null);
    const quantidade = Number(p?.quantidade);
    if (![6, 12, 18].includes(quantidade) || !(p.categoria === "todas" || Object.hasOwn(CATEGORIAS, p.categoria)) || !["diario", "semanal"].includes(p.modo_entrega)) throw new Falha("pedido", 400);

    const { data: existentes, error } = await eu.from("desafios_acervo").select("conceito_chave,titulo_curto");
    if (error) throw new Falha("banco");
    const usados = (existentes || []).map((d) => `- ${d.conceito_chave} (${d.titulo_curto})`).join("\n");
    const vistos = new Set((existentes || []).map((d) => String(d.conceito_chave + d.titulo_curto).toLowerCase()));

    // Divide o lote entre as categorias. Factuais: uma chamada por item, para a fonte ser daquele item.
    const alvo: string[] = p.categoria === "todas" ? Object.keys(CATEGORIAS) : [p.categoria];
    const lotes: { categoria: string; n: number }[] = [];
    alvo.forEach((categoria, i) => {
      const n = Math.floor(quantidade / alvo.length) + (i < quantidade % alvo.length ? 1 : 0);
      if (CATEGORIAS[categoria].factual) for (let k = 0; k < n; k++) lotes.push({ categoria, n: 1 });
      else if (n) lotes.push({ categoria, n });
    });

    const linhas: any[] = [];
    let semBusca = 0, falhas = 0, limite = false, ultima: Falha | null = null, buscaNegada = false;
    const inicio = Date.now();
    const rodar = async ({ categoria, n }: { categoria: string; n: number }) => {
      if (limite || Date.now() - inicio > 100000) return void (falhas += n);
      const usar = [usados, ...linhas.map((l) => `- ${l.conceito_chave} (${l.titulo_curto})`)].join("\n");
      let resposta: any, fontes: string[] = [], comBusca = false;
      try {
        if (CATEGORIAS[categoria].factual && !buscaNegada) {
          try {
            resposta = await gemini(chamada(pedido(categoria, n, usar), true));
            fontes = await fontesDa(resposta);
            comBusca = fontes.length > 0;
          } catch (e) {
            // Plano sem busca (ou cota da busca): cai para o modo sem busca, com aviso.
            if (!(e instanceof Falha) || !["limite", "gemini"].includes(e.motivo)) throw e;
            buscaNegada = true;
          }
        }
        resposta ??= await gemini(chamada(pedido(categoria, n, usar), false));
      } catch (e) {
        if (e instanceof Falha) {
          ultima = e;
          if (e.motivo === "limite") limite = true;
        }
        return void (falhas += n);
      }
      const bons = extrairItens(textoDe(resposta)).slice(0, n).map((x) => conferir(x, categoria)).filter((l) => l && !vistos.has((l.conceito_chave + l.titulo_curto).toLowerCase()));
      falhas += n - bons.length;
      for (const l of bons as any[]) {
        vistos.add((l.conceito_chave + l.titulo_curto).toLowerCase());
        if (CATEGORIAS[categoria].factual) {
          if (comBusca) {
            l.revelacao.fonte_url = fontes[0];
            l.revelacao.fontes_sugeridas = fontes;
          } else {
            l.revelacao.verificar = true;
            semBusca++;
          }
        }
        linhas.push({
          ...l,
          slug: `${categoria.replace(/_/g, "-")}-${crypto.randomUUID().slice(0, 8)}`,
          status: "rascunho",
          modo_entrega: p.modo_entrega,
          semana_ref: null,
        });
      }
    };
    for (let i = 0; i < lotes.length; i += 3) await Promise.all(lotes.slice(i, i + 3).map(rodar));

    if (!linhas.length) throw ultima || new Falha("nada");
    const { data: criados, error: e2 } = await eu.from("desafios_acervo").insert(linhas).select("id,titulo_curto,categoria");
    if (e2) {
      console.error("gravar:", e2.message);
      throw new Falha("banco");
    }
    return responder({ criados: criados.length, itens: criados, sem_busca: semBusca, falhas, limite });
  } catch (e) {
    if (e instanceof Falha) return responder({ error: e.motivo }, e.status);
    console.error("fabrica:", (e as Error).message);
    return responder({ error: "interno" }, 500);
  }
});
