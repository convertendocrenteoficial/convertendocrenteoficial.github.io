// Ágora: o card do membro, a folha (modal), "Meu Card" e a Caixa de Sinais.

import { calmo, lenteDe, nomeEstagio } from "./perfil-dados.js";
import {
  ABERTURAS, ABERTURAS_CURTAS, ANCORAS, AREAS, CANAIS, FRASES, MOTIVOS, NIVEIS, NIVEIS_EXPLICA, NIVEIS_RETORNO, PERGUNTAS, REFERENCIAS,
  api, avatar, avisar, ehAdmin, el, icone, local, mensagemErro, modoTeste, nomeTipo, opcoes,
} from "./agora-dados.js";
import { caixaExemplo, caixaTeste } from "./agora-exemplos.js";
import { abrirAvatar, editorFotos, recortes } from "./agora-fotos.js";
import { apagarArquivos } from "./agora-midia.js";
import { campoCidade } from "./agora-cidade.js";
import { comNivel2, entradaRapida } from "./agora-entrada.js";
import { somAfinidade, somEnvio, somMutuo } from "./agora-sons.js";
import { campoMusica, formIndicar } from "./agora-indicar.js";
import { AgoraMediaPlayer, pararMidia } from "./agora-player.js";

const mudou = () => dispatchEvent(new CustomEvent("cc-agora-mudou")); // js/agora.js atualiza o mapa e a lista
export const selo = () => el("span", { class: "ag-selo-ex", text: "Prévia" });
const nota = (texto) => el("p", { class: "ag-nota", text: texto });

/* ---------- Folha: um único <dialog> para tudo ---------- */
let folha = null;
let voltarA = null;
let rolagem = 0;
// Trava o fundo também no Safari do iPhone, onde overflow:hidden sozinho deixa a página rolar.
function travar(sim) {
  const b = document.body;
  if (sim) {
    rolagem = scrollY;
    b.style.top = `-${rolagem}px`;
    b.classList.add("ag-travado");
  } else {
    b.classList.remove("ag-travado");
    b.style.top = "";
    scrollTo({ top: rolagem, behavior: "instant" });
  }
}
export function fecharFolha() {
  folha?.close();
}
export function abrirFolha(titulo, ...conteudo) {
  if (!folha) {
    folha = el("dialog", { class: "ag-folha", "aria-labelledby": "ag-folha-t" });
    folha.addEventListener("close", () => {
      pararMidia();
      travar(false);
      folha.replaceChildren();
      if (voltarA?.isConnected) voltarA.focus({ preventScroll: true });
    });
    folha.addEventListener("click", (e) => e.target === folha && fecharFolha());
    document.body.append(folha);
  }
  pararMidia();
  const corpo = el("div", { class: "ag-folha-corpo" }, ...conteudo);
  folha.replaceChildren(
    el("div", { class: "ag-folha-topo" }, el("h2", { id: "ag-folha-t", tabindex: "-1", text: titulo }),
      el("button", { type: "button", class: "ag-fechar", "aria-label": "Fechar", onClick: fecharFolha }, icone('<path d="M6 6l12 12M18 6 6 18"/>'))),
    corpo
  );
  if (!folha.open) {
    voltarA = document.activeElement;
    travar(true);
    folha.showModal();
  }
  folha.querySelector("h2").focus({ preventScroll: true });
  return corpo;
}
// Abre a folha já com aviso de espera e troca pelo conteúdo; se a pessoa abriu outra coisa no meio, desiste.
let pedido = 0;
async function folhaCom(titulo, buscar, montar) {
  const meu = ++pedido;
  const corpo = abrirFolha(titulo, el("p", { class: "ag-estado", role: "status", text: "Abrindo…" }));
  try {
    const dados = await buscar();
    if (meu === pedido && corpo.isConnected) montar(dados);
  } catch (err) {
    if (meu === pedido && corpo.isConnected) corpo.replaceChildren(el("p", { class: "ag-estado", role: "alert", text: mensagemErro(err) }));
  }
}

