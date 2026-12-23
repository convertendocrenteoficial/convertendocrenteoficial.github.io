// Ágora · Mapa das Lentes & Conexões. Página: agora.html. Visual: css/agora.css.
// Só acrescenta: lê o perfil já salvo (nome, foto, lente e estágio) e não toca em Tour, Anamnese, Biblioteca, Debates nem Meu Perfil.

import { initAuth, getState } from "./auth.js";
import { botaoSom } from "./sons.js";
import { calmo, imagemLente, lenteDe, LENTES } from "./perfil-dados.js";
import { ABERTURAS, AREAS, api, avatar, avisar, ehAdmin, el, icone, mensagemErro, opcoes, semAcesso } from "./agora-dados.js";
import { abrirCaixa, abrirCard, abrirMeuCard, campoTexto, contador, definirMinhaLente, frenteDoCard, selo } from "./agora-card.js";
import { EXEMPLOS, respostasExemplo } from "./agora-exemplos.js";
import { somEnvio, somFiltro } from "./agora-sons.js";

const raiz = document.querySelector("[data-agora]");
const POR_PAGINA = 24;
const filtro = { lente: "", area: "", uf: "", cidade: "", abertura: "" };
let mapa = null;
let reais = {}; // membros reais por lente, sem filtro: onde há alguém, o exemplo sai
let cards = [];
let haMais = false;
let vez = 0; // só a última busca desenha

