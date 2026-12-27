// Esquema do Motor de Guias: confere o JSON de um livro antes de salvar e monta os dados do cartão da Biblioteca.
// O guia completo fica no banco (conteudos.conteudo_json.guia); nenhum guia real entra no repositório, que é público.
import { CCMET, rotuloCriterio } from "./perfil-dados.js";
import { ehGuia } from "./guia-regras.js";
import { umEmoji } from "./desafios-comum.js";

export const ABAS = [
  ["resumo", "Resumo"],
  ["eixos", "Eixos"],
  ["friccao", "Fricção"],
  ["disputas", "Disputas"],
  ["gancho", "Gancho"],
  ["espelho", "Espelho"],
  ["exercicio", "Exercício"],
  ["fontes", "Fontes"],
];
const NOMES = ABAS.map(([k]) => k);

/** Conteúdo do Motor de Guias (e não um debate): todo guia começa com "guia-". */
export { ehGuia };

const RX_SLUG = /^guia-[a-z0-9][a-z0-9-]{0,90}$/;
const RX_ID = /^[a-z0-9][a-z0-9-]{0,23}$/; // vira parte da caixa do Caderno (até 40 letras no banco)
const https = (v) => /^https:\/\/[^\s]+$/i.test(v);

/* ---------- peças do esquema: cada uma recebe (valor, caminho, erro) ---------- */
const texto = (max = 20000) => (v, c, erro) => {
  if (typeof v !== "string" || !v.trim()) erro(c, "falta o texto");
  else if (v.length > max) erro(c, `passou de ${max} letras`);
};
const regra = (testa, aviso) => (v, c, erro) => testa(v) || erro(c, aviso);
const numero = regra((v) => typeof v === "number" && Number.isFinite(v) && v >= 0, "precisa ser um número");
const nota = regra((v) => Number.isInteger(v) && v >= 1 && v <= 5, "use um número inteiro de 1 a 5");
const umDe = (...ops) => regra((v) => ops.includes(v), `use um destes: ${ops.join(", ")}`);
const id = regra((v) => typeof v === "string" && RX_ID.test(v), "use só letras minúsculas sem acento, números e hífen (até 24)");
const link = regra((v) => typeof v === "string" && https(v), "o endereço precisa começar com https://");
const criterio = regra((v) => typeof v === "string" && Boolean(rotuloCriterio(v)), "critério desconhecido");
const faixaTempo = regra((v) => Array.isArray(v) && v.length === 2 && v.every((n) => Number.isFinite(n) && n > 0) && v[0] <= v[1], "use dois números, como [15, 20]");
const opcional = (peca) => Object.assign((v, c, erro) => v === undefined || v === null || peca(v, c, erro), { opcional: true });
const lista = (peca, { min = 1, max = 200 } = {}) => (v, c, erro) => {
  if (!Array.isArray(v)) return erro(c, "precisa ser uma lista [ ]");
  if (v.length < min) erro(c, min === 1 ? "precisa de pelo menos 1 item" : `precisa de pelo menos ${min} itens`);
  if (v.length > max) erro(c, `aceita no máximo ${max} itens`);
  v.forEach((x, i) => peca(x, `${c}[${i + 1}]`, erro));
  const ids = v.map((x) => x?.id).filter(Boolean);
  if (new Set(ids).size !== ids.length) erro(c, "tem dois itens com o mesmo id");
};
const objeto = (campos) => (v, c, erro) => {
  if (!v || typeof v !== "object" || Array.isArray(v)) return erro(c, "precisa ser um bloco { }");
  for (const [k, peca] of Object.entries(campos)) {
    const caminho = c ? `${c}.${k}` : k;
    if (v[k] === undefined && !peca.opcional) erro(caminho, "está faltando");
    else peca(v[k], caminho, erro);
  }
  for (const k of Object.keys(v)) if (!(k in campos)) erro(c ? `${c}.${k}` : k, "campo desconhecido (confira a grafia)");
};
const paragrafos = lista(texto());
const aba = (campos) => objeto({ minutos: numero, ...campos });
const opcoes = lista(objeto({ id, texto: texto(300) }), { min: 2, max: 8 });
const card = (v, c, erro) => {
  if (typeof v !== "string") return erro(c, "falta o texto");
  if (v.length < 90 || v.length > 210) erro(c, `precisa ter de 90 a 210 letras (tem ${v.length})`);
  if (!umEmoji(v)) erro(c, "precisa ter exatamente 1 emoji, no começo ou no fim");
};

