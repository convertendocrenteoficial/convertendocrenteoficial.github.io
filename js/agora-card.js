// Ágora: o card do membro, a folha (modal), "Meu Card" e a Caixa de Sinais.

import { calmo, lenteDe, nomeEstagio } from "./perfil-dados.js";
import {
  ABERTURAS, ABERTURAS_CURTAS, ANCORAS, AREAS, CANAIS, FRASES, MOTIVOS, NIVEIS, REFERENCIAS, UFS,
  api, avatar, avisar, ehAdmin, el, icone, local, mensagemErro, nomeTipo, opcoes,
} from "./agora-dados.js";
import { caixaExemplo } from "./agora-exemplos.js";
import { abrirAvatar, editorFotos, recortes } from "./agora-fotos.js";
import { apagarArquivos, soltarFotos } from "./agora-midia.js";
import { comNivel2, entradaRapida } from "./agora-entrada.js";
import { somAfinidade, somDesfazer, somEnvio, somFolha, somMutuo, somToqueLeve } from "./agora-sons.js";
import { dizer, fecharAvisoDe, toast } from "./agora-aviso.js";
import { campoMusica, formIndicar } from "./agora-indicar.js";
import { AgoraMediaPlayer, pararMidia } from "./agora-player.js";

// js/agora.js atualiza só o que a ação mexeu: "sinais" (contador e Afinidade nos cards) ou, sem nada, tudo.
export const mudou = (o = "tudo") => dispatchEvent(new CustomEvent("cc-agora-mudou", { detail: o }));
export const selo = () => el("span", { class: "ag-selo-ex", text: "Exemplo" });
const nota = (texto) => el("p", { class: "ag-nota", text: texto });
const AVISOS_LIGADOS = false; // mude para true quando a função agora-notify-email e os segredos estiverem publicados

