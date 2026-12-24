// Radar Estratégico da Ágora. Só é baixado quando a conta é admin, e o banco confere de novo (agora_radar).
// Não traz contatos, texto de fio nem quem marcou quem.

import { LENTES, lenteDe } from "./perfil-dados.js";
import { AREAS, CANAIS, TIPOS_INDICACAO, api, el, local, mensagemErro, opcoes } from "./agora-dados.js";
import { abrirCard, abrirFolha } from "./agora-card.js";
import { somDesfazer } from "./agora-sons.js";
import { abrirLuz, foto } from "./agora-fotos.js";
import { radarExemplo } from "./agora-exemplos.js";
import { CATEGORIAS } from "./agora-mesa.js";

const nomeArea = (a) => AREAS[a] || "Sem área";
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : "–");

export async function abrirRadar() {
  const corpo = abrirFolha("Radar", el("p", { class: "ag-estado", role: "status", text: "Abrindo…" }));
  try {
    const d = await api.radar();
    if (corpo.isConnected) desenhar(d, false);
  } catch (err) {
    if (corpo.isConnected) corpo.replaceChildren(el("p", { class: "ag-estado", text: mensagemErro(err) }), verExemplo());
  }
}
const verExemplo = () => el("button", { type: "button", class: "ag-bt-2", text: "Ver com dados de exemplo", onClick: () => desenhar(radarExemplo(), true) });

