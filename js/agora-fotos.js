// "Recortes do meu mundo": o mosaico no card aberto, a foto em tela cheia e o editor no Meu Card.
// Na lista da Ágora só entra a foto de perfil pequena; a galeria nunca aparece lá.

import { api, el, icone, mensagemErro } from "./agora-dados.js";
import { apagarArquivos, comprimir, enderecoDaFoto, enviar } from "./agora-midia.js";
import { iniciais } from "./perfil-dados.js";
import { somDesfazer, somFolha, somToqueLeve } from "./agora-sons.js";
import { dizer, fecharAvisoDe, toast } from "./agora-aviso.js";
import { mudou } from "./agora-card.js";

const MAX = 6;
const X = '<path d="M6 6l12 12M18 6 6 18"/>';
const CAMERA = '<path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z"/><circle cx="12" cy="13" r="3.4"/>';

/** <img> que chega depois: brilho de espera enquanto baixa, aviso se não vier. */
export function foto(caminho, alt) {
  const caixa = el("span", { class: "ag-foto espera" });
  const img = el("img", { alt, decoding: "async", draggable: "false", referrerpolicy: "no-referrer" });
  const falhou = () => {
    caixa.className = "ag-foto falhou";
    caixa.replaceChildren(el("span", { text: "Foto indisponível" }));
  };
  img.addEventListener("load", () => caixa.classList.remove("espera"));
  img.addEventListener("error", falhou);
  enderecoDaFoto(caminho).then((url) => (img.src = url), falhou);
  caixa.append(img);
  return caixa;
}
const nomeDaFoto = (f, i, dono) => f.caption || `Foto ${i + 1} de ${dono}`;

/* ---------- Mosaico no card aberto ---------- */
export function recortes(fotos, dono) {
  if (!fotos?.length) return null;
  const vista = fotos.slice(0, 4);
  const resto = fotos.length - vista.length;
  return el("section", { class: "ag-bloco ag-recortes" }, el("h3", { text: "Recortes do meu mundo" }),
    el("div", { class: `ag-mosaico n${vista.length}` }, vista.map((f, i) =>
      el("button", { type: "button", "aria-label": `Ampliar: ${nomeDaFoto(f, i, dono)}${resto && i === 3 ? `. Há mais ${resto}` : ""}`, onClick: () => abrirLuz(fotos, i, dono) },
        foto(f.path, ""), f.caption ? el("span", { class: "ag-foto-legenda", text: f.caption }) : null, resto && i === 3 ? el("span", { class: "ag-foto-mais", text: `+${resto}` }) : null))));
}

/* ---------- Tela cheia ---------- */
// Um segundo <dialog>, por cima da folha: o fundo já está travado por ela. O arraste é a rolagem nativa com encaixe.
export function abrirLuz(fotos, inicio, dono) {
  const varias = fotos.length > 1;
  let i = inicio;
  const conta = el("p", { class: "ag-luz-conta", "aria-live": "polite" });
  const legenda = el("p", { class: "ag-luz-legenda" });
  const trilho = el("div", { class: "ag-luz-trilho" }, fotos.map((f, k) => el("div", {}, foto(f.path, nomeDaFoto(f, k, dono)))));
  const ir = (k, suave = true) => trilho.scrollTo({ left: Math.max(0, Math.min(fotos.length - 1, k)) * trilho.clientWidth, behavior: suave && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "instant" });
  const seta = (texto, traco, passo) => el("button", { type: "button", class: `ag-luz-seta ${passo < 0 ? "antes" : "depois"}`, "aria-label": texto, onClick: () => ir(i + passo) }, icone(traco));
  const antes = varias ? seta("Foto anterior", '<path d="m15 5-7 7 7 7"/>', -1) : null;
  const depois = varias ? seta("Próxima foto", '<path d="m9 5 7 7-7 7"/>', 1) : null;
  const pintar = () => {
    conta.textContent = varias ? `${i + 1} de ${fotos.length}` : "";
    legenda.textContent = fotos[i].caption || "";
    if (!varias) return;
    const foco = document.activeElement;
    [antes.hidden, depois.hidden] = [i === 0, i === fotos.length - 1];
    if (foco?.hidden) (foco === antes ? depois : antes).focus(); // a seta que sumiu passa a vez, e o teclado continua valendo
  };
  const luz = el("dialog", { class: "ag-luz", "aria-label": `Fotos de ${dono}` },
    el("div", { class: "ag-luz-topo" }, conta, el("button", { type: "button", class: "ag-fechar", "aria-label": "Fechar foto", onClick: () => luz.close() }, icone(X))), trilho, antes, depois, legenda);
  trilho.addEventListener("scroll", () => {
    const k = Math.round(trilho.scrollLeft / trilho.clientWidth);
    if (k === i || !fotos[k]) return;
    i = k;
    pintar();
  }, { passive: true });
  luz.addEventListener("click", (e) => !e.target.closest("img,button,p") && luz.close());
  luz.addEventListener("keydown", (e) => {
    const passo = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (passo) e.preventDefault(), ir(i + passo);
  });
  const girou = new ResizeObserver(() => ir(i, false));
  luz.addEventListener("close", () => (girou.disconnect(), luz.remove(), somFolha(false)));
  document.body.append(luz);
  luz.showModal();
  somFolha(true);
  pintar();
  ir(i, false);
  girou.observe(trilho);
}
/** A foto da conta Google vem em miniatura; em tela cheia pede uma maior. */
export const abrirAvatar = (caminho, dono) => abrirLuz([{ path: caminho.replace(/=s\d+-c$/, "=s400-c") }], 0, dono);