/* ---------- Folha: um único <dialog> para tudo ---------- */
let folha = null;
let voltarA = null;
let volta = null; // reabre a folha de onde a pessoa veio (Caixa de Sinais, Radar, Bloqueados)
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
  return abrirFolhaCom(titulo, null, ...conteudo);
}
/** menu: função do botão ••• no topo da folha. */
function abrirFolhaCom(titulo, menu, ...conteudo) {
  if (!folha) {
    folha = el("dialog", { class: "ag-folha", "aria-labelledby": "ag-folha-t" });
    folha.addEventListener("close", () => {
      pararMidia();
      fecharAvisoDe(folha); // conclui o que esperava o "Desfazer"
      somFolha(false);
      volta = null;
      soltarFotos();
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
    el("div", { class: "ag-folha-topo" },
      volta ? el("button", { type: "button", class: "ag-fechar ag-voltar", "aria-label": "Voltar", onClick: () => { const v = volta; volta = null; v(); } }, icone('<path d="m15 5-7 7 7 7"/>')) : null,
      el("h2", { id: "ag-folha-t", tabindex: "-1", text: titulo }),
      menu ? el("button", { type: "button", class: "ag-mais-op", "aria-label": "Mais opções", text: "•••", onClick: menu }) : null,
      el("button", { type: "button", class: "ag-fechar", "aria-label": "Fechar", onClick: fecharFolha }, icone('<path d="M6 6l12 12M18 6 6 18"/>'))),
    corpo
  );
  if (!folha.open) {
    voltarA = document.activeElement;
    travar(true);
    folha.showModal();
    somFolha(true);
  }
  folha.querySelector("h2").focus({ preventScroll: true });
  return corpo;
}
// Abre a folha já com aviso de espera e troca pelo conteúdo; se a pessoa abriu outra coisa no meio, desiste.
let pedido = 0;
async function folhaCom(titulo, buscar, montar, origem = null) {
  const meu = ++pedido;
  volta = origem;
  const corpo = abrirFolha(titulo, el("p", { class: "ag-estado", role: "status", text: "Abrindo…" }));
  try {
    const dados = await buscar();
    if (meu === pedido && corpo.isConnected) montar(dados);
  } catch (err) {
    if (meu === pedido && corpo.isConnected) corpo.replaceChildren(el("p", { class: "ag-estado", role: "alert", text: mensagemErro(err) }));
  }
}

/* ---------- Gate: sinais só com o card ligado ---------- */
let euVisivel = false;
export const definirEu = (eu) => (euVisivel = Boolean(eu?.visivel));
/** Roda `fazer` já, se o card está ligado; senão leva à ativação (ou religação) e retoma depois. */
export async function comCard(fazer) {
  if (euVisivel) return fazer();
  let d;
  try {
    d = await api.meuCard();
  } catch (err) {
    return void toast(mensagemErro(err), { tipo: "erro" });
  }
  if (!d.perfil?.anamnese) return abrirMeuCard();
  const depois = () => ((euVisivel = true), fazer());
  if (!d.card?.card_id) return entradaRapida(depois);
  if (!d.card.is_visible) return reativar(d.card, depois);
  return depois();
}

/* ---------- Card na lista: tocar no corpo abre tudo; o rodapé vai direto à ação ---------- */
const SETA = '<path d="m9 5 7 7-7 7"/>';
const ICONE = {
  afinidade: '<circle cx="9" cy="12" r="5"/><circle cx="15" cy="12" r="5"/>',
  fio: '<path d="M4 17c4 0 3-10 8-10s4 10 8 10"/>',
  indicar: '<path d="M6 4h12v16l-6-4-6 4z"/>',
};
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
    { class: "ag-card-corpo", type: soFrente ? null : "button", "aria-label": soFrente ? null : `Abrir o card de ${c.nome}${c.exemplo ? " (exemplo)" : ""}`, onClick: soFrente ? null : () => abrirCard(c.card_id) },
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
  const bt = (texto, traco, fazer) => el("button", { type: "button", onClick: fazer }, traco ? icone(traco) : null, el("span", { text: texto }));
  const agir = (qual) => (c.exemplo ? abrirAcao(c.card_id, qual) : (qual === "fio" ? comNivel2 : comCard)(() => abrirAcao(c.card_id, qual)));
  const afim = c.e_meu ? null : bt(c.meu_motivo ? "Afinidade ✓" : "Afinidade", ICONE.afinidade, () => agir("afinidade"));
  if (afim && c.meu_motivo) afim.classList.add("ativo");
  return el("article", { class: "ag-card ag-tilt", "data-card": c.card_id }, corpo,
    soFrente ? null : el("div", { class: "ag-card-acoes" },
      c.e_meu ? bt("Editar meu card", null, abrirMeuCard) : [afim, bt("Puxar fio", ICONE.fio, () => agir("fio")), bt("Indicar", ICONE.indicar, () => agir("indicar"))]));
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

// Só no canal aberto entre os dois; a pessoa edita antes de enviar.
const quebraGelo = (nome) => `?text=${encodeURIComponent(`Oi ${String(nome).trim().split(/\s+/)[0]}, vim da Ágora (Fruto) — tudo bem?`)}`;
function blocoContatos(c) {
  const { abertos, condicionais } = c.contatos;
  if (!abertos.length && !condicionais.length) return null;
  return bloco(
    "Contato",
    el("div", { class: "ag-contatos" },
      abertos.map((x) =>
        c.exemplo
          ? el("span", { class: "ag-contato", text: `${CANAIS[x.canal].t} (exemplo)` })
          : el("a", { class: "ag-contato", href: CANAIS[x.canal].link(x.valor) + (c.canal && x.canal === "whatsapp" ? quebraGelo(c.nome) : ""), target: "_blank", rel: "noopener noreferrer", text: CANAIS[x.canal].t })),
      condicionais.map((k) => el("span", { class: "ag-contato fechado" }, icone('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'), CANAIS[k].t))),
    condicionais.length ? nota("O que está com cadeado abre com Afinidade mútua ou com um fio aceito.") : null
  );
}

export function abrirCard(cardId, aviso = "", origem = null) {
  avisar("agora_open_card");
  return folhaCom("Card do membro", () => api.abrir(cardId, minhaLente), (c) => montarCard(c, aviso, origem), origem);
}
let minhaLente = null; // só para a linha de afinidade nos exemplos
export const definirMinhaLente = (slug) => (minhaLente = slug);

// Relê e redesenha o card aberto no lugar, sem piscar nem perder a rolagem.
async function atualizarCard(cardId, origem, aviso = "") {
  const corpo = folha?.querySelector(".ag-folha-corpo");
  const onde = corpo?.scrollTop || 0;
  const c = await api.abrir(cardId, minhaLente);
  if (!corpo?.isConnected) return;
  volta = origem;
  montarCard(c, aviso, origem);
  folha.querySelector(".ag-folha-corpo").scrollTop = onde;
}
function montarCard(c, aviso, origem = null) {
  const l = lenteDe(c.lente);
  const status = el("p", { class: "ag-status", role: "status", text: aviso });
  volta = origem;
  const reabrir = () => abrirCard(c.card_id, "", origem);
  const trabalho = [c.profissao || (c.area && AREAS[c.area]), local(c)].filter(Boolean).join(" • ");
  const pratica = [linha("Trabalho", [c.profissao, c.area && AREAS[c.area]].filter(Boolean).join(" · ")), linha("Formação e repertório", c.formacao),
    linha("Posso ajudar / trocar sobre", c.posso_ajudar), linha("Hoje tô buscando / aprendendo", c.buscando)].filter(Boolean);
  const humano = [linha("Onde", local(c)), linha(FRASES[c.frase_tipo], c.frase),
    linha("Um livro, música ou filme que diz muito sobre mim", c.referencia && [REFERENCIAS[c.referencia_tipo], c.referencia].filter(Boolean).join(": "))].filter(Boolean);
  const corpo = abrirFolhaCom(
    c.nome,
    c.e_meu || c.exemplo ? null : () => abrirOpcoes(c, reabrir),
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
    c.e_meu ? el("button", { type: "button", class: "ag-bt", text: "Editar meu card", onClick: abrirMeuCard }) : acoes(c, status, origem),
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
      dizer(status, "");
      try {
        await fazer(b);
      } catch (err) {
        dizer(status, mensagemErro(err), "erro");
        status.scrollIntoView({ block: "nearest" });
      } finally {
        b.disabled = false;
      }
    },
  });
  return b;
}
/* ---------- Menu ••• : encerrar canal, bloquear, denunciar ---------- */
/** alvo: { card_id, nome, canal?, mesa? }. `voltar` reabre a tela de onde o menu veio. */
export function abrirOpcoes(alvo, voltar = null) {
  const status = el("p", { class: "ag-status", role: "status" });
  // dois toques: o primeiro explica, o segundo faz
  const dois = (texto, aviso, fazer) => {
    let certeza = false;
    return acao({ class: "ag-bt-2 ag-perigo", text: texto }, status, async (b) => {
      if (certeza) return fazer();
      certeza = true;
      b.textContent = `Confirmar: ${texto.toLowerCase()}`;
      dizer(status, aviso);
    });
  };
  const feito = (r) => {
    somDesfazer();
    fecharFolha();
    mudou();
    return r;
  };
  volta = voltar;
  abrirFolha("Opções",
    el("p", { class: "ag-texto", text: alvo.nome }),
    el("div", { class: "ag-opcoes" },
      alvo.canal ? dois("Encerrar canal", "Os contatos com cadeado voltam a ficar escondidos. Contatos abertos no card continuam visíveis, e quem já viu o seu número continua com ele.", async () => {
        const r = await api.encerrarCanal(alvo.card_id);
        if (!r.ok) return dizer(status, "Não há canal aberto entre vocês.", "erro");
        feito();
        toast("Canal encerrado.");
      }) : null,
      dois("Bloquear", "Vocês deixam de se ver na Ágora: card, avisos, sinais e Pares. Dá para desfazer em Meu Card.", async () => {
        await api.bloquear(alvo.card_id);
        feito();
        toast(`${alvo.nome} bloqueado.`, { acao: "Desfazer", aoAgir: () => api.desbloquear(alvo.card_id).then(() => mudou(), (e) => toast(mensagemErro(e), { tipo: "erro" })) });
      }),
      el("button", { type: "button", class: "ag-bt-2", text: alvo.mesa ? "Denunciar aviso" : "Denunciar card", onClick: () => abrirDenuncia(alvo, () => abrirOpcoes(alvo, voltar)) })),
    status);
}
function abrirDenuncia(alvo, voltar) {
  const status = el("p", { class: "ag-status", role: "status" });
  const motivo = campoTexto(200, 3);
  volta = voltar;
  abrirFolha(alvo.mesa ? "Denunciar aviso" : "Denunciar card",
    el("p", { class: "ag-nota", text: "Só a administração lê. A pessoa não fica sabendo quem denunciou." }),
    rotulo("Motivo", motivo), contador(motivo),
    status,
    acao({ class: "ag-bt", text: "Enviar denúncia" }, status, async () => {
      if (motivo.value.trim().length < 3) return dizer(status, "Escreva o motivo em poucas palavras.", "erro");
      const r = await api.denunciar(alvo.card_id, motivo.value, alvo.mesa || null);
      if (!r.ok) return dizer(status, r.motivo === "limite" ? "Você chegou ao limite por hoje." : "Escreva o motivo em poucas palavras.", "erro");
      somEnvio();
      fecharFolha();
      toast("Denúncia enviada.");
    }));
}