/* ---------- Card na lista: tocar no corpo abre tudo; o rodapé vai direto à ação ---------- */
const SETA = '<path d="m9 5 7 7-7 7"/>';
// card -> título que a pessoa escolheu mostrar. Devolve true quando muda.
let leituras = {};
export function definirLeituras(lista) {
  const novo = Object.fromEntries(lista.map((x) => [x.card_id, x.titulo]));
  const mudouAlgo = JSON.stringify(novo) !== JSON.stringify(leituras);
  leituras = novo;
  return mudouAlgo;
}
export function frenteDoCard(c, { soFrente = false } = {}) {
  const l = lenteDe(c.lente);
  const tags = [c.area && AREAS[c.area], ...(c.aberturas || []).map((a) => ABERTURAS_CURTAS[a])].filter(Boolean).slice(0, 3);
  const trabalho = [c.profissao || (c.area && AREAS[c.area]), local(c)].filter(Boolean).join(" • ");
  const corpo = el(
    soFrente ? "div" : "button",
    { class: "ag-card-corpo", type: soFrente ? null : "button", "aria-label": soFrente ? null : `Abrir o card de ${c.nome}${c.exemplo ? " (prévia)" : ""}`, onClick: soFrente ? null : () => abrirCard(c.card_id) },
    c.mutuo ? el("span", { class: "ag-mutuo-mini", text: "Afinidade mútua" }) : null,
    el("span", { class: "ag-card-topo" }, avatar(c.nome, c.avatar),
      el("span", { class: "ag-card-quem" }, el("strong", { text: c.nome }), el("span", { class: "ag-pilula", text: [l?.nome, nomeEstagio(c.estagio)].filter(Boolean).join(" • ") })),
      c.tem_musica || c.featured_track ? el("span", { class: "ag-tem-musica", title: "Tem música-tema", "aria-label": "Tem música-tema", role: "img", text: "♪" }) : null,
      c.exemplo ? selo() : c.e_meu && !soFrente ? el("span", { class: "ag-selo-meu", text: "Você" }) : null,
      soFrente ? null : icone(SETA)),
    trabalho ? el("span", { class: "ag-card-trabalho", text: trabalho }) : null,
    c.frase ? el("span", { class: "ag-card-frase" }, el("small", { text: FRASES[c.frase_tipo] }), el("span", { text: c.frase })) : null,
    leituras[c.card_id] ? el("span", { class: "ag-leitura", text: `📖 Lendo: ${leituras[c.card_id]}` }) : null,
    tags.length ? el("span", { class: "ag-tags" }, tags.map((t) => el("span", { text: t }))) : null
  );
  const bt = (texto, fazer) => el("button", { type: "button", text: texto, onClick: fazer });
  return el("article", { class: "ag-card ag-tilt" }, corpo,
    soFrente ? null : el("div", { class: "ag-card-acoes" },
      c.e_meu ? bt("Editar meu card", abrirMeuCard) : [bt("Afinidade", () => abrirAcao(c.card_id, "afinidade")), bt("Puxar fio", () => (c.exemplo ? abrirAcao(c.card_id, "fio") : comNivel2(() => abrirAcao(c.card_id, "fio")))), bt("Indicar", () => abrirAcao(c.card_id, "indicar"))]));
}

/* ---------- Card aberto ---------- */
function afinidade(c) {
  const minha = lenteDe(c.minha_lente);
  const dela = lenteDe(c.lente);
  if (!minha || !dela || c.e_meu) return "";
  if (minha.slug === dela.slug) return "Mesmo filósofo — vocês tendem a lidar com dúvida por caminhos parecidos.";
  if (minha.contraponto_slug === dela.slug || dela.contraponto_slug === minha.slug) return "Lentes complementares — contraste fértil de repertório.";
  return `Lentes diferentes: ${minha.nome} e ${dela.nome} fazem perguntas distintas sobre o mesmo assunto.`;
}
const linha = (rotulo, valor) => (valor ? el("div", { class: "ag-linha" }, el("dt", { text: rotulo }), el("dd", { text: valor })) : null);
const bloco = (titulo, ...filhos) => el("section", { class: "ag-bloco" }, el("h3", { text: titulo }), ...filhos);

function blocoContatos(c) {
  const { abertos, condicionais } = c.contatos;
  if (!abertos.length && !condicionais.length) return null;
  return bloco(
    "Contato",
    el("div", { class: "ag-contatos" },
      abertos.map((x) =>
        c.exemplo
          ? el("span", { class: "ag-contato", text: `${CANAIS[x.canal].t} (prévia)` })
          : el("a", { class: "ag-contato", href: CANAIS[x.canal].link(x.valor), target: "_blank", rel: "noopener noreferrer", text: CANAIS[x.canal].t })),
      condicionais.map((k) => el("span", { class: "ag-contato fechado" }, icone('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'), CANAIS[k].t))),
    condicionais.length ? nota("Contatos com cadeado abrem após Afinidade mútua ou Fio aceito.") : null
  );
}