const GUIA = objeto({
  versao: umDe(1),
  slug: regra((v) => RX_SLUG.test(v), "comece com guia- e use só letras minúsculas sem acento, números e hífen"),
  titulo: texto(200),
  subtitulo: opcional(texto(300)),
  resumoCartao: texto(400),
  obras: lista(
    objeto({
      id, papel: umDe("principal", "comparada"), titulo: texto(300), autor: texto(300),
      ano: opcional(texto(60)), edicao: opcional(texto(300)), capaUrl: opcional(link), nota: opcional(texto()),
    })
  ),
  ciclo: opcional(texto(80)),
  tempo: objeto({ essencial: faixaTempo, completo: faixaTempo }),
  criteriosAlvo: opcional(lista(criterio, { min: 0 })),
  audiobook: objeto({
    faixas: lista(
      objeto({ id, titulo: texto(200), audioUrl: opcional(link), audioPath: opcional(texto(400)), duracaoSeg: opcional(numero), aba: opcional(umDe(...NOMES)) }),
      { min: 0, max: 60 }
    ),
  }),
  abas: objeto({
    resumo: aba({ regrasHonestidade: lista(texto(), { min: 3, max: 3 }), comoUsar: paragrafos, paragrafos, tese: opcional(texto()) }),
    eixos: aba({
      itens: lista(
        objeto({
          id, titulo: texto(200), tese: texto(), mecanismosDeProva: paragrafos, aplicacaoPratica: texto(),
          citacoes: opcional(lista(objeto({ trecho: texto(1200), obraId: id, pagina: opcional(texto(60)) }), { min: 0 })),
          paraAprofundar: opcional(lista(texto(), { min: 0 })),
        })
      ),
    }),
    friccao: aba({
      introducao: opcional(texto()),
      criterios: lista(objeto({ criterio, pergunta: texto(), avaliacao: texto(), limite: opcional(texto()) })),
      casosAuditoria: opcional(
        lista(objeto({ id, trecho: texto(1200), obraId: opcional(id), pagina: opcional(texto(60)), referencia: objeto(Object.fromEntries(CCMET.map((c) => [c.k, nota]))), devolutiva: texto() }), { min: 0, max: 12 })
      ),
      pausas: opcional(lista(objeto({ id, pergunta: texto() }), { min: 0 })),
    }),
    disputas: aba({
      itens: lista(
        objeto({
          id, questao: texto(), emAberto: opcional(texto()),
          posicoes: lista(objeto({ quem: texto(200), argumento: texto(), fonteId: opcional(id) })),
        })
      ),
    }),
    gancho: aba({ paragrafos, storyCards: lista(card, { min: 0, max: 12 }), desafiosRelacionados: lista(texto(120), { min: 0, max: 12 }) }),
    espelho: aba({ lentes: lista(objeto({ id, titulo: texto(140), texto: texto(), pergunta: texto() })) }),
    exercicio: aba({ itens: lista(objeto({ id, titulo: texto(140), enunciado: texto(), dica: opcional(texto()), minimoLetras: opcional(numero) })) }),
    fontes: aba({
      notaMetodologica: objeto({ versao: texto(80), texto: paragrafos }),
      referencias: lista(objeto({ id, texto: texto(), url: opcional(link) })),
      glossario: lista(objeto({ termo: texto(120), definicao: texto(), eixoId: opcional(id) }), { min: 0 }),
      indice: lista(objeto({ assunto: texto(200), eixoIds: lista(id, { min: 0 }), aba: umDe(...NOMES) }), { min: 0, max: 500 }),
    }),
  }),
  microcalibracao: objeto({
    inicial: objeto({ pergunta: texto(600), opcoes }),
    final: objeto({ pergunta: texto(600), opcoes, gabarito: opcional(id), devolutiva: texto() }),
  }),
  mural: objeto({ perguntas: lista(texto(300), { min: 0, max: 6 }) }),
});