/* ---------- Card desligado: um toque religa e segue o que a pessoa ia fazer ---------- */
export function reativar(card, depois) {
  const status = el("p", { class: "ag-status", role: "status" });
  abrirFolha("Ligar meu card",
    el("p", { class: "ag-texto", text: "O seu card está desligado. Para mandar sinais, os outros precisam poder ver você." }),
    status,
    acao({ class: "ag-bt", text: "Ligar e continuar" }, status, async () => {
      const campos = ["area", "profissao", "formacao", "cidade", "uf", "posso_ajudar", "buscando", "frase_tipo", "frase", "referencia_tipo", "referencia",
        "aberturas", "whatsapp", "instagram", "linkedin", "whatsapp_nivel", "instagram_nivel", "linkedin_nivel"];
      await api.salvar({ ...Object.fromEntries(campos.filter((k) => card[k] != null).map((k) => [k, card[k]])), is_visible: true });
      somEnvio();
      mudou();
      await depois();
    }),
    el("button", { type: "button", class: "ag-link", text: "Revisar o card antes", onClick: () => abrirEditorCompleto() }),
    el("p", { class: "ag-nota" }, "Membros com acesso aprovado passam a ver o seu card. ", el("a", { href: "privacidade.html#t-agora", text: "Privacidade" })));
}

