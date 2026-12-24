// Ágora: campo "Cidade / UF" com busca na lista de municípios do IBGE e "Moro no exterior".
// Quem está fora do Brasil é guardado com uf "EX" e cidade "Cidade, País".

import { UFS, el } from "./agora-dados.js";

const CAPITAIS = new Set(["Rio Branco/AC", "Maceió/AL", "Macapá/AP", "Manaus/AM", "Salvador/BA", "Fortaleza/CE", "Brasília/DF", "Vitória/ES", "Goiânia/GO",
  "São Luís/MA", "Cuiabá/MT", "Campo Grande/MS", "Belo Horizonte/MG", "Belém/PA", "João Pessoa/PB", "Curitiba/PR", "Recife/PE", "Teresina/PI", "Rio de Janeiro/RJ",
  "Natal/RN", "Porto Alegre/RS", "Porto Velho/RO", "Boa Vista/RR", "Florianópolis/SC", "São Paulo/SP", "Aracaju/SE", "Palmas/TO"]);
const MAX = 8;
const ESCOLHA = "Escolha uma cidade da lista ou toque em “Moro no exterior”.";

/** Sem acento, em minúsculas, sem apóstrofo; o resto vira espaço: "Olho-d'Água" → "olho dagua". */
export const simples = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f'’]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const junto = (t) => t.replaceAll(" ", "");

/** "Brasília/DF", "Brasília - DF" ou "Brasília, DF". null = não entendi. */
export function lerCidade(v) {
  const m = String(v || "").trim().match(/^(.*?)\s*[/,–-]\s*([A-Za-z]{2})$/);
  const uf = m?.[2].toUpperCase();
  return m && m[1] && UFS.includes(uf) && uf !== "EX" ? { cidade: m[1], uf } : null;
}

// Um pedido só por visita. Se falhar, a próxima tela tenta de novo.
let pedido = null;
export function carregarCidades() {
  pedido ||= fetch("assets/cidades-br.json")
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error("cidades"))))
    .then((porUf) => Object.entries(porUf).flatMap(([uf, nomes]) => nomes.map((cidade) => {
      const texto = `${cidade}/${uf}`;
      const s = simples(cidade);
      return { cidade, uf, texto, s, j: junto(s), capital: CAPITAIS.has(texto) };
    })))
    .catch((err) => {
      pedido = null;
      throw err;
    });
  return pedido;
}

/** Primeiro o nome igual, depois o que começa pelo texto, a palavra do meio que começa por ele e, por fim, qualquer trecho. */
export function buscarCidades(lista, digitado) {
  const q = simples(digitado);
  if (junto(q).length < 2) return [];
  const partes = q.split(" ");
  const uf = partes.length > 1 && UFS.includes(partes.at(-1).toUpperCase()) ? partes.at(-1).toUpperCase() : null;
  const semUf = uf && junto(partes.slice(0, -1).join(" "));
  const j = junto(q);
  const nota = (c) => {
    if (uf && c.uf === uf && c.j.startsWith(semUf)) return c.j === semUf ? 0 : 1;
    if (c.j === j) return 0;
    if (c.j.startsWith(j)) return 1;
    if (c.s.includes(` ${q}`)) return 2;
    return c.j.includes(j) ? 3 : 9;
  };
  return lista.map((c) => ({ c, n: nota(c) })).filter((x) => x.n < 9)
    .sort((a, b) => a.n - b.n || b.c.capital - a.c.capital || a.c.s.localeCompare(b.c.s) || a.c.uf.localeCompare(b.c.uf))
    .slice(0, MAX).map((x) => x.c);
}

let vez = 0;

/**
 * no: o que vai para a tela. ler(): { cidade, uf } (nulos se vazio) ou null se o texto não virou uma cidade.
 * recusar(): mostra o aviso e leva o foco ao campo. Cada escolha dispara "input" em `no`.
 */