/** Lista de problemas do guia, cada um com o caminho do campo. Vazia = pode salvar. */
export function conferirGuia(guia) {
  const erros = [];
  GUIA(guia, "", (caminho, aviso) => erros.push({ caminho: caminho || "guia", aviso }));
  if (erros.length) return erros; // as ligações abaixo só fazem sentido com a forma certa

  const erro = (caminho, aviso) => erros.push({ caminho, aviso });
  const ids = (l) => new Set(l.map((x) => x.id));
  const { eixos, friccao, disputas, fontes } = guia.abas;
  const obras = ids(guia.obras);
  const idsEixo = ids(eixos.itens);
  const refs = ids(fontes.referencias);
  if (guia.obras.filter((o) => o.papel === "principal").length !== 1) erro("obras", "precisa de exatamente 1 obra principal");
  eixos.itens.forEach((e, i) => (e.citacoes || []).forEach((c, j) => obras.has(c.obraId) || erro(`abas.eixos.itens[${i + 1}].citacoes[${j + 1}].obraId`, `não existe obra "${c.obraId}"`)));
  (friccao.casosAuditoria || []).forEach((c, i) => !c.obraId || obras.has(c.obraId) || erro(`abas.friccao.casosAuditoria[${i + 1}].obraId`, `não existe obra "${c.obraId}"`));
  disputas.itens.forEach((d, i) => d.posicoes.forEach((p, j) => !p.fonteId || refs.has(p.fonteId) || erro(`abas.disputas.itens[${i + 1}].posicoes[${j + 1}].fonteId`, `não existe referência "${p.fonteId}"`)));
  fontes.glossario.forEach((g, i) => !g.eixoId || idsEixo.has(g.eixoId) || erro(`abas.fontes.glossario[${i + 1}].eixoId`, `não existe eixo "${g.eixoId}"`));
  fontes.indice.forEach((x, i) => x.eixoIds.forEach((e) => idsEixo.has(e) || erro(`abas.fontes.indice[${i + 1}].eixoIds`, `não existe eixo "${e}"`)));
  const final = guia.microcalibracao.final;
  if (final.gabarito && !ids(final.opcoes).has(final.gabarito)) erro("microcalibracao.final.gabarito", "não é uma das opções");
  return erros;
}

export const faixaPronta = (f) => Boolean(f?.audioUrl || f?.audioPath);

/** O que o cartão da Biblioteca precisa, para a lista não baixar o guia inteiro. */
export function catalogoDe(guia) {
  const obra = ({ titulo, autor }) => ({ titulo, autor });
  const faixas = guia.audiobook.faixas;
  const prontas = faixas.filter(faixaPronta);
  return {
    versao: guia.versao,
    resumoCartao: guia.resumoCartao,
    obraPrincipal: obra(guia.obras.find((o) => o.papel === "principal")),
    obrasComparadas: guia.obras.filter((o) => o.papel === "comparada").map(obra),
    tempo: guia.tempo,
    ciclo: guia.ciclo || null,
    audio: { faixasProntas: prontas.length, faixasTotal: faixas.length, duracaoSeg: prontas.reduce((s, f) => s + (f.duracaoSeg || 0), 0) },
  };
}

/** Linha de public.conteudos de um guia. Rascunho (publicado = false) só a administração lê, pela RLS. */
export function linhaDoGuia(guia, publicado) {
  return {
    slug: guia.slug,
    titulo: guia.titulo,
    tipo: "guia_leitura_ficcao",
    turma: null, // vale para todas as turmas
    role_minima: "membro",
    is_public_sample: false,
    conteudo_json: { catalogo: catalogoDe(guia), criterios_alvo: guia.criteriosAlvo || [], guia },
    publicado,
  };
}