function moderar(c, status) {
  return acao({ class: "ag-link", text: "Ocultar este card (moderação)" }, status, async () => {
    somDesfazer();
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
    const painel = el("div", { class: "ag-painel" });
    const pintar = () => painel.replaceChildren(...montarAcao(c, status, pintar)[qual]());
    pintar();
    abrirFolha(NOMES_ACAO[qual],
      el("div", { class: "ag-pessoa" }, avatar(c.nome, c.avatar), el("p", { text: `Para ${c.nome}` }), c.exemplo ? selo() : null),
      painel, status,
      el("button", { type: "button", class: "ag-link", text: "Ver o card completo", onClick: () => abrirCard(cardId) }));
  });
}

function acoes(c, status, origem) {
  const painel = el("div", { class: "ag-painel" });
  const abas = el("div", { class: "ag-acoes", role: "group", "aria-label": "Interagir" });
  const botoes = {};
  let aberta = null;
  const nomeDe = (qual) => (qual === "afinidade" && c.meu_motivo ? "Afinidade ✓" : NOMES_ACAO[qual]);
  const pintar = () => {
    for (const [k, b] of Object.entries(botoes)) {
      b.setAttribute("aria-expanded", String(k === aberta));
      b.textContent = nomeDe(k);
    }
    painel.replaceChildren(...(aberta ? montarAcao(c, status, pintar, origem)[aberta]() : []));
  };
  const abrir = (qual) => {
    aberta = qual;
    pintar();
    painel.scrollIntoView({ block: "nearest", behavior: calmo() ? "auto" : "smooth" });
  };
  for (const qual of ["afinidade", "fio", "indicar"]) {
    botoes[qual] = el("button", { type: "button", class: "ag-acao", "aria-expanded": "false" }, nomeDe(qual));
    botoes[qual].addEventListener("click", () => {
      pararMidia();
      dizer(status, "");
      somToqueLeve();
      if (aberta === qual) return abrir(null);
      if (c.exemplo) return abrir(qual);
      // Puxar fio pede o card completo; o resto, o card ligado. Se faltar algo, a ativação abre antes e depois volta aqui.
      (qual === "fio" ? comNivel2 : comCard)(() => (painel.isConnected ? abrir(qual) : abrirAcao(c.card_id, qual)));
    });
    abas.append(botoes[qual]);
  }
  return el("div", { class: "ag-interagir" }, abas, painel);
}