export function abrirCard(cardId, aviso = "") {
  avisar("agora_open_card");
  return folhaCom("Card do membro", () => api.abrir(cardId, minhaLente), (c) => montarCard(c, aviso));
}
let minhaLente = null; // só para a linha de afinidade nos exemplos
export const definirMinhaLente = (slug) => (minhaLente = slug);

function montarCard(c, aviso) {
  const l = lenteDe(c.lente);
  const status = el("p", { class: "ag-status", role: "status", text: aviso });
  const trabalho = [c.profissao || (c.area && AREAS[c.area]), local(c)].filter(Boolean).join(" • ");
  const pratica = [linha("Trabalho", [c.profissao, c.area && AREAS[c.area]].filter(Boolean).join(" · ")), linha("Formação e repertório", c.formacao),
    linha("Posso ajudar / trocar sobre", c.posso_ajudar), linha("Hoje tô buscando / aprendendo", c.buscando)].filter(Boolean);
  const humano = [linha("Onde", local(c)), linha(FRASES[c.frase_tipo], c.frase),
    linha("Um livro, música ou filme que diz muito sobre mim", c.referencia && [REFERENCIAS[c.referencia_tipo], c.referencia].filter(Boolean).join(": "))].filter(Boolean);
  const corpo = abrirFolha(
    c.nome,
    el("div", { class: "ag-pessoa aberta" },
      c.avatar ? el("button", { type: "button", class: "ag-avatar-bt", "aria-label": `Ampliar a foto de ${c.nome}`, onClick: () => abrirAvatar(c.avatar, c.nome) }, avatar(c.nome, c.avatar)) : avatar(c.nome, c.avatar),
      el("div", { class: "ag-card-quem" }, el("span", { class: "ag-pilula", text: [l?.nome, nomeEstagio(c.estagio)].filter(Boolean).join(" • ") }),
        trabalho ? el("span", { class: "ag-card-trabalho", text: trabalho }) : null),
      c.exemplo ? selo() : null),
    c.exemplo ? nota("Pessoa fictícia, para mostrar o modelo. Pode tocar em tudo: nada é enviado.") : null,
    c.mutuo ? el("p", { class: "ag-mutuo", text: "Afinidade mútua — contato liberado" }) : null,
    leituras[c.card_id] ? el("p", { class: "ag-leitura", text: `📖 Lendo: ${leituras[c.card_id]}` }) : null,
    status,
    recortes(c.fotos, c.nome),
    bloco("Mente", el("p", { class: "ag-mente" }, el("strong", { text: l?.nome || "" }), ` · ${l?.subtitulo || ""}`), el("p", { text: `O que essa lente treina: ${l?.treina || ""}` }),
      afinidade(c) ? el("p", { class: "ag-afinidade", text: afinidade(c) }) : null),
    pratica.length ? bloco("Prática", el("dl", {}, pratica)) : null,
    humano.length || c.aberturas?.length || c.featured_track
      ? bloco("Humano", humano.length ? el("dl", {}, humano) : null, c.featured_track ? el("div", {}, el("p", { class: "ag-musica-t", text: "Uma música que diz muito sobre mim" }), AgoraMediaPlayer(c.featured_track, { titulo: c.featured_track.title || "Música-tema" })) : null, c.aberturas?.length ? el("div", { class: "ag-tags" }, c.aberturas.map((a) => el("span", { text: ABERTURAS[a] }))) : null)
      : null,
    blocoContatos(c),
    c.e_meu ? el("button", { type: "button", class: "ag-bt", text: "Editar meu card", onClick: abrirMeuCard }) : acoes(c, status),
    ehAdmin() && !c.exemplo && !c.e_meu ? moderar(c, status) : null
  );
  corpo.scrollTop = 0;
}

// Botão que chama o banco: trava enquanto espera e mostra o erro no lugar certo.
function acao(attrs, status, fazer) {
  const b = el("button", {
    type: "button", ...attrs,
    onClick: async () => {
      b.disabled = true;
      status.textContent = "";
      try {
        await fazer(b);
      } catch (err) {
        status.textContent = mensagemErro(err);
        status.scrollIntoView({ block: "nearest" });
      } finally {
        b.disabled = false;
      }
    },
  });
  return b;
}
function moderar(c, status) {
  return acao({ class: "ag-link", text: "Ocultar este card (moderação)" }, status, async () => {
    await api.moderar("card", c.card_id, true);
    fecharFolha();
    mudou();
  });
}