/* ---------- Editor no Meu Card ---------- */
// Cada mudança é gravada na hora. O card continua desligado até a pessoa ligar a chave.
export function editorFotos({ perfil, card, aoMudarAvatar }) {
  return [editorAvatar(perfil, card, aoMudarAvatar), editorGaleria(card?.gallery_photos || [])];
}
const seletor = (varias, aoEscolher) => {
  const i = el("input", { type: "file", accept: "image/*", multiple: varias, hidden: true, "aria-hidden": "true", tabindex: "-1" });
  i.addEventListener("change", () => {
    const arquivos = [...i.files];
    i.value = ""; // permite escolher a mesma foto de novo
    if (arquivos.length) aoEscolher(arquivos);
  });
  return i;
};
const linhaStatus = () => el("p", { class: "ag-status", role: "status" });
const secao = (titulo, extra, ...filhos) => el("section", { class: "ag-grupo ag-fotos" }, el("div", { class: "ag-fotos-topo" }, el("h3", { text: titulo }), extra), ...filhos);
const limparDepois = (caminhos) => apagarArquivos(caminhos).catch(() => {}); // se falhar, some na próxima abertura do Meu Card

function editorAvatar(perfil, card, aoMudar) {
  let propria = card?.avatar_path || null;
  let oculta = Boolean(card?.avatar_oculto);
  const atual = () => propria || (oculta ? null : perfil.avatar);
  const status = linhaStatus();
  const roda = el("button", { type: "button", class: "ag-perfil-foto", "aria-label": "Trocar foto de perfil", onClick: () => entrada.click() });
  const trocar = el("button", { type: "button", class: "ag-bt-2", onClick: () => entrada.click() });
  const remover = el("button", { type: "button", class: "ag-bt-2", text: "Remover", onClick: () => {
    // dois toques: apagar a foto própria não tem volta
    if (remover.textContent === "Remover" && propria) {
      remover.textContent = "Confirmar";
      return void setTimeout(() => (remover.textContent = "Remover"), 3000);
    }
    remover.textContent = "Remover";
    gravar(null, true, "Foto removida.");
  } });
  const daConta = el("button", { type: "button", class: "ag-link", text: "Usar a foto da minha conta", onClick: () => gravar(null, false, "Foto da conta de volta.") });
  const entrada = seletor(false, ([arquivo]) => gravar(arquivo, false, "Foto de perfil salva."));
  const pintar = () => {
    const a = atual();
    roda.replaceChildren(a ? foto(a, "") : el("span", { class: "ag-perfil-inicial", text: iniciais(perfil.nome) }), el("span", { class: "ag-perfil-camera" }, icone(CAMERA)));
    trocar.textContent = a ? "Trocar foto" : "Adicionar foto";
    remover.hidden = !a;
    daConta.hidden = !perfil.avatar || atual() === perfil.avatar;
    aoMudar(a);
  };
  async function gravar(arquivo, ocultar, aviso) {
    const botoes = [roda, trocar, remover, daConta];
    const foco = document.activeElement;
    for (const b of botoes) b.disabled = true;
    roda.classList.add("enviando");
    status.textContent = arquivo ? "Enviando a foto…" : "";
    let novo = null;
    try {
      if (arquivo) novo = await enviar(await comprimir(arquivo, "a"), "a");
      const { antigo } = await api.salvarAvatar(novo, ocultar);
      [propria, oculta] = [novo, ocultar];
      if (antigo) limparDepois([antigo]);
      (arquivo || !ocultar ? somToqueLeve : somDesfazer)();
      dizer(status, aviso, "ok");
      mudou();
    } catch (err) {
      if (novo) limparDepois([novo]);
      dizer(status, mensagemErro(err), "erro");
    } finally {
      for (const b of botoes) b.disabled = false;
      roda.classList.remove("enviando");
      pintar();
      if (botoes.includes(foco)) (foco.hidden ? trocar : foco).focus({ preventScroll: true });
    }
  }
  pintar();
  return secao("Foto de perfil", null, el("div", { class: "ag-perfil-linha" }, roda, el("div", { class: "ag-dupla-bt" }, trocar, remover, daConta)), status, entrada);
}