// O conteúdo de cada ação, usado pelo atalho e pelo card aberto. `pintar` redesenha o painel no lugar.
function montarAcao(c, status, pintar, origem = null) {
  const depois = c.exemplo ? " (exemplo: nada foi enviado)" : "";

  // Depois de uma Afinidade: atualiza os contatos se o canal mudou; senão, só o painel.
  async function marcar(motivo, antes) {
    const r = await api.ressoar(c.card_id, motivo);
    const virouMutuo = r.mutuo && !c.mutuo;
    const mudouCanal = Boolean(r.mutuo) !== Boolean(c.mutuo);
    c.meu_motivo = motivo;
    c.mutuo = r.mutuo;
    for (const b of document.querySelectorAll(`[data-card="${c.card_id}"] .ag-card-acoes button:first-child`)) {
      b.classList.toggle("ativo", Boolean(motivo));
      b.querySelector("span:last-child").textContent = motivo ? "Afinidade ✓" : "Afinidade";
    }
    if (!motivo) somDesfazer();
    else (virouMutuo ? somMutuo : somAfinidade)();
    mudou("sinais");
    const texto = motivo ? `Sinal guardado${depois}. Só ${c.nome} vê.` : "Sinal desfeito.";
    toast(virouMutuo ? "Afinidade mútua: contatos liberados." : texto, motivo && !antes && !c.exemplo
      ? { acao: "Desfazer", aoAgir: () => marcar(null, motivo).catch((e) => toast(mensagemErro(e), { tipo: "erro" })) }
      : {});
    const noCardAberto = status.isConnected && status.closest(".ag-folha-corpo")?.querySelector(".ag-bloco");
    if (mudouCanal && noCardAberto && !c.exemplo) return atualizarCard(c.card_id, origem);
    if (status.isConnected) pintar();
  }

  return {
    afinidade: () => [
      el("div", { class: "ag-motivos" }, Object.entries(MOTIVOS).map(([k, t]) =>
        acao({ class: "ag-chip", "aria-pressed": String(c.meu_motivo === k), text: t }, status, () => marcar(c.meu_motivo === k ? null : k, c.meu_motivo)))),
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
          if (!r.ok) return dizer(status, RESPOSTA_FIO[r.motivo], "erro");
          somEnvio();
          c.fio = "enviado";
          toast(`Fio enviado${depois}.`);
          mudou("sinais");
          pintar();
        }),
        nota("É uma nota só. Se for aceita, os contatos com cadeado dos dois se abrem."),
      ];
    },
    indicar: () => [
      formIndicar(async (tipo, titulo, porque, meta) => {
        const r = await api.indicar(c.card_id, tipo, titulo, porque, meta);
        if (r.ok) {
          somEnvio();
          toast(`Indicação enviada${depois}.`);
        }
        dizer(status, r.ok ? "" : RESPOSTA_FIO.limite, r.ok ? "" : "erro");
        return r.ok;
      }, status),
    ],
  };
}