function desenhar(d, exemplo) {
  const k = d.kpis;
  const kpi = (valor, texto) => el("div", { class: "ag-kpi" }, el("strong", { text: String(valor) }), el("span", { text: texto }));
  const areas = [...new Set(d.matriz.map((m) => m.area))].sort((a, b) => nomeArea(a).localeCompare(nomeArea(b), "pt-BR"));
  const celula = (l, a) => d.matriz.find((m) => m.lente === l && m.area === a)?.n || 0;

  const lista = el("ul", { class: "ag-demandas" });
  const busca = el("input", { type: "search", placeholder: "Buscar palavra", "aria-label": "Buscar nas demandas" });
  const tipo = el("select", { "aria-label": "Tipo" }, opcoes({ buscando: "Buscando", posso_ajudar: "Posso ajudar" }, "Tudo"));
  const area = el("select", { "aria-label": "Área" }, opcoes(AREAS, "Área"));
  const limpo = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const pintar = () => {
    const q = limpo(busca.value);
    const linhas = d.demandas.flatMap((x) => ["buscando", "posso_ajudar"].filter((t) => x[t] && (!tipo.value || tipo.value === t) && (!area.value || area.value === x.area) && (!q || limpo(x[t]).includes(q))).map((t) => ({ x, t })));
    lista.replaceChildren(...(linhas.length
      ? linhas.map(({ x, t }) => el("li", {}, el("small", { text: t === "buscando" ? "Buscando" : "Posso ajudar" }), el("p", { text: x[t] }),
          el("button", { type: "button", class: "ag-link", text: [x.nome, lenteDe(x.lente)?.nome, x.area && nomeArea(x.area), local(x)].filter(Boolean).join(" · "), onClick: () => abrirCard(x.card_id) })))
      : [el("li", { class: "ag-nota", text: "Nada com esse filtro." })]));
  };
  for (const c of [busca, tipo, area]) c.addEventListener("input", pintar);
  pintar();

  const secao = (titulo, ...f) => el("section", { class: "ag-bloco" }, el("h3", { text: titulo }), ...f);
  const status = el("p", { class: "ag-status", role: "status" });
  abrirFolha(
    "Radar",
    exemplo ? el("p", { class: "ag-mutuo", text: "Dados de exemplo. Nada aqui é real." }) : null,
    el("div", { class: "ag-kpis" }, kpi(k.cards_ativos, "cards ativos"), kpi(pct(k.cards_ativos, k.aptos), `ativaram, de ${k.aptos} aptos`), kpi(k.ressonancias, "afinidades"),
      kpi(`${k.fios_aceitos}/${k.fios_enviados}`, "fios aceitos"), kpi(k.indicacoes, "indicações")),
    exemplo ? null : secao("Quórum de Cidades (intenção presencial)", quoruns()),
    exemplo ? null : secao("Pulso da Mesa Aberta & Níveis", pulso()),
    exemplo ? null : secao("Formatos mais indicados", formatos()),
    secao("Filósofo × Área", areas.length
      ? el("div", { class: "ag-rola", tabindex: "0", role: "region", "aria-label": "Tabela de filósofos por área" }, el("table", { class: "ag-matriz" },
          el("thead", {}, el("tr", {}, el("th", { scope: "col", text: "Lente" }), areas.map((a) => el("th", { scope: "col", text: nomeArea(a) })))),
          el("tbody", {}, LENTES.map((l) => el("tr", {}, el("th", { scope: "row", text: l.nome }), areas.map((a) => (celula(l.slug, a) ? el("td", { class: "tem", text: String(celula(l.slug, a)) }) : el("td", { text: "·" }))))))))
      : el("p", { class: "ag-nota", text: "A tabela aparece quando houver cards ativos." })),
    secao("Mapa de Demandas", el("div", { class: "ag-selects" }, busca, tipo, area), lista),
    secao("Cidades abertas a encontro", d.cidades.length ? el("ol", { class: "ag-cidades" }, d.cidades.map((c) => el("li", {}, el("span", { text: local(c) }), el("strong", { text: String(c.n) })))) : el("p", { class: "ag-nota", text: "Ninguém marcou “Conhecer gente da minha cidade” ainda." })),
    exemplo ? null : secao("Denúncias", denuncias()),
    exemplo ? null : secao("Fotos dos cards", fotosDosCards()),
    d.ocultos.length
      ? secao("Ocultos pela moderação", el("ul", { class: "ag-demandas" }, d.ocultos.map((o) => el("li", {}, el("p", { text: o.nome }), el("button", {
          type: "button", class: "ag-link", text: "Reexibir",
          onClick: () => api.moderar("card", o.card_id, false).then(() => (dispatchEvent(new CustomEvent("cc-agora-mudou")), abrirRadar()), (e) => (status.textContent = mensagemErro(e))),
        })))))
      : null,
    status,
    exemplo
      ? el("button", { type: "button", class: "ag-bt-2", text: "Voltar aos dados reais", onClick: abrirRadar })
      : el("div", { class: "ag-dupla-bt" }, el("button", { type: "button", class: "ag-bt", text: "Baixar CSV", onClick: () => baixar(csv(d), "csv", "text/csv") }), el("button", { type: "button", class: "ag-bt-2", text: "Baixar JSON", onClick: () => baixar(JSON.stringify(resumo(d), null, 2), "json", "application/json") }), verExemplo())
  );
}

/* ---------- Formatos indicados ---------- */
function formatos() {
  const caixa = el("div", {}, el("p", { class: "ag-nota", text: "Abrindo…" }));
  api.formatosAdmin().then((lista) => {
    const n = Object.fromEntries(lista.map((x) => [x.tipo, x.n]));
    caixa.replaceChildren(el("ol", { class: "ag-cidades" }, Object.entries(TIPOS_INDICACAO).sort(([a], [b]) => (n[b] || 0) - (n[a] || 0))
      .map(([v, t]) => el("li", {}, el("span", { text: t }), el("strong", { text: String(n[v] || 0) })))));
  }, (err) => caixa.replaceChildren(el("p", { class: "ag-nota", text: mensagemErro(err) })));
  return caixa;
}