export function campoCidade({ cidade = "", uf = "" } = {}) {
  const id = `ag-cidade-${++vez}`;
  let lista = null;
  let semLista = false;
  let fora = uf === "EX";
  let escolhida = !fora && cidade && uf ? { cidade, uf } : null;
  let achadas = [];
  let ativa = -1;
  let espera = 0;

  const linha = (max, extra) => el("input", { type: "text", maxlength: String(max), autocomplete: "off", autocorrect: "off", spellcheck: "false", ...extra });
  const busca = linha(90, { id, role: "combobox", "aria-autocomplete": "list", "aria-expanded": "false", "aria-controls": `${id}-l`, "aria-describedby": `${id}-a`, placeholder: "Brasília/DF" });
  const opcoes = el("ul", { id: `${id}-l`, class: "ag-cidade-lista", role: "listbox", "aria-label": "Cidades", hidden: true });
  const aviso = el("p", { id: `${id}-a`, class: "ag-status", role: "status" });
  const corte = fora ? cidade.lastIndexOf(", ") : -1;
  const foraCidade = linha(40);
  const foraPais = linha(36);
  foraCidade.value = fora ? (corte > 0 ? cidade.slice(0, corte) : cidade) : "";
  foraPais.value = corte > 0 ? cidade.slice(corte + 2) : "";
  busca.value = fora ? "" : [cidade, uf].filter(Boolean).join("/");

  const trocar = el("button", { type: "button", class: "ag-link" });
  const rotuloBusca = el("label", { for: id, text: "Cidade / UF" });
  const noBrasil = el("div", { class: "ag-campo" }, rotuloBusca, busca, opcoes);
  const noExterior = el("div", { class: "ag-cidade-fora" },
    el("label", { class: "ag-campo" }, el("span", { text: "Cidade" }), foraCidade),
    el("label", { class: "ag-campo" }, el("span", { text: "País" }), foraPais));
  const no = el("div", { class: "ag-cidade" }, noBrasil, noExterior, aviso, trocar);

  const avisarMudanca = () => no.dispatchEvent(new Event("input", { bubbles: true }));
  const recolher = () => {
    opcoes.hidden = true;
    ativa = -1;
    busca.setAttribute("aria-expanded", "false");
    busca.removeAttribute("aria-activedescendant");
  };
  const mostrarLado = () => {
    noBrasil.hidden = fora;
    noExterior.hidden = !fora;
    trocar.textContent = fora ? "Moro no Brasil" : "Moro no exterior";
  };
  function escolher(c) {
    escolhida = { cidade: c.cidade, uf: c.uf };
    busca.value = c.texto;
    aviso.textContent = "";
    recolher();
    avisarMudanca();
  }
  function marcar(i) {
    ativa = i;
    [...opcoes.children].forEach((li, k) => li.setAttribute("aria-selected", String(k === i)));
    const li = opcoes.children[i];
    busca.setAttribute("aria-activedescendant", li.id);
    li.scrollIntoView({ block: "nearest" });
  }
  function procurar() {
    if (escolhida || junto(simples(busca.value)).length < 2) return recolher();
    if (!lista) {
      if (!semLista) aviso.textContent = "Abrindo a lista de cidades…";
      return;
    }
    achadas = buscarCidades(lista, busca.value);
    aviso.textContent = achadas.length ? "" : `Nenhuma cidade com esse nome. ${ESCOLHA}`;
    if (!achadas.length) return recolher();
    const abrindo = opcoes.hidden;
    ativa = -1;
    busca.removeAttribute("aria-activedescendant");
    opcoes.replaceChildren(...achadas.map((c, i) => el("li", { id: `${id}-${i}`, role: "option", "aria-selected": "false", onClick: () => escolher(c) }, el("span", { text: c.cidade }), el("small", { text: c.uf }))));
    opcoes.scrollTop = 0;
    opcoes.hidden = false;
    busca.setAttribute("aria-expanded", "true");
    // No celular o teclado cobre metade da tela: o campo sobe para as sugestões caberem.
    if (abrindo && matchMedia("(pointer:coarse)").matches) no.scrollIntoView({ block: "start" });
  }
  // Digitou o nome certo e não tocou na sugestão: vale, se só existe uma cidade assim.
  function conferir() {
    if (fora || escolhida || !busca.value.trim() || !lista) return;
    const iguais = buscarCidades(lista, busca.value).filter((c) => [c.s, simples(c.texto)].includes(simples(busca.value)));
    if (iguais.length === 1) escolher(iguais[0]);
  }

  // O toque numa sugestão ou no link não pode tirar o foco do campo antes do clique.
  for (const n of [opcoes, trocar]) n.addEventListener("mousedown", (e) => e.preventDefault());
  busca.addEventListener("input", () => {
    escolhida = null;
    aviso.textContent = "";
    procurar();
  });
  busca.addEventListener("focus", () => {
    clearTimeout(espera);
    procurar();
  });
  // A espera deixa o clique em "Salvar" acontecer antes de a tela mudar de altura.
  busca.addEventListener("blur", () => {
    espera = setTimeout(() => {
      conferir();
      recolher();
      if (!fora && !escolhida && busca.value.trim() && !semLista) aviso.textContent = ESCOLHA;
    }, 200);
  });
  busca.addEventListener("keydown", (e) => {
    if (opcoes.hidden || e.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = achadas.length;
      marcar(e.key === "ArrowDown" ? (ativa + 1) % n : (ativa <= 0 ? n : ativa) - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      escolher(achadas[Math.max(0, ativa)]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      recolher();
    }
  });
  trocar.addEventListener("click", () => {
    clearTimeout(espera);
    fora = !fora;
    aviso.textContent = "";
    recolher();
    mostrarLado();
    (fora ? foraCidade : busca).focus();
    avisarMudanca();
  });

  mostrarLado();
  carregarCidades().then((l) => {
    lista = l;
    // Cidade guardada antes da lista ("brasilia"): passa a ter o nome oficial.
    const oficial = escolhida && l.find((c) => c.uf === escolhida.uf && c.s === simples(escolhida.cidade));
    if (oficial && oficial.cidade !== escolhida.cidade) escolher(oficial);
    if (document.activeElement === busca && !escolhida) procurar();
  }, () => {
    // Sem a lista, vale o que for escrito como Cidade/UF: ninguém fica preso na entrada.
    semLista = true;
    if (!escolhida && !fora) aviso.textContent = "A lista de cidades não abriu. Escreva como Cidade/UF. Ex.: Brasília/DF.";
  });

  return {
    no,
    ler() {
      if (fora) {
        const [c, p] = [foraCidade.value.trim(), foraPais.value.trim()];
        return !c && !p ? { cidade: null, uf: null } : c && p ? { cidade: `${c}, ${p}`, uf: "EX" } : null;
      }
      conferir();
      if (escolhida) return { ...escolhida };
      return busca.value.trim() ? (semLista ? lerCidade(busca.value) : null) : { cidade: null, uf: null };
    },
    recusar() {
      aviso.textContent = fora ? "Escreva a cidade e o país." : semLista ? "Escreva como Cidade/UF. Ex.: Brasília/DF." : ESCOLHA;
      (!fora ? busca : foraCidade.value.trim() ? foraPais : foraCidade).focus();
    },
  };
}