const RESPOSTA_FIO = {
  enviado: "Você já puxou um fio com esta pessoa. Agora é com ela.",
  recebido: "Esta pessoa já puxou um fio com você. Responda na Caixa de Sinais.",
  aceito: "O canal entre vocês já está aberto.",
  limite: "Você chegou ao limite por agora. Tente de novo mais tarde.",
};

const NOMES_ACAO = { afinidade: "Afinidade", fio: "Puxar fio", indicar: "Deixar indicação" };

// Atalho do rodapé do card: a folha abre só com aquela ação.
function abrirAcao(cardId, qual) {
  return folhaCom(NOMES_ACAO[qual], () => api.abrir(cardId, minhaLente), (c) => {
    const status = el("p", { class: "ag-status", role: "status" });
    abrirFolha(NOMES_ACAO[qual],
      el("div", { class: "ag-pessoa" }, avatar(c.nome, c.avatar), el("p", { text: `Para ${c.nome}` }), c.exemplo ? selo() : null),
      el("div", { class: "ag-painel" }, montarAcao(c, status)[qual]()), status,
      el("button", { type: "button", class: "ag-link", text: "Ver o card completo", onClick: () => abrirCard(cardId) }));
  });
}

function acoes(c, status) {
  const painel = el("div", { class: "ag-painel" });
  const abas = el("div", { class: "ag-acoes", role: "group", "aria-label": "Interagir" });
  for (const [qual, montar] of Object.entries(montarAcao(c, status))) {
    const b = el("button", { type: "button", class: "ag-acao", "aria-expanded": "false" }, qual === "afinidade" && c.meu_motivo ? "Afinidade ✓" : NOMES_ACAO[qual]);
    b.addEventListener("click", () => {
      const ja = b.getAttribute("aria-expanded") === "true";
      abas.querySelectorAll("button").forEach((x) => x.setAttribute("aria-expanded", "false"));
      pararMidia();
      painel.replaceChildren();
      status.textContent = "";
      if (ja) return;
      // Puxar fio pede o card completo; o resto não.
      if (qual === "fio" && !c.exemplo) return comNivel2(() => abrirAcao(c.card_id, "fio"));
      b.setAttribute("aria-expanded", "true");
      painel.append(...montar());
      painel.scrollIntoView({ block: "nearest", behavior: calmo() ? "auto" : "smooth" });
    });
    abas.append(b);
  }
  return el("div", { class: "ag-interagir" }, abas, painel);
}

// O conteúdo de cada ação, usado pelo atalho e pelo card aberto.
function montarAcao(c, status) {
  const depois = c.exemplo ? " (prévia: nada foi enviado)" : "";

  return {
    afinidade: () => [
      el("div", { class: "ag-motivos" }, Object.entries(MOTIVOS).map(([k, t]) =>
        acao({ class: "ag-chip", "aria-pressed": String(c.meu_motivo === k), text: t }, status, async () => {
          const tirar = c.meu_motivo === k;
          const r = await api.ressoar(c.card_id, tirar ? null : k);
          if (!tirar) (r.mutuo && !c.mutuo ? somMutuo : somAfinidade)();
          mudou();
          await abrirCard(c.card_id, tirar ? "Sinal desfeito." : `Sinal guardado${depois}. Só ${c.nome} vê.`);
        }))),
      nota("Silencioso: só esta pessoa vê. Se for recíproco, os contatos com cadeado dos dois se abrem."),
    ],
    fio: () => {
      if (c.fio !== "nenhum") return [nota(RESPOSTA_FIO[c.fio])];
      const ancoras = Object.entries(ANCORAS).filter(([k]) => ({ trabalho: c.profissao || c.area, busca: c.buscando, referencia: c.referencia, momento: c.frase, fotos: c.fotos?.length })[k]);
      if (!ancoras.length) return [nota("Este card ainda não tem um item para ancorar o fio.")];
      const sel = el("select", {}, ancoras.map(([v, t]) => el("option", { value: v, text: t })));
      const txt = campoTexto(280, 4);
      return [
        rotulo("O fio começa em", sel), rotulo("Sua nota", txt), contador(txt),
        acao({ class: "ag-bt", text: "Enviar fio" }, status, async () => {
          if (!txt.value.trim()) return txt.focus();
          const r = await api.puxarFio(c.card_id, sel.value, txt.value);
          if (r.ok) somEnvio();
          await abrirCard(c.card_id, r.ok ? `Fio enviado${depois}.` : RESPOSTA_FIO[r.motivo]);
        }),
        nota("É uma nota só. Se for aceita, os contatos com cadeado dos dois se abrem."),
      ];
    },
    indicar: () => [
      formIndicar(async (tipo, titulo, porque, meta) => {
        const r = await api.indicar(c.card_id, tipo, titulo, porque, meta);
        if (r.ok) somEnvio();
        status.textContent = r.ok ? `Indicação enviada${depois}.` : RESPOSTA_FIO.limite;
        return r.ok;
      }, status),
    ],
  };
}