/* ---------- Quórum por cidade ---------- */
function quoruns() {
  const caixa = el("div", { class: "ag-quoruns" }, el("p", { class: "ag-nota", text: "Abrindo…" }));
  api.quorunsAdmin().then((cidades) => {
    caixa.replaceChildren(...(cidades.length ? cidades.map((c) =>
      el("details", { class: c.quorum_reached ? "aceso" : null },
        el("summary", {}, el("span", { text: c.city_display }), el("strong", { text: `${c.count_opt_in}/5` }), c.quorum_reached ? el("em", { text: "Quórum" }) : null,
          el("progress", { max: "5", value: String(Math.min(5, c.count_opt_in)), "aria-label": `${c.count_opt_in} de 5` })),
        el("ul", { class: "ag-demandas" }, c.membros.map((m) => el("li", {},
          el("button", { type: "button", class: "ag-link", text: [m.nome, lenteDe(m.filosofo)?.nome].filter(Boolean).join(" · "), onClick: () => abrirCard(m.card_id) }),
          el("div", { class: "ag-contatos" }, Object.entries(m.contatos).map(([k, v]) => el("a", { class: "ag-contato", href: CANAIS[k].link(v), target: "_blank", rel: "noopener noreferrer", text: CANAIS[k].t }))))))))
      : [el("p", { class: "ag-nota", text: "Ninguém marcou “Topo” ainda." })]));
  }, (err) => caixa.replaceChildren(el("p", { class: "ag-nota", text: mensagemErro(err) })));
  return caixa;
}
/* ---------- Níveis e avisos da Mesa ---------- */
function pulso() {
  const caixa = el("div", {}, el("p", { class: "ag-nota", text: "Abrindo…" }));
  const carregar = () => Promise.all([api.niveisAdmin(), api.mesa()]).then(([n, posts]) => {
    caixa.replaceChildren(
      el("div", { class: "ag-kpis" }, ...[[n.nivel1, "no Nível 1"], [n.nivel2, "no Nível 2"], [posts.length, "avisos ativos"]].map(([v, t]) => el("div", { class: "ag-kpi" }, el("strong", { text: String(v) }), el("span", { text: t })))),
      el("ul", { class: "ag-demandas" }, posts.map((p) => {
        let certeza = false;
        return el("li", {}, el("small", { text: `${CATEGORIAS[p.category]} · ${p.nome}` }), el("p", { text: p.content }),
          el("button", { type: "button", class: "ag-link", text: "Encerrar aviso", onClick: (e) => {
            if (!certeza) return void ((certeza = true), (e.currentTarget.textContent = "Confirmar: encerrar"));
            api.mesaEncerrar(p.id).then(() => (somDesfazer(), dispatchEvent(new CustomEvent("cc-agora-mudou")), carregar()), (err) => caixa.append(el("p", { class: "ag-nota", text: mensagemErro(err) })));
          } }));
      })));
  }, (err) => caixa.replaceChildren(el("p", { class: "ag-nota", text: mensagemErro(err) })));
  carregar();
  return caixa;
}