function editorGaleria(inicial) {
  let fotos = inicial;
  let marcada = null; // caminho da foto selecionada
  let enviando = 0;
  const legendas = new Map(); // o que a pessoa escreveu e o banco ainda não confirmou
  const status = linhaStatus();
  const progresso = el("span", { class: "ag-conta" });
  const grade = el("div", { class: "ag-espacos" });
  const entrada = seletor(true, adicionar);

  const legenda = el("input", { type: "text", maxlength: "40", placeholder: "Minha estante de filosofia", autocomplete: "off" });
  const contagem = el("span", { class: "ag-contador", "aria-hidden": "true" });
  const mover = (texto, traco, passo) => el("button", { type: "button", class: "ag-topo-bt", "aria-label": texto, title: texto, onClick: () => reordenar(passo) }, icone(traco));
  const paraTras = mover("Mover para antes", '<path d="M19 12H5M11 6l-6 6 6 6"/>', -1);
  const paraFrente = mover("Mover para depois", '<path d="M5 12h14M13 6l6 6-6 6"/>', 1);
  const painel = el("div", { class: "ag-legenda", hidden: true },
    el("label", { class: "ag-campo" }, el("span", { class: "ag-legenda-topo" }, "Legenda da foto selecionada", contagem), legenda),
    el("div", { class: "ag-mover" }, paraTras, paraFrente, el("small", { text: "As 4 primeiras aparecem no card." })));

  const textoDe = (f) => legendas.get(f.path) ?? f.caption ?? "";
  // Uma gravação por vez, na ordem em que a pessoa mexeu.
  let fila = Promise.resolve();
  const gravar = (acao, path, extra) => {
    const passo = fila.then(() => api.galeria(acao, path, extra));
    fila = passo.catch(() => {});
    return passo;
  };

  function selecionar(path) {
    marcada = path;
    const f = fotos.find((x) => x.path === path);
    painel.hidden = !f;
    if (f) legenda.value = textoDe(f);
    pintar();
  }
  function pintar() {
    progresso.textContent = `${fotos.length} de ${MAX} fotos`;
    const pos = fotos.findIndex((f) => f.path === marcada);
    contagem.textContent = `${legenda.value.length}/40`;
    paraTras.disabled = pos <= 0;
    paraFrente.disabled = pos < 0 || pos === fotos.length - 1;
    const cheios = fotos.map((f, i) => {
      const nome = textoDe(f) || `Foto ${i + 1}`;
      return el("div", { class: `ag-espaco cheio${f.path === marcada ? " marcada" : ""}` },
        el("button", { type: "button", class: "ag-espaco-foto", "data-foto": f.path, "aria-pressed": String(f.path === marcada), "aria-label": `${nome}. Editar legenda e ordem`, onClick: () => selecionar(f.path === marcada ? null : f.path) },
          miniatura(f.path), textoDe(f) ? el("span", { class: "ag-foto-legenda", text: textoDe(f) }) : null),
        el("button", { type: "button", class: "ag-espaco-x", "aria-label": `Remover: ${nome}`, onClick: () => remover(f.path) }, icone(X)));
    });
    const chegando = Array.from({ length: enviando }, () => el("div", { class: "ag-espaco chegando", role: "img", "aria-label": "Enviando foto" }, el("span", { class: "ag-giro" })));
    const vagas = Array.from({ length: Math.max(0, MAX - fotos.length - enviando) }, (_, i) =>
      el("button", { type: "button", class: `ag-espaco vago${i ? "" : " proximo"}`, onClick: () => entrada.click() }, icone('<path d="M12 5v14M5 12h14"/>'), el("span", { text: "Adicionar foto" })));
    const comFoco = grade.contains(document.activeElement) ? document.activeElement.dataset.foto : null;
    grade.replaceChildren(...cheios, ...chegando, ...vagas);
    if (comFoco) [...grade.querySelectorAll("[data-foto]")].find((b) => b.dataset.foto === comFoco)?.focus({ preventScroll: true });
  }
  // Reaproveita a miniatura já carregada: redesenhar a grade não pisca.
  const minis = new Map();
  const miniatura = (path) => minis.get(path) || minis.set(path, foto(path, "")).get(path);

  async function adicionar(arquivos) {
    fecharAvisoDe(document.body); // conclui uma remoção pendente antes de mexer na galeria
    const vagas = MAX - fotos.length - enviando;
    const lote = arquivos.slice(0, vagas);
    const avisos = arquivos.length > vagas ? [`A galeria vai até ${MAX} fotos: ${lote.length === 1 ? "entrou só a primeira" : `entraram as ${lote.length} primeiras`}.`] : [];
    if (!lote.length) return;
    enviando += lote.length;
    status.textContent = lote.length > 1 ? `Enviando ${lote.length} fotos…` : "Enviando a foto…";
    pintar();
    // Uma de cada vez: várias fotos grandes abertas juntas derrubam a aba no iPhone.
    let entrou = 0;
    for (const arquivo of lote) {
      let path = null;
      try {
        path = await enviar(await comprimir(arquivo, "g"), "g");
        fotos = await gravar("adicionar", path);
        entrou++;
        somToqueLeve();
      } catch (err) {
        if (path) limparDepois([path]);
        avisos.push(mensagemErro(err));
      }
      enviando--;
      pintar();
    }
    if (entrou) avisos.unshift(entrou > 1 ? `${entrou} fotos salvas. Toque em uma para escrever a legenda.` : "Foto salva. Toque nela para escrever a legenda.");
    dizer(status, [...new Set(avisos)].join(" "), entrou === lote.length && arquivos.length <= vagas ? "ok" : "erro");
  }
  // Some da grade na hora; só é apagada do armazenamento depois de 4 s sem "Desfazer" (ou ao fechar a folha).
  function remover(path) {
    const posicao = fotos.findIndex((f) => f.path === path);
    const tirada = fotos[posicao];
    fotos = fotos.filter((f) => f.path !== path);
    if (pendente === path) pendente = null;
    if (marcada === path) selecionar(null);
    pintar();
    somDesfazer();
    toast("Foto removida.", {
      acao: "Desfazer",
      aoAgir: () => {
        fotos = [...fotos];
        fotos.splice(posicao, 0, tirada);
        somToqueLeve();
        pintar();
      },
      aoSair: async () => {
        try {
          await gravar("remover", path); // a lista local já está certa (pode haver outra remoção em espera)
          limparDepois([path]);
        } catch (err) {
          fotos = [...fotos];
          fotos.splice(posicao, 0, tirada);
          dizer(status, mensagemErro(err), "erro");
        }
        pintar();
      },
    });
  }
  async function reordenar(passo) {
    fecharAvisoDe(document.body);
    const path = marcada;
    const de = fotos.findIndex((f) => f.path === path);
    const para = de + passo;
    if (de < 0 || para < 0 || para >= fotos.length) return;
    const antes = fotos;
    fotos = [...fotos];
    fotos.splice(para, 0, ...fotos.splice(de, 1));
    somToqueLeve();
    pintar();
    try {
      await gravar("mover", path, { posicao: para });
    } catch (err) {
      fotos = antes;
      dizer(status, mensagemErro(err), "erro");
      pintar();
    }
  }
  let relogio = 0;
  let pendente = null; // legenda digitada que ainda não foi enviada
  const salvarLegenda = async () => {
    clearTimeout(relogio);
    const path = pendente;
    pendente = null;
    if (!path) return;
    const texto = legendas.get(path);
    try {
      const nova = await gravar("legenda", path, { legenda: texto });
      const f = fotos.find((x) => x.path === path);
      if (f) f.caption = nova.find((x) => x.path === path)?.caption ?? null;
      if (legendas.get(path) === texto) legendas.delete(path);
      dizer(status, "Legenda salva.", "ok");
    } catch (err) {
      dizer(status, mensagemErro(err), "erro");
    }
  };
  legenda.addEventListener("input", () => {
    if (pendente && pendente !== marcada) salvarLegenda();
    legendas.set(marcada, legenda.value);
    pendente = marcada;
    pintar();
    clearTimeout(relogio);
    relogio = setTimeout(salvarLegenda, 700);
  });
  legenda.addEventListener("change", salvarLegenda); // saiu do campo ou fechou: grava já

  pintar();
  return secao("Recortes do meu mundo", progresso, el("p", { class: "ag-nota", text: "Estante, trabalho, lugares ou referências (opcional)" }), grade, painel, status, entrada);
}