/* ---------- Fio a partir de um aviso da Mesa ---------- */
export function abrirFio(cardId, post) {
  return folhaCom("Puxar fio", () => api.abrir(cardId, minhaLente), (c) => {
    const status = el("p", { class: "ag-status", role: "status" });
    const cabeca = el("div", { class: "ag-pessoa" }, avatar(c.nome, c.avatar), el("p", { text: `Para ${c.nome}` }));
    if (c.fio !== "nenhum") return void abrirFolha("Puxar fio", cabeca, nota(RESPOSTA_FIO[c.fio]));
    const txt = campoTexto(280, 4);
    abrirFolha("Puxar fio", cabeca, el("blockquote", { class: "ag-citado", text: post.content }), rotulo("Sua nota", txt), contador(txt),
      acao({ class: "ag-bt", text: "Enviar fio" }, status, async () => {
        if (!txt.value.trim()) return txt.focus();
        const r = await api.puxarFio(cardId, "mesa", txt.value);
        if (!r.ok) return dizer(status, RESPOSTA_FIO[r.motivo], "erro");
        somEnvio();
        mudou("sinais");
        fecharFolha();
        toast("Fio enviado.");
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
  const f = {
    area: escolha(AREAS, c.area, "Escolher"),
    profissao: texto(80, c.profissao, { autocomplete: "organization-title" }),
    formacao: texto(120, c.formacao),
    cidade: texto(80, c.cidade, { autocomplete: "address-level2" }),
    uf: escolha(Object.fromEntries(UFS.map((u) => [u, u === "EX" ? "Exterior" : u])), c.uf, "UF"),
    posso_ajudar: campoTexto(200, 2, c.posso_ajudar || ""),
    buscando: campoTexto(200, 2, c.buscando || ""),
    frase_tipo: escolha(FRASES, c.frase_tipo),
    frase: campoTexto(140, 2, c.frase || ""),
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
    const nivel = escolha(NIVEIS, c[`${k}_nivel`]);
    nivel.setAttribute("aria-label", `Quem vê o ${x.t}`);
    return { k, t: x.t, valor, nivel };
  });
  const visivel = el("input", { type: "checkbox", role: "switch" });
  visivel.checked = Boolean(c.is_visible);
  const chave = (marcada) => {
    const i = el("input", { type: "checkbox", role: "switch", onChange: () => somToqueLeve() });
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
    aberturas: aberturas.map((a) => a.querySelector("input")).filter((i) => i.checked).map((i) => i.value),
  });
  const previa = el("div", { class: "ag-previa" });
  let foto = perfil.avatar;
  const pintar = () => previa.replaceChildren(frenteDoCard({ ...perfil, avatar: foto, ...ler(), tem_musica: Boolean(musica.valor()), e_meu: true }, { soFrente: true }));
  // "midia" só vem depois da migration das fotos; sem ela, o editor fica como era.
  const fotos = midia ? editorFotos({ perfil, card, aoMudarAvatar: (a) => ((foto = a), pintar()) }) : [];
  if (midia?.orfaos.length) apagarArquivos(midia.orfaos).catch(() => {});

  const salvar = acao({ class: "ag-bt" }, status, async () => {
    const dados = { ...ler(), is_visible: visivel.checked };
    for (const x of contatos) {
      const v = x.valor.value.trim();
      dados[x.k] = v ? LIMPAR[x.k](v) : null;
      dados[`${x.k}_nivel`] = x.nivel.value;
      if (v && !dados[x.k]) {
        dizer(status, `Confira o ${x.t}: o formato não parece certo.`, "erro");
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
    const feito = visivel.checked ? "Salvo. O seu card está na Ágora." : "Salvo. O seu card está guardado e ninguém vê.";
    dizer(status, feito, "ok");
    toast(feito);
  });
  const nomear = () => (salvar.textContent = visivel.checked ? "Salvar e aparecer na Ágora" : "Salvar sem aparecer");
  visivel.addEventListener("change", nomear);
  nomear();

  let certeza = false;
  const apagar = acao({ class: "ag-link", text: "Apagar meu card e meus sinais" }, status, async (b) => {
    if (!certeza) {
      certeza = true;
      b.textContent = "Confirmar: apagar de vez";
      dizer(status, "Isso apaga o card, as fotos, os contatos, as suas respostas e todos os sinais enviados e recebidos.");
      return;
    }
    await api.apagar(Boolean(midia));
    somDesfazer();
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
    grupo("Humano", el("div", { class: "ag-dupla" }, rotulo("Cidade", f.cidade), rotulo("UF", f.uf)), rotulo("Sua frase", f.frase_tipo), f.frase,
      el("div", { class: "ag-dupla inversa" }, rotulo("Referência", f.referencia_tipo), rotulo("Diz muito sobre mim", f.referencia)), musica.no, el("div", { class: "ag-checks", role: "group", "aria-label": "Abertura" }, aberturas)),
    grupo("Contato", nota("“Canal aberto” libera depois de Afinidade mútua ou de um fio aceito."),
      contatos.map((x) => el("div", { class: "ag-dupla contato" }, rotulo(x.t, x.valor), el("div", { class: "ag-campo" }, x.nivel)))),
    el("label", { class: "ag-chave" }, visivel, el("span", {}, el("strong", { text: "Aparecer na Ágora" }), el("small", { text: "Os membros com acesso aprovado passam a ver o seu card. Você pode desligar quando quiser." }))),
    linhaChave(porEmail, "Receber avisos por e-mail", "Quando puxarem um fio com você, houver Afinidade mútua ou saírem os Pares da Semana."),
    AVISOS_LIGADOS ? null : nota("Os e-mails ainda não estão ligados. A sua escolha fica guardada."),
    rotulo("Um livro que estou lendo (opcional)", meuLivro),
    linhaChave(mostrarLeitura, "Mostrar o que estou lendo", "Aparece o livro que você escreveu acima. Em branco, o título da sua leitura mais recente na Biblioteca. Nunca as suas anotações."),
    el("p", { class: "ag-nota" }, "A administração também vê o seu card e os contatos que não estiverem ocultos. ", el("a", { href: "privacidade.html#t-agora", text: "Privacidade" })),
    status, salvar, card ? listaBloqueados() : null, card ? apagar : null
  );
  f.frase.setAttribute("aria-label", "Texto da sua frase");
  let espera = 0; // a prévia se redesenha quando a digitação dá um respiro
  corpo.addEventListener("input", () => (clearTimeout(espera), (espera = setTimeout(pintar, 200))));
  corpo.addEventListener("change", pintar);
  pintar();
}

function listaBloqueados() {
  const caixa = el("div", { class: "ag-opcoes" });
  const desenhar = () => api.bloqueados().then((l) => {
    caixa.replaceChildren(...(l?.length ? [el("p", { class: "ag-musica-t", text: "Bloqueados" }), ...l.map((b) =>
      el("div", { class: "ag-sinal-linha" }, el("span", { class: "ag-sinal-quem", text: b.nome }),
        el("button", { type: "button", class: "ag-link", text: "Desbloquear", onClick: () => api.desbloquear(b.card_id).then(() => (mudou(), desenhar()), (e) => toast(mensagemErro(e), { tipo: "erro" })) })))] : []));
  }, () => {});
  desenhar();
  return caixa;
}

/* ---------- Caixa de Sinais ---------- */
export const abrirCaixa = () =>
  folhaCom("Caixa de Sinais", api.caixa, async (d) => {
    const vazia = !["ressonancias", "fios", "enviados", "indicacoes"].some((k) => d[k].length);
    montarCaixa(vazia ? caixaExemplo() : d, vazia);
    if (!vazia) {
      await api.marcarLidos().catch(() => {});
      mudou("sinais");
    }
  });

function montarCaixa(d, exemplo) {
  const status = el("p", { class: "ag-status", role: "status" });
  const item = (x, texto, ...extra) =>
    el("li", { class: `ag-sinal${x.novo ? " novo" : ""}` },
      el("div", { class: "ag-sinal-linha" },
        el("button", { type: "button", class: "ag-sinal-quem", onClick: () => abrirCard(x.card_id, "", abrirCaixa), "aria-label": `Abrir o card de ${x.nome}` }, avatar(x.nome, x.avatar),
          el("span", {}, el("strong", { text: x.nome }), el("small", { text: lenteDe(x.lente)?.nome || "" })), x.exemplo ? selo() : null),
        exemplo ? null : el("button", { type: "button", class: "ag-mais-op", "aria-label": `Mais opções sobre ${x.nome}`, text: "•••", onClick: () => abrirOpcoes({ card_id: x.card_id, nome: x.nome, canal: x.status === "aceito" || x.mutuo }, abrirCaixa) })),
      el("p", { class: "ag-sinal-tipo", text: texto }), ...extra);
  const lista = (titulo, itens) => (itens.length ? bloco(titulo, el("ul", { class: "ag-sinais" }, itens)) : null);
  const responder = (x, aceitar) => async () => {
    await api.responderFio(x.id, aceitar);
    (aceitar ? somMutuo : somDesfazer)();
    mudou("sinais");
    await abrirCaixa();
  };
  volta = null;
  abrirFolha(
    "Caixa de Sinais",
    exemplo ? nota("A sua caixa está vazia. Estes sinais são um exemplo de como ela fica, e tocar neles não envia nada.") : nota("Só você vê esta caixa."),
    status,
    lista("Fios que chegaram", d.fios.map((x) =>
      item(x, ANCORAS[x.ancora], el("blockquote", { text: x.texto }),
        x.status === "aceito"
          ? el("p", { class: "ag-mutuo", text: "Fio aceito — o canal tá aberto" })
          : x.status === "encerrado" ? nota("Canal encerrado.")
          : el("div", { class: "ag-dupla-bt" }, acao({ class: "ag-bt", text: "Aceitar e liberar contato" }, status, responder(x, true)), acao({ class: "ag-bt-2", text: "Ignorar" }, status, responder(x, false))),
        x.status === "aceito" || x.status === "encerrado" ? null : nota("Aceitar abre os contatos com cadeado dos dois. Ignorar é silencioso.")))),
    lista("Afinidade", d.ressonancias.map((x) => item(x, MOTIVOS[x.motivo], x.mutuo ? el("p", { class: "ag-mutuo", text: "Afinidade mútua — contato liberado" }) : null))),
    lista("Indicações para você", d.indicacoes.map((x) => item(x, x.media_meta ? nomeTipo(x.tipo) : `${nomeTipo(x.tipo)}: ${x.titulo}`, x.nota ? el("blockquote", { text: x.nota }) : null,
      x.media_meta ? AgoraMediaPlayer(x.media_meta, { titulo: x.titulo }) : null))),
    lista("Fios que você puxou", d.enviados.map((x) => item(x, `${ANCORAS[x.ancora]} · ${{ aceito: "Aceito", expirado: "Expirado", encerrado: "Canal encerrado" }[x.status] || "Enviado"}`, el("blockquote", { text: x.texto }))))
  );
}