/* ---------- Fio a partir de um aviso da Mesa ---------- */
export function abrirFio(cardId, post) {
  return folhaCom("Puxar fio", () => api.abrir(cardId, minhaLente), (c) => {
    const status = el("p", { class: "ag-status", role: "status" });
    const cabeca = el("div", { class: "ag-pessoa" }, avatar(c.nome, c.avatar), el("p", { text: `Para ${c.nome}` }), c.exemplo ? selo() : null);
    if (c.fio !== "nenhum") return void abrirFolha("Puxar fio", cabeca, nota(RESPOSTA_FIO[c.fio]));
    const txt = campoTexto(280, 4);
    abrirFolha("Puxar fio", cabeca, el("blockquote", { class: "ag-citado", text: post.content }), rotulo("Sua nota", txt), contador(txt),
      acao({ class: "ag-bt", text: "Enviar fio" }, status, async () => {
        if (!txt.value.trim()) return txt.focus();
        const r = await api.puxarFio(cardId, "mesa", txt.value);
        if (r.ok) somEnvio();
        await abrirCard(cardId, r.ok ? `Fio enviado${c.exemplo ? " (prévia: nada foi enviado)" : ""}.` : RESPOSTA_FIO[r.motivo]);
      }),
      status);
  });
}

/* ---------- Campos ---------- */
export const rotulo = (texto, campo, dica) => el("label", { class: "ag-campo" }, el("span", { text: texto }), campo, dica ? el("small", { text: dica }) : null);
export const campoTexto = (max, linhas, valor = "") => {
  const t = el("textarea", { maxlength: String(max), rows: String(linhas) });
  t.value = valor;
  return t;
};
export function contador(campo) {
  const p = el("p", { class: "ag-contador", "aria-hidden": "true" });
  const pintar = () => (p.textContent = `${campo.value.length}/${campo.maxLength}`);
  campo.addEventListener("input", pintar);
  pintar();
  return p;
}

/** Seletor da pergunta e o campo da resposta, com o exemplo da pergunta escolhida. */
export function campoFrase({ frase_tipo, frase } = {}) {
  const antiga = frase_tipo === "digerindo" && frase;
  const lista = Object.entries(PERGUNTAS).map(([v, [t]]) => [v, t]);
  if (antiga) lista.unshift(["digerindo", FRASES.digerindo]);
  const tipo = el("select", { "aria-label": "Escolha a pergunta" }, lista.map(([v, t]) => el("option", { value: v, text: t })));
  tipo.value = lista.some(([v]) => v === frase_tipo) ? frase_tipo : lista[0][0];
  const texto = campoTexto(140, 2, frase || "");
  // O select nativo corta a pergunta comprida no celular; o texto por baixo dele quebra a linha.
  const aVista = el("span", { "aria-hidden": "true" });
  const pintar = () => {
    aVista.textContent = FRASES[tipo.value];
    texto.placeholder = PERGUNTAS[tipo.value]?.[1] || "";
    texto.setAttribute("aria-label", FRASES[tipo.value]);
  };
  tipo.addEventListener("change", pintar);
  pintar();
  return { tipo, texto, no: el("div", { class: "ag-campo" }, el("div", { class: "ag-escolhe-pergunta" }, aVista, tipo), texto) };
}

/** "Quem vê": o seletor e a linha que confirma a escolha na hora. */
export function campoQuemVe(niveis, valor, nome) {
  const quem = el("select", { "aria-label": nome }, niveis.map((v) => el("option", { value: v, text: NIVEIS[v] })));
  quem.value = niveis.includes(valor) ? valor : niveis[0];
  const retorno = el("p", { class: "ag-nota ag-retorno", "aria-live": "polite" });
  const pintar = () => (retorno.textContent = NIVEIS_RETORNO[quem.value]);
  quem.addEventListener("change", pintar);
  pintar();
  return { quem, retorno };
}
export const explicaContato = (niveis) => el("div", { class: "ag-nota" }, "Escolha quem pode ver cada contato no seu card:",
  el("ul", { class: "ag-explica" }, niveis.map((v) => el("li", {}, el("strong", { text: NIVEIS[v] }), ` — ${NIVEIS_EXPLICA[v]}`))));