/* ---------- Fotos: só baixam quando a administração pede ---------- */
function denuncias() {
  const caixa = el("div", { class: "ag-opcoes" }, el("p", { class: "ag-nota", text: "Abrindo…" }));
  const nota = (t) => el("p", { class: "ag-nota", text: t });
  const desenhar = () => api.denunciasAdmin().then((l) => {
    caixa.replaceChildren(...(l?.length ? l.map((d) => el("div", { class: "ag-grupo" },
      el("button", { type: "button", class: "ag-link", text: `${d.alvo}${d.oculto ? " (oculto)" : ""} · por ${d.autor}`, onClick: () => abrirCard(d.card_id, "", abrirRadar) }),
      el("p", { class: "ag-texto", text: d.motivo }),
      d.trecho ? el("blockquote", { class: "ag-citado", text: d.trecho }) : null,
      el("button", { type: "button", class: "ag-bt-2", text: "Marcar como revista", onClick: () => api.resolverDenuncia(d.id).then(() => (somDesfazer(), desenhar()), (e) => caixa.append(nota(mensagemErro(e)))) }))) : [nota("Nenhuma denúncia em aberto.")]));
  }, (e) => caixa.replaceChildren(nota(mensagemErro(e))));
  desenhar();
  return caixa;
}
function fotosDosCards() {
  const caixa = el("div", { class: "ag-radar-fotos" });
  const status = el("p", { class: "ag-status", role: "status" });
  const abrir = async () => {
    status.textContent = "Abrindo…";
    try {
      const cards = await api.fotosAdmin();
      status.textContent = "";
      caixa.replaceChildren(...(cards.length ? cards.map((c) => fotosDoCard(c, status)) : [el("p", { class: "ag-nota", text: "Nenhum card ligado tem foto enviada na Ágora." })]));
    } catch (err) {
      status.textContent = mensagemErro(err);
    }
  };
  caixa.append(el("button", { type: "button", class: "ag-bt-2", text: "Ver as fotos", onClick: abrir }));
  return el("div", {}, caixa, status);
}
function fotosDoCard(c, status) {
  const todas = [...(c.avatar ? [{ path: c.avatar, caption: "Foto de perfil" }] : []), ...c.fotos];
  const item = (f, i) => {
    let certeza = false;
    const li = el("li", {},
      el("button", { type: "button", class: "ag-radar-foto", "aria-label": `Ampliar: ${f.caption || `foto ${i + 1}`} de ${c.nome}`, onClick: () => abrirLuz(todas, i, c.nome) }, foto(f.path, "")),
      el("span", { class: "ag-nota", text: f.caption || "Sem legenda" }),
      el("button", { type: "button", class: "ag-link", text: "Remover foto", onClick: async (e) => {
        const b = e.currentTarget;
        if (!certeza) {
          certeza = true;
          b.textContent = "Confirmar";
          return;
        }
        b.disabled = true;
        try {
          await api.removerFoto(c.card_id, f.path);
          status.textContent = `Foto removida do card de ${c.nome}.`;
        } catch (err) {
          // O card já pode ter ficado sem a foto e só o arquivo ter sobrado: a lista nova mostra a verdade.
          status.textContent = err?.message === "foto_apagar" ? "A foto saiu do card. O arquivo será apagado quando a pessoa abrir o Meu Card." : mensagemErro(err);
          if (err?.message !== "foto_apagar") return void (b.disabled = false);
        }
        li.remove();
        dispatchEvent(new CustomEvent("cc-agora-mudou"));
      } }));
    return li;
  };
  return el("section", {}, el("h4", { text: c.oculto ? `${c.nome} (card oculto)` : c.nome }), el("ul", {}, todas.map(item)));
}

/* ---------- Exportação ---------- */
const resumo = (d) => ({ gerado_em: new Date().toISOString(), kpis: d.kpis, matriz: d.matriz, demandas: d.demandas.map(({ card_id: _, ...x }) => x), cidades: d.cidades });
// Texto que começa com = + - @ viraria fórmula na planilha: o apóstrofo impede.
const cel = (v) => {
  const s = String(v ?? "");
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};
export function csv(d) {
  const linhas = [["secao", "item", "lente", "area", "cidade", "uf", "valor"]];
  for (const [k, v] of Object.entries(d.kpis)) linhas.push(["kpi", k, "", "", "", "", v]);
  for (const m of d.matriz) linhas.push(["matriz", "", lenteDe(m.lente)?.nome, nomeArea(m.area), "", "", m.n]);
  for (const x of d.demandas) for (const t of ["buscando", "posso_ajudar"]) if (x[t]) linhas.push([t, x.nome, lenteDe(x.lente)?.nome, x.area && nomeArea(x.area), x.cidade, x.uf, x[t]]);
  for (const c of d.cidades) linhas.push(["cidade", "", "", "", c.cidade, c.uf, c.n]);
  return "\ufeff" + linhas.map((l) => l.map(cel).join(";")).join("\r\n"); // BOM e ";": abre certo no Excel em português
}
function baixar(texto, ext, tipo) {
  const url = URL.createObjectURL(new Blob([texto], { type: `${tipo};charset=utf-8` }));
  const a = el("a", { href: url, download: `agora-radar-${new Date().toISOString().slice(0, 10)}.${ext}` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