const estado = (texto, ...extra) => raiz.replaceChildren(el("p", { class: "ag-estado", role: "status", text: texto }), ...extra);
const daHash = () => {
  const m = location.hash.match(/^#lente=([a-z-]+)$/);
  return m && lenteDe(m[1]) ? m[1] : "";
};
const lista = (slugs) => new Intl.ListFormat("pt-BR", { type: "conjunction" }).format(slugs.map((a) => AREAS[a]).filter(Boolean));

/* ---------- Estrutura fixa ---------- */
const badge = el("span", { class: "ag-badge", hidden: true });
const btCaixa = el("button", { type: "button", class: "ag-topo-bt", onClick: abrirCaixa }, icone('<path d="M4 13l2.5-8h11L20 13v6H4z"/><path d="M4 13h5l1 2.5h4L15 13h5"/>'), el("span", { text: "Sinais" }), badge);
const btCard = el("button", { type: "button", class: "ag-topo-bt destaque", onClick: abrirMeuCard }, icone('<rect x="4" y="5" width="16" height="14" rx="2.5"/><circle cx="9" cy="11" r="2"/><path d="M6.5 16c.5-1.6 1.4-2.3 2.5-2.3s2 .7 2.5 2.3M14 10h3.5M14 13.5h3.5"/>'), el("span", { text: "Meu Card" }));
const aviso = el("div", { class: "ag-aviso", hidden: true });
const btPares = el("button", { type: "button", class: "ag-chip", text: "Meus pares", onClick: () => irPara(mapa?.eu?.lente || "") });
const btTodos = el("button", { type: "button", class: "ag-chip", text: "Todos", onClick: () => irPara("") });
const selArea = el("select", { "aria-label": "Área de atuação" }, opcoes(AREAS, "Área"));
const selLocal = el("select", { "aria-label": "Cidade ou UF" }, opcoes({}, "Cidade/UF"));
const selAbertura = el("select", { "aria-label": "Abertura" }, opcoes(ABERTURAS, "Abertura"));
const btLimpar = el("button", { type: "button", class: "ag-link", hidden: true, text: "Limpar filtros", onClick: limpar });
const painel = el("section", { class: "ag-painel-lente", "aria-live": "off" });
const tituloLista = el("h2", { class: "ag-h2" });
const grade = el("div", { class: "ag-grade" });
const btMais = el("button", { type: "button", class: "ag-bt-2 ag-mais", hidden: true, text: "Ver mais", onClick: verMais });

function limpar() {
  Object.assign(filtro, { area: "", uf: "", cidade: "", abertura: "" });
  selArea.value = selLocal.value = selAbertura.value = "";
  somFiltro();
  carregar();
}
selArea.addEventListener("change", () => ((filtro.area = selArea.value), somFiltro(), carregar()));
selAbertura.addEventListener("change", () => ((filtro.abertura = selAbertura.value), somFiltro(), carregar()));
selLocal.addEventListener("change", () => {
  [filtro.uf, filtro.cidade] = selLocal.value ? JSON.parse(selLocal.value) : ["", ""];
  somFiltro();
  carregar();
});

function montar() {
  const som = botaoSom();
  som.classList.add("ag-som");
  raiz.replaceChildren(
    el("header", { class: "ag-topo" },
      el("div", {}, el("h1", { text: "Ágora" }), el("p", { class: "ag-sub", text: "Mapa das Lentes & Conexões" })),
      el("div", { class: "ag-topo-acoes" }, som,
        ehAdmin() ? el("button", { type: "button", class: "ag-topo-bt", onClick: () => import("./agora-radar.js").then((m) => m.abrirRadar()) }, icone('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 12l6-6"/>'), el("span", { text: "Radar" })) : null,
        btCaixa, btCard)),
    aviso,
    el("div", { class: "ag-filtros" }, el("div", { class: "ag-atalhos" }, btPares, btTodos), el("div", { class: "ag-selects" }, selArea, selLocal, selAbertura), btLimpar),
    painel,
    el("section", { class: "ag-membros" }, tituloLista, grade, btMais)
  );
}

/* ---------- Navegação entre o mapa e a página do filósofo ---------- */
function irPara(lente) {
  if (lente === filtro.lente) return;
  history.pushState(null, "", lente ? `#lente=${lente}` : location.pathname);
  trocarLente(lente);
}
function trocarLente(lente) {
  filtro.lente = lente;
  somFiltro();
  if (lente) avisar("agora_filter_philosopher", lente);
  desenharPainel();
  carregar();
  if (painel.getBoundingClientRect().top < 0 || lente) painel.scrollIntoView({ block: "start", behavior: calmo() ? "auto" : "smooth" });
}
addEventListener("popstate", () => mapa && daHash() !== filtro.lente && trocarLente(daHash()));

/* ---------- Dados ---------- */
const temFiltro = () => Boolean(filtro.area || filtro.uf || filtro.abertura);
const exemplosDe = () =>
  EXEMPLOS.filter((e) => !reais[e.lente] && (!filtro.lente || e.lente === filtro.lente) && (!filtro.area || e.area === filtro.area) && (!filtro.uf || e.uf === filtro.uf) &&
    (!filtro.cidade || e.cidade === filtro.cidade) && (!filtro.abertura || e.aberturas.includes(filtro.abertura)));

async function carregar() {
  const minha = ++vez;
  raiz.classList.add("ag-carregando");
  try {
    const semFiltro = temFiltro() ? api.mapa({}) : null;
    const [m, c, geral] = await Promise.all([api.mapa(filtro), api.listar(filtro), semFiltro]);
    if (minha !== vez) return;
    mapa = m;
    reais = Object.fromEntries((geral || m).lentes.map((l) => [l.slug, l.membros]));
    receber(c, true);
    definirMinhaLente(m.eu?.lente);
    desenharTopo();
    desenharPainel();
    desenharLista();
  } catch (err) {
    if (minha !== vez) return;
    if (semAcesso(err)) estado("A Ágora abre quando o seu acesso à turma for aprovado.", el("a", { class: "ag-bt", href: "conteudos.html", text: "Ir para a Biblioteca" }));
    else if (!mapa) estado(mensagemErro(err), el("button", { type: "button", class: "ag-bt-2", text: "Tentar de novo", onClick: () => location.reload() }));
    else tituloLista.textContent = mensagemErro(err);
  } finally {
    if (minha === vez) raiz.classList.remove("ag-carregando");
  }
}
function receber(novos, doZero) {
  haMais = novos.length > POR_PAGINA;
  const pagina = novos.slice(0, POR_PAGINA);
  cards = doZero ? pagina : [...cards, ...pagina.filter((n) => !cards.some((c) => c.card_id === n.card_id))];
}
async function verMais() {
  const minha = vez;
  btMais.disabled = true;
  try {
    const novos = await api.listar(filtro, cards.length);
    if (minha !== vez) return;
    const antes = cards.length;
    receber(novos, false);
    grade.append(...cards.slice(antes).map(comOrdem));
    btMais.hidden = !haMais;
  } catch (err) {
    tituloLista.textContent = mensagemErro(err);
  } finally {
    btMais.disabled = false;
  }
}
addEventListener("cc-agora-mudou", carregar);

/* ---------- Desenho ---------- */
const comOrdem = (c, i) => {
  const n = frenteDoCard(c);
  n.style.setProperty("--i", String(Math.min(i, 11)));
  return n;
};

function desenharTopo() {
  const { eu, nao_lidos: n } = mapa;
  badge.hidden = !n;
  badge.textContent = n > 9 ? "9+" : String(n);
  btCaixa.setAttribute("aria-label", n ? `Caixa de Sinais, ${n} não lidos` : "Caixa de Sinais");
  btPares.hidden = !eu?.lente;
  btPares.setAttribute("aria-pressed", String(Boolean(filtro.lente) && filtro.lente === eu?.lente));
  btTodos.setAttribute("aria-pressed", String(!filtro.lente));
  btLimpar.hidden = !temFiltro();

  aviso.hidden = Boolean(eu?.visivel);
  if (!eu?.anamnese) aviso.replaceChildren(el("p", { text: "Você está passeando em modo leitura. Conclua a Anamnese para descobrir a sua lente e destravar o seu card." }), el("a", { class: "ag-bt", href: "anamnese.html", text: "Fazer a Anamnese" }));
  else if (!eu.visivel) aviso.replaceChildren(el("p", { text: "O seu card está desligado: você vê a Ágora, mas ninguém vê você." }), el("button", { type: "button", class: "ag-bt", text: "Ativar meu card", onClick: abrirMeuCard }));

  // Lugares que existem de verdade, mais os dos exemplos ainda na tela.
  const locais = new Map();
  for (const x of [...mapa.locais, ...EXEMPLOS.filter((e) => !reais[e.lente])]) {
    locais.set(JSON.stringify([x.uf, ""]), x.uf === "EX" ? "Exterior" : x.uf);
    if (x.cidade) locais.set(JSON.stringify([x.uf, x.cidade]), `${x.cidade}/${x.uf}`);
  }
  const atual = selLocal.value;
  if (atual && !locais.has(atual)) manterEscolhido(locais, atual);
  selLocal.replaceChildren(...opcoes(Object.fromEntries([...locais].sort((a, b) => a[0].localeCompare(b[0], "pt-BR"))), "Cidade/UF"));
  selLocal.value = atual;
}
// O filtro escolhido continua na lista mesmo que a última pessoa daquele lugar tenha saído.
function manterEscolhido(locais, valor) {
  const [uf, cidade] = JSON.parse(valor);
  locais.set(valor, cidade ? `${cidade}/${uf}` : uf);
}

const contagem = (n) => (n === 0 ? "Ninguém ainda" : n === 1 ? "1 membro" : `${n} membros`);
function censo(l) {
  if (l.censo.length) return `Mais comuns aqui: ${lista(l.censo)}`;
  const ex = !reais[l.slug] && EXEMPLOS.filter((e) => e.lente === l.slug).map((e) => e.area);
  return ex?.length ? `Exemplo: mais comum aqui, ${lista(ex)}` : "";
}

let painelDe = null; // evita redesenhar (e perder o que está sendo digitado) quando só os números mudam
function desenharPainel() {
  const info = mapa?.lentes.find((l) => l.slug === filtro.lente);
  if (!filtro.lente) {
    painelDe = null;
    painel.replaceChildren(
      el("h2", { class: "ag-h2", text: "Doze lentes" }),
      el("div", { class: "ag-lentes" }, LENTES.map((l, i) => {
        const x = mapa.lentes.find((y) => y.slug === l.slug);
        if (!x) return null;
        const minha = mapa.eu?.lente === l.slug;
        const b = el("button", { type: "button", class: `ag-lente ag-tilt${minha ? " minha" : ""}`, onClick: () => irPara(l.slug) },
          el("span", { class: "ag-lente-foto" }, el("img", { src: imagemLente(l.slug), alt: "", loading: i > 3 ? "lazy" : null, decoding: "async", draggable: "false" })),
          el("span", { class: "ag-lente-txt" }, minha ? el("span", { class: "ag-selo-meu", text: "Sua lente" }) : null, el("strong", { text: l.nome }), el("span", { class: "ag-conta", text: contagem(x.membros) }),
            el("span", { class: "ag-sintese", text: x.sintese }), censo(x) ? el("small", { text: censo(x) }) : null));
        b.style.setProperty("--i", String(i));
        return b;
      }))
    );
    return;
  }
  const chave = `${filtro.lente}|${mapa.eu?.visivel}|${mapa.eu?.lente}|${reais[filtro.lente] || 0}`;
  if (chave === painelDe || !info) return;
  painelDe = chave;
  const l = lenteDe(filtro.lente);
  const respostas = el("div", { class: "ag-respostas" });
  painel.replaceChildren(
    el("button", { type: "button", class: "ag-link ag-voltar", text: "← Todas as lentes", onClick: () => irPara("") }),
    el("div", { class: "ag-filosofo" },
      el("span", { class: "ag-lente-foto ag-tilt" }, el("img", { src: imagemLente(l.slug), alt: "", decoding: "async", draggable: "false" })),
      el("div", {}, el("h2", { text: l.nome }), el("p", { class: "ag-sub", text: l.subtitulo }), el("p", { class: "ag-porque" }, el("small", { text: "Por que essa galera caiu aqui" }), info.sintese),
        censo(info) ? el("p", { class: "ag-nota", text: censo(info) }) : null)),
    el("section", { class: "ag-pergunta" }, el("small", { text: "Pergunta da Lente" }), el("h3", { text: info.pergunta }), respostas)
  );
  desenharRespostas(respostas, l.slug);
}

async function desenharRespostas(caixa, lente) {
  let r;
  try {
    r = await api.respostas(lente);
  } catch (err) {
    caixa.replaceChildren(el("p", { class: "ag-nota", text: mensagemErro(err) }));
    return;
  }
  if (!caixa.isConnected) return;
  const minha = r.find((x) => x.e_meu);
  const todas = [...r, ...(reais[lente] ? [] : respostasExemplo(lente))];
  const status = el("p", { class: "ag-status", role: "status" });
  const itens = todas.map((x) =>
    el("li", { class: x.oculto ? "oculto" : null },
      el("p", { text: x.texto }),
      el("div", { class: "ag-resposta-pe" },
        el("button", { type: "button", class: "ag-autor", onClick: () => abrirCard(x.card_id), "aria-label": `Abrir o card de ${x.nome}` }, avatar(x.nome, x.avatar), el("span", { text: x.nome })),
        x.exemplo ? selo() : null, x.oculto ? el("span", { class: "ag-nota", text: "Oculta pela moderação" }) : null,
        ehAdmin() && !x.exemplo && !x.e_meu
          ? el("button", { type: "button", class: "ag-link", text: x.oculto ? "Reexibir" : "Ocultar", onClick: () => api.moderar("resposta", x.id, !x.oculto).then(() => desenharRespostas(caixa, lente), (e) => (status.textContent = mensagemErro(e))) })
          : null)));

  let forma = null;
  if (mapa.eu?.lente === lente && mapa.eu.visivel) {
    const txt = campoTexto(240, 3, minha?.texto || "");
    txt.setAttribute("aria-label", "Sua resposta");
    txt.placeholder = "Sua resposta, em até 240 caracteres";
    const enviar = async (texto) => {
      try {
        await api.responder(lente, texto);
        somEnvio();
        await desenharRespostas(caixa, lente);
      } catch (e) {
        status.textContent = mensagemErro(e);
      }
    };
    forma = el("form", { class: "ag-responder", onSubmit: (e) => (e.preventDefault(), txt.value.trim() ? enviar(txt.value) : txt.focus()) }, txt, contador(txt),
      el("div", { class: "ag-dupla-bt" }, el("button", { class: "ag-bt", text: minha ? "Salvar resposta" : "Publicar resposta" }), minha ? el("button", { type: "button", class: "ag-bt-2", text: "Apagar", onClick: () => enviar("") }) : null));
  } else if (mapa.eu?.lente === lente && mapa.eu.anamnese) {
    forma = el("p", { class: "ag-nota" }, "Ative o seu card para responder. ", el("button", { type: "button", class: "ag-link", text: "Ativar meu card", onClick: abrirMeuCard }));
  }
  caixa.replaceChildren(...[forma, status, itens.length ? el("ul", {}, itens) : el("p", { class: "ag-nota", text: "Ninguém respondeu ainda." })].filter(Boolean));
}

function desenharLista() {
  const ex = haMais ? [] : exemplosDe();
  const l = lenteDe(filtro.lente);
  tituloLista.textContent = l ? `Quem vê por ${l.nome}` : "Quem está na Ágora";
  btMais.hidden = !haMais;
  if (cards.length || ex.length) {
    grade.replaceChildren(...[...cards, ...ex].map(comOrdem));
    return;
  }
  const possoAqui = !mapa.eu?.visivel && (!l || mapa.eu?.lente === l.slug);
  grade.replaceChildren(
    el("div", { class: "ag-vazio" },
      el("p", { class: "ag-vazio-t", text: temFiltro() ? "Ainda não há ninguém com esse recorte." : "Este lugar da praça ainda está livre." }),
      el("p", { text: possoAqui ? "Alguém precisa chegar primeiro. Pode ser você." : "Quando alguém chegar, aparece aqui." }),
      temFiltro() ? el("button", { type: "button", class: "ag-bt-2", text: "Limpar filtros", onClick: limpar }) : possoAqui ? el("button", { type: "button", class: "ag-bt", text: "Ativar meu card", onClick: abrirMeuCard }) : null)
  );
}

/* ---------- Inclinação 3D: segue o mouse; no toque, só enquanto o dedo está parado no card ---------- */
if (!calmo()) {
  let alvo = null;
  const soltar = () => {
    if (alvo) for (const p of ["--rx", "--ry", "--mx", "--my"]) alvo.style.removeProperty(p);
    alvo = null;
  };
  const mover = (e) => {
    const t = e.target.closest?.(".ag-tilt") || null;
    if (t !== alvo) soltar();
    if (!t) return;
    alvo = t;
    const r = t.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    t.style.setProperty("--ry", `${((x - 0.5) * 9).toFixed(2)}deg`);
    t.style.setProperty("--rx", `${((0.5 - y) * 7).toFixed(2)}deg`);
    t.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
    t.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
  };
  raiz.addEventListener("pointermove", mover, { passive: true });
  raiz.addEventListener("pointerdown", mover, { passive: true });
  raiz.addEventListener("pointerleave", soltar);
  for (const ev of ["pointerup", "pointercancel"]) addEventListener(ev, (e) => e.pointerType !== "mouse" && soltar(), { passive: true });
}

/* ---------- Início ---------- */
(async () => {
  await initAuth();
  const st = getState();
  if (!st.configured) return estado(st.configError || "Área de Membros indisponível no momento.");
  if (!st.user) return location.replace("conteudos.html#entrar");
  montar();
  filtro.lente = daHash();
  avisar("agora_view");
  await carregar();
})();