/* ---------- Meu Card ---------- */
// Aceita o que a pessoa colar (link, @, número com máscara) e guarda só o essencial. null = não entendi.
const LIMPAR = {
  whatsapp(v) {
    const n = v.replace(/\D/g, "").replace(/^0+/, "");
    const cheio = n.length === 10 || n.length === 11 ? `55${n}` : n;
    return /^\d{10,15}$/.test(cheio) ? cheio : null;
  },
  instagram(v) {
    const n = v.replace(/^https?:\/\//i, "").replace(/^(www\.)?instagram\.com\//i, "").replace(/^@/, "").split(/[/?#]/)[0];
    return /^[A-Za-z0-9._]{1,30}$/.test(n) ? n : null;
  },
  linkedin(v) {
    const m = v.match(/linkedin\.com\/in\/([^/?#\s]+)/i);
    let n = m ? m[1] : v.replace(/^@/, "");
    try {
      n = encodeURIComponent(decodeURIComponent(n));
    } catch (_) {}
    return /^[A-Za-z0-9%_-]{2,150}$/.test(n) ? n : null;
  },
};

export const limparContato = (canal, valor) => LIMPAR[canal](valor);
// Sem card ainda: três campos. Com card: o editor completo.
export const abrirMeuCard = () => folhaCom("Meu Card", api.meuCard, (d) => (d.perfil?.anamnese && !d.card?.card_id ? entradaRapida() : montarMeuCard(d)));
export const abrirEditorCompleto = (recado = "") => folhaCom("Meu Card", api.meuCard, (d) => montarMeuCard(d, recado));

function montarMeuCard({ perfil, card, midia }, recado = "") {
  if (!perfil?.anamnese) {
    abrirFolha("Meu Card",
      el("p", { class: "ag-texto", text: "O seu card nasce da sua lente, e a lente nasce da Anamnese. Enquanto isso, você pode passear pela Ágora à vontade." }),
      el("a", { class: "ag-bt", href: "anamnese.html", text: "Fazer a Anamnese" }));
    return;
  }
  const c = card || {};
  const texto = (max, valor, extra = {}) => {
    const i = el("input", { type: "text", maxlength: String(max), ...extra });
    i.value = valor || "";
    return i;
  };
  const escolha = (lista, valor, vazio) => {
    const s = el("select", {}, vazio == null ? Object.entries(lista).map(([v, t]) => el("option", { value: v, text: t })) : opcoes(lista, vazio));
    s.value = valor || (vazio == null ? Object.keys(lista)[0] : "");
    return s;
  };
  const pergunta = campoFrase(c);
  const onde = campoCidade(c);
  const f = {
    area: escolha(AREAS, c.area, "Escolher"),
    profissao: texto(80, c.profissao, { autocomplete: "organization-title" }),
    formacao: texto(120, c.formacao),
    posso_ajudar: campoTexto(200, 2, c.posso_ajudar || ""),
    buscando: campoTexto(200, 2, c.buscando || ""),
    frase_tipo: pergunta.tipo,
    frase: pergunta.texto,
    referencia_tipo: escolha(REFERENCIAS, c.referencia_tipo, "Tipo"),
    referencia: texto(120, c.referencia),
  };
  const aberturas = Object.entries(ABERTURAS).map(([k, t]) => {
    const i = el("input", { type: "checkbox", value: k });
    i.checked = Boolean(c.aberturas?.includes(k));
    return el("label", { class: "ag-check" }, i, el("span", { text: t }));
  });
  const contatos = Object.entries(CANAIS).map(([k, x]) => {
    const valor = texto(200, c[k] && (k === "whatsapp" ? `+${c[k]}` : k === "linkedin" ? `linkedin.com/in/${c[k]}` : `@${c[k]}`), { placeholder: x.dica, inputmode: k === "whatsapp" ? "tel" : null, autocapitalize: "off", spellcheck: "false" });
    const { quem, retorno } = campoQuemVe(Object.keys(NIVEIS), c[`${k}_nivel`], `Quem vê o ${x.t}`);
    return { k, t: x.t, valor, nivel: quem, retorno };
  });
  const visivel = el("input", { type: "checkbox", role: "switch" });
  visivel.checked = Boolean(c.is_visible);
  const chave = (marcada) => {
    const i = el("input", { type: "checkbox", role: "switch" });
    i.checked = marcada;
    return i;
  };
  const musica = campoMusica(c.featured_track);
  const porEmail = chave(c.email_notifications !== false);
  const mostrarLeitura = chave(Boolean(c.compartilhar_leitura));
  const meuLivro = texto(120, c.lendo_livro, { placeholder: "Título (e autor, se quiser)" });
  // Quem escreve um livro quer mostrá-lo: a chave liga junto, à vista.
  meuLivro.addEventListener("input", () => meuLivro.value.trim() && (mostrarLeitura.checked = true));
  const linhaChave = (i, titulo, texto) => el("label", { class: "ag-chave" }, i, el("span", {}, el("strong", { text: titulo }), el("small", { text: texto })));
  const status = el("p", { class: "ag-status", role: "status", text: recado });

  const ler = () => ({
    ...Object.fromEntries(Object.entries(f).map(([k, i]) => [k, i.value.trim() || null])),
    ...(onde.ler() || { cidade: null, uf: null }),
    aberturas: aberturas.map((a) => a.querySelector("input")).filter((i) => i.checked).map((i) => i.value),
  });
  const previa = el("div", { class: "ag-previa" });
  let foto = perfil.avatar;
  const pintar = () => previa.replaceChildren(frenteDoCard({ ...perfil, avatar: foto, ...ler(), tem_musica: Boolean(musica.valor()), e_meu: true }, { soFrente: true }));
  // "midia" só vem depois da migration das fotos; sem ela, o editor fica como era.
  const fotos = midia ? editorFotos({ perfil, card, aoMudarAvatar: (a) => ((foto = a), pintar()) }) : [];
  if (midia?.orfaos.length) apagarArquivos(midia.orfaos).catch(() => {});

  const salvar = acao({ class: "ag-bt" }, status, async () => {
    if (!onde.ler()) return onde.recusar();
    const dados = { ...ler(), is_visible: visivel.checked };
    for (const x of contatos) {
      const v = x.valor.value.trim();
      dados[x.k] = v ? LIMPAR[x.k](v) : null;
      dados[`${x.k}_nivel`] = x.nivel.value;
      if (v && !dados[x.k]) {
        status.textContent = `Confira o ${x.t}: o formato não parece certo.`;
        x.valor.focus();
        return;
      }
    }
    await api.salvar(dados);
    await api.preferencias({ email: porEmail.checked, leitura: mostrarLeitura.checked });
    if (meuLivro.value.trim() !== (c.lendo_livro || "")) {
      await api.lendo(meuLivro.value.trim());
      c.lendo_livro = meuLivro.value.trim();
    }
    if (musica.mudou()) await api.musicaTema(musica.valor());
    somEnvio();
    mudou();
    status.textContent = visivel.checked ? "Salvo. O seu card está na Ágora." : "Salvo. O seu card está guardado e ninguém vê.";
  });
  const nomear = () => (salvar.textContent = visivel.checked ? "Salvar e aparecer na Ágora" : "Salvar sem aparecer");
  visivel.addEventListener("change", nomear);
  nomear();

  let certeza = false;
  const apagar = acao({ class: "ag-link", text: "Apagar meu card e meus sinais" }, status, async (b) => {
    if (!certeza) {
      certeza = true;
      b.textContent = "Confirmar: apagar de vez";
      status.textContent = "Isso apaga o card, as fotos, os contatos, as suas respostas e todos os sinais enviados e recebidos.";
      return;
    }
    await api.apagar(Boolean(midia));
    fecharFolha();
    mudou();
  });

  const grupo = (titulo, ...filhos) => el("fieldset", { class: "ag-grupo" }, el("legend", { text: titulo }), ...filhos);
  const corpo = abrirFolha(
    "Meu Card",
    ...fotos,
    previa,
    nota(`Nome, ${midia ? "" : "foto, "}filósofo e estágio vêm do seu perfil. Todo o resto é opcional.`),
    grupo("Prática", rotulo("Área", f.area), rotulo("Trabalho ou ocupação", f.profissao), rotulo("Formação e repertório", f.formacao),
      rotulo("Posso ajudar / trocar sobre", f.posso_ajudar), rotulo("Hoje tô buscando / aprendendo", f.buscando)),
    grupo("Humano", onde.no, pergunta.no,
      el("div", { class: "ag-dupla inversa" }, rotulo("Referência", f.referencia_tipo), rotulo("Diz muito sobre mim", f.referencia)), musica.no, el("div", { class: "ag-checks", role: "group", "aria-label": "Abertura" }, aberturas)),
    grupo("Contato", explicaContato(Object.keys(NIVEIS)),
      contatos.map((x) => el("div", { class: "ag-dupla contato" }, rotulo(x.t, x.valor), el("div", { class: "ag-campo" }, x.nivel), x.retorno))),
    el("label", { class: "ag-chave" }, visivel, el("span", {}, el("strong", { text: "Aparecer na Ágora" }), el("small", { text: "Os membros com acesso aprovado passam a ver o seu card. Você pode desligar quando quiser." }))),
    linhaChave(porEmail, "Receber avisos por e-mail", "Quando puxarem um fio com você, houver Afinidade mútua ou saírem os Pares da Semana."),
    rotulo("Um livro que estou lendo (opcional)", meuLivro),
    linhaChave(mostrarLeitura, "Mostrar o que estou lendo", "Aparece o livro que você escreveu acima. Em branco, o título da sua leitura mais recente na Biblioteca. Nunca as suas anotações."),
    el("p", { class: "ag-nota" }, "A administração também vê o seu card e os contatos que não estiverem ocultos. ", el("a", { href: "privacidade.html#t-agora", text: "Privacidade" })),
    status, salvar, card ? apagar : null
  );
  corpo.addEventListener("input", pintar);
  pintar();
}

/* ---------- Caixa de Sinais ---------- */
export const abrirCaixa = () =>
  folhaCom("Caixa de Sinais", api.caixa, async (d) => {
    const vazia = !["ressonancias", "fios", "enviados", "indicacoes"].some((k) => d[k].length);
    if (modoTeste()) montarCaixa(caixaTeste(d), false);
    else montarCaixa(vazia ? caixaExemplo() : d, vazia);
    if (!vazia) {
      await api.marcarLidos().catch(() => {});
      mudou();
    }
  });

function montarCaixa(d, exemplo) {
  const status = el("p", { class: "ag-status", role: "status" });
  const item = (x, texto, ...extra) =>
    el("li", { class: `ag-sinal${x.novo ? " novo" : ""}` },
      el("button", { type: "button", class: "ag-sinal-quem", onClick: () => abrirCard(x.card_id), "aria-label": `Abrir o card de ${x.nome}` }, avatar(x.nome, x.avatar),
        el("span", {}, el("strong", { text: x.nome }), el("small", { text: lenteDe(x.lente)?.nome || "" })), x.exemplo ? selo() : null),
      el("p", { class: "ag-sinal-tipo", text: texto }), ...extra);
  const lista = (titulo, itens) => (itens.length ? bloco(titulo, el("ul", { class: "ag-sinais" }, itens)) : null);
  const responder = (x, aceitar) => async () => {
    await api.responderFio(x.id, aceitar);
    if (aceitar) somMutuo();
    mudou();
    await abrirCaixa();
  };
  abrirFolha(
    "Caixa de Sinais",
    exemplo ? nota("A sua caixa está vazia. Estes sinais são uma prévia de como ela fica, e tocar neles não envia nada.") : nota("Só você vê esta caixa."),
    status,
    lista("Fios que chegaram", d.fios.map((x) =>
      item(x, ANCORAS[x.ancora], el("blockquote", { text: x.texto }),
        x.status === "aceito"
          ? el("p", { class: "ag-mutuo", text: "Fio aceito — o canal tá aberto" })
          : el("div", { class: "ag-dupla-bt" }, acao({ class: "ag-bt", text: "Aceitar e liberar contato" }, status, responder(x, true)), acao({ class: "ag-bt-2", text: "Ignorar" }, status, responder(x, false))),
        x.status === "aceito" ? null : nota("Aceitar abre os contatos com cadeado dos dois. Ignorar é silencioso.")))),
    lista("Afinidade", d.ressonancias.map((x) => item(x, MOTIVOS[x.motivo], x.mutuo ? el("p", { class: "ag-mutuo", text: "Afinidade mútua — contato liberado" }) : null))),
    lista("Indicações para você", d.indicacoes.map((x) => item(x, x.media_meta ? nomeTipo(x.tipo) : `${nomeTipo(x.tipo)}: ${x.titulo}`, x.nota ? el("blockquote", { text: x.nota }) : null,
      x.media_meta ? AgoraMediaPlayer(x.media_meta, { titulo: x.titulo }) : null))),
    lista("Fios que você puxou", d.enviados.map((x) => item(x, `${ANCORAS[x.ancora]} · ${x.status === "aceito" ? "Aceito" : "Enviado"}`, el("blockquote", { text: x.texto }))))
  );
}
