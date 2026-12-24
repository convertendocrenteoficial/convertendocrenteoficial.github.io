// Ágora · Mesa Aberta: pedidos e ofertas que valem 7 dias.

import { lenteDe } from "./perfil-dados.js";
import { api, avatar, el, mensagemErro } from "./agora-dados.js";
import { abrirCard, abrirFio, abrirFolha, abrirOpcoes, campoTexto, contador, fecharFolha, rotulo } from "./agora-card.js";
import { comNivel2 } from "./agora-entrada.js";
import { somDesfazer, somEnvio, somNavegar } from "./agora-sons.js";
import { dizer, toast } from "./agora-aviso.js";

export const CATEGORIAS = { troca_profissional: "Troca profissional", debate: "Debate", cafe_encontro: "Café/Encontro", indicacao: "Indicação" };
const FILTROS = { "": "Todos", troca_profissional: "Troca", debate: "Debate", cafe_encontro: "Encontro", indicacao: "Indicação" };

export function criarMesa(aoContar) {
  let posts = [];
  let filtro = "";
  const lista = el("div", { class: "ag-mesa-lista" });
  const chips = el("div", { class: "ag-mesa-filtros", role: "group", "aria-label": "Categoria" },
    Object.entries(FILTROS).map(([k, t]) => el("button", { type: "button", class: "ag-chip", "aria-pressed": String(k === ""), "data-cat": k, text: t, onClick: () => filtro !== k && ((filtro = k), somNavegar(), desenhar()) })));
  const no = el("section", { class: "ag-mesa", "aria-label": "Mesa Aberta", hidden: true },
    el("p", { class: "ag-proposito", text: "Pedidos e ofertas que expiram em 7 dias." }),
    el("button", { type: "button", class: "ag-bt ag-mesa-abrir", text: "+ Abrir na mesa", onClick: () => comNivel2(publicar) }), chips, lista);

  function desenhar() {
    for (const b of chips.children) b.setAttribute("aria-pressed", String(b.dataset.cat === filtro));
    const vistos = posts.filter((p) => !filtro || p.category === filtro);
    lista.replaceChildren(...(vistos.length ? vistos.map(cartao) : [el("div", { class: "ag-vazio" },
      el("p", { class: "ag-vazio-t", text: "A mesa está livre." }), el("p", { text: "Peça ou ofereça algo: o aviso fica 7 dias." }))]));
  }
  function cartao(p) {
    const dias = Math.max(1, Math.ceil((new Date(p.expires_at) - Date.now()) / 864e5));
    let certeza = false;
    const acao = p.e_meu
      ? el("button", { type: "button", class: "ag-bt-2", text: "Encerrar aviso", onClick: async (e) => {
          const b = e.currentTarget;
          if (!certeza) return void ((certeza = true), (b.textContent = "Confirmar: encerrar"));
          b.disabled = true;
          try {
            await api.mesaEncerrar(p.id);
            somDesfazer();
            await carregar();
          } catch (err) {
            b.disabled = false;
            b.textContent = mensagemErro(err);
          }
        } })
      : el("button", { type: "button", class: "ag-bt-2", text: "Puxar Fio", onClick: () => comNivel2(() => abrirFio(p.card_id, p)) });
    return el("article", { class: "ag-aviso-mesa" },
      el("header", {},
        el("button", { type: "button", class: "ag-autor", "aria-label": `Abrir o card de ${p.nome}`, onClick: () => abrirCard(p.card_id) }, avatar(p.nome, p.avatar), el("span", { text: p.nome })),
        el("span", { class: "ag-pilula", text: lenteDe(p.lente)?.nome || "" }),
        el("span", { class: "ag-categoria", text: CATEGORIAS[p.category] })),
      el("p", { class: "ag-mesa-texto", text: p.content }),
      el("footer", {}, el("small", { text: `Expira em ${dias}d${p.city_normalized && p.cidade ? ` · ${p.cidade}/${p.uf}` : ""}` }),
        el("span", { class: "ag-pe-acoes" },
          p.e_meu ? null : el("button", { type: "button", class: "ag-mais-op", "aria-label": `Mais opções sobre o aviso de ${p.nome}`, text: "•••", onClick: () => abrirOpcoes({ card_id: p.card_id, nome: p.nome, mesa: p.id }) }),
          acao)));
  }
  function publicar() {
    const cat = el("select", {}, Object.entries(CATEGORIAS).map(([v, t]) => el("option", { value: v, text: t })));
    const txt = campoTexto(200, 4);
    const cidade = el("input", { type: "checkbox" });
    const status = el("p", { class: "ag-status", role: "status" });
    const enviar = el("button", { type: "button", class: "ag-bt", text: "Publicar", onClick: async () => {
      if (!txt.value.trim()) return txt.focus();
      enviar.disabled = true;
      try {
        const r = await api.mesaPublicar(cat.value, txt.value, cidade.checked);
        if (!r.ok) {
          dizer(status, { ja_tem: "Você já tem um aviso na mesa. Encerre o atual para abrir outro.", card_inativo: "Ligue o seu card antes.", perfil_incompleto: "Complete o seu card antes." }[r.motivo] || "Não deu para publicar.", "erro");
          return;
        }
        somEnvio();
        fecharFolha();
        toast("Aviso publicado na mesa.");
        await carregar();
      } catch (err) {
        dizer(status, mensagemErro(err), "erro");
      } finally {
        enviar.disabled = false;
      }
    } });
    abrirFolha("Abrir na mesa", rotulo("Categoria", cat), rotulo("O seu aviso", txt), contador(txt),
      el("label", { class: "ag-check" }, cidade, el("span", { text: "É sobre a minha cidade" })),
      el("p", { class: "ag-nota", text: "Expira automaticamente em 7 dias. Um aviso ativo por vez." }), status, enviar);
  }
  async function carregar() {
    try {
      posts = await api.mesa();
      desenhar();
    } catch (err) {
      posts = [];
      lista.replaceChildren(el("p", { class: "ag-estado", role: "alert", text: mensagemErro(err) }));
    }
    aoContar(posts.length);
  }
  return { no, carregar };
}
