// Lógica da página Conteúdos: Área de Membros, Guias, Análises dos Debates Temáticos e Aprovações (Admin).
// Toda renderização de dados vindos do Supabase usa textContent (evitando XSS).
// Documentos HTML interativos são isolados em <iframe sandbox="allow-scripts"> via srcdoc (sem allow-same-origin)
// ou via Signed URL quando vierem de storage_path.

import { STORAGE_BUCKET } from "./supabase-config.js";
import {
  initAuth,
  onAuthChange,
  getClient,
  getState,
  getDisplayName,
  openAuthModal,
  signOut,
  refreshProfile,
  traduzirErro,
} from "./auth.js";

const ROLE_LABEL = {
  membro: "Membro",
  debates: "Debates",
  admin: "Admin",
};

const elFaixaAuth = document.querySelector("[data-membros-barra]");
const elTabGuias = document.querySelector('[data-aba="guias"]');
const elTabDebates = document.querySelector('[data-aba="debates"]');
const elTabAdmin = document.querySelector('[data-aba="admin"]');
const elSecGuias = document.querySelector('[data-painel="guias"]');
const elSecDebates = document.querySelector('[data-painel="debates"]');
const elSecAdmin = document.querySelector('[data-painel="admin"]');
const elBoxGuias = document.querySelector("[data-lista-guias]");
const elBoxDebates = document.querySelector("[data-lista-debates]");
const elBoxAdmin = document.querySelector("[data-lista-admin]");

let abaAtiva = "guias";
let leitorEl = null;

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k === "hidden") node.hidden = Boolean(v);
    else if (k.startsWith("on") && typeof v === "function") {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else {
      node.setAttribute(k, String(v));
    }
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    node.append(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return node;
}

function iconeCadeado() {
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "26");
  svg.setAttribute("height", "26");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.setAttribute("class", "trava-icone");

  const rect = document.createElementNS(svgNS, "rect");
  rect.setAttribute("x", "5");
  rect.setAttribute("y", "11");
  rect.setAttribute("width", "14");
  rect.setAttribute("height", "10");
  rect.setAttribute("rx", "2");

  const path = document.createElementNS(svgNS, "path");
  path.setAttribute("d", "M8 11V8a4 4 0 0 1 8 0v3M12 15v2.4");

  svg.append(rect, path);
  return svg;
}

function formatarData(valor) {
  if (!valor) return "";
  const str = String(valor).trim();
  const d = /^\d{4}-\d{2}-\d{2}$/.test(str) ? new Date(str + "T12:00:00") : new Date(str);
  if (Number.isNaN(d.getTime())) return str;
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
}

function extrairHtml(item) {
  const candidatos = [
    item.conteudo_html,
    item.html,
    item.documento_html,
    item.corpo_html,
  ];
  for (const c of candidatos) {
    if (typeof c === "string" && c.trim().length > 0) return c;
  }
  if (
    typeof item.conteudo === "string" &&
    /^\s*(<!doctype\s+html|<html[\s>])/i.test(item.conteudo)
  ) {
    return item.conteudo;
  }
  return null;
}

function extrairTextoSimples(item) {
  const candidatos = [item.conteudo, item.texto, item.corpo];
  for (const c of candidatos) {
    if (
      typeof c === "string" &&
      c.trim().length > 0 &&
      !/^\s*(<!doctype\s+html|<html[\s>])/i.test(c)
    ) {
      return c.trim();
    }
  }
  return null;
}

function resolverStorage(item) {
  const raw = String(item.storage_path || "").trim();
  if (!raw) return null;
  if (item.storage_bucket) {
    return { bucket: String(item.storage_bucket).trim(), path: raw.replace(/^\/+/, "") };
  }
  const colon = raw.indexOf(":");
  if (colon > 0 && !raw.includes("://")) {
    return {
      bucket: raw.slice(0, colon).trim(),
      path: raw.slice(colon + 1).replace(/^\/+/, ""),
    };
  }
  return { bucket: STORAGE_BUCKET, path: raw.replace(/^\/+/, "") };
}

function normalizarStatus(raw) {
  const s = String(raw || "").trim().toLowerCase();
  if (s.startsWith("pend")) return "pendente";
  if (s.startsWith("aprov")) return "aprovada";
  if (s.startsWith("recus") || s.startsWith("rejeit") || s.startsWith("negad")) {
    return "recusada";
  }
  return s || "pendente";
}

function labelStatus(status) {
  if (status === "pendente") return "Solicitação pendente";
  if (status === "aprovada") return "Solicitação aprovada";
  if (status === "recusada") return "Solicitação recusada";
  return status;
}

/* ===================== LEITOR SEGURO ===================== */

function ensureLeitor() {
  if (leitorEl) return leitorEl;
  const dialog = document.createElement("dialog");
  dialog.className = "leitor-dialog";
  dialog.setAttribute("aria-labelledby", "leitor-titulo");

  const topo = el(
    "div",
    { class: "leitor-topo" },
    el("h2", { id: "leitor-titulo", class: "leitor-titulo", text: "" }),
    el("button", {
      type: "button",
      class: "leitor-fechar",
      "aria-label": "Fechar leitura",
      text: "Fechar",
      onClick: fecharLeitor,
    })
  );
  const corpo = el("div", { class: "leitor-corpo", "data-leitor-corpo": "" });
  dialog.append(topo, corpo);
  dialog.addEventListener("close", limparLeitor);
  document.body.appendChild(dialog);
  leitorEl = dialog;
  return dialog;
}

function limparLeitor() {
  if (!leitorEl) return;
  const corpo = leitorEl.querySelector("[data-leitor-corpo]");
  if (corpo) corpo.replaceChildren();
}

function fecharLeitor() {
  if (leitorEl && leitorEl.open) leitorEl.close();
  limparLeitor();
}

async function abrirItemSeguro(item) {
  const dialog = ensureLeitor();
  const tituloEl = dialog.querySelector("#leitor-titulo");
  const corpo = dialog.querySelector("[data-leitor-corpo]");
  const titulo = String(item.titulo || item.title || "Conteúdo").trim();
  tituloEl.textContent = titulo;
  corpo.replaceChildren(el("p", { class: "leitor-msg", text: "Carregando conteúdo…" }));
  if (!dialog.open) dialog.showModal();

  const html = extrairHtml(item);
  if (html) {
    // Isola a sessão do Supabase: sem allow-same-origin.
    const iframe = document.createElement("iframe");
    iframe.className = "leitor-frame";
    iframe.setAttribute("sandbox", "allow-scripts");
    iframe.setAttribute("referrerpolicy", "no-referrer");
    iframe.setAttribute("title", titulo);
    iframe.srcdoc = html;
    corpo.replaceChildren(iframe);
    return;
  }

  const storage = resolverStorage(item);
  if (storage) {
    const client = getClient();
    if (!client) {
      corpo.replaceChildren(
        el("p", { class: "leitor-msg", text: "Serviço indisponível no momento." })
      );
      return;
    }
    try {
      const { data, error } = await client.storage
        .from(storage.bucket)
        .createSignedUrl(storage.path, 300);
      if (error || !data?.signedUrl) throw error || new Error("URL indisponível.");

      const url = data.signedUrl;
      const ehHtml = /\.html?(\?|$)/i.test(storage.path);
      if (ehHtml) {
        const iframe = document.createElement("iframe");
        iframe.className = "leitor-frame";
        iframe.setAttribute("sandbox", "allow-scripts");
        iframe.setAttribute("referrerpolicy", "no-referrer");
        iframe.setAttribute("title", titulo);
        iframe.src = url;
        corpo.replaceChildren(iframe);
      } else {
        const link = el("a", {
          class: "botao",
          href: url,
          target: "_blank",
          rel: "noopener noreferrer",
          text: "Abrir arquivo em nova aba",
        });
        corpo.replaceChildren(
          el(
            "div",
            { class: "leitor-arquivo" },
            el("p", {
              text: "O link temporário de acesso foi gerado (válido por 5 minutos).",
            }),
            link
          )
        );
      }
      return;
    } catch (err) {
      corpo.replaceChildren(
        el("p", { class: "leitor-msg", text: traduzirErro(err) })
      );
      return;
    }
  }

  const texto = extrairTextoSimples(item) || String(item.resumo || item.descricao || "").trim();
  if (texto) {
    const wrap = el("article", { class: "leitor-texto" });
    for (const bloco of texto.split(/\n{2,}/)) {
      const limpo = bloco.trim();
      if (limpo) wrap.append(el("p", { text: limpo }));
    }
    corpo.replaceChildren(wrap);
  } else {
    corpo.replaceChildren(
      el("p", { class: "leitor-msg", text: "Este item ainda não possui conteúdo completo." })
    );
  }
}

/* ===================== CARTÕES E BLOCOS ===================== */

function renderCardLogin({ titulo, descricao }) {
  const { configured, configError } = getState();
  const botoes = [];
  if (configured) {
    botoes.push(
      el("button", {
        type: "button",
        class: "botao",
        text: "Entrar ou criar conta",
        onClick: () => openAuthModal("entrar"),
      })
    );
  }
  return el(
    "div",
    { class: "trava-card" },
    el("div", { class: "trava-marca" }, iconeCadeado()),
    el("h3", { text: titulo }),
    el("p", { text: configured ? descricao : configError || descricao }),
    botoes.length ? el("div", { class: "trava-acoes" }, ...botoes) : null
  );
}

function renderCardItem(item, rotuloBotao) {
  const titulo = String(item.titulo || item.title || "Sem título").trim();
  const resumo = String(item.resumo || item.descricao || item.description || "").trim();
  const categoria = String(
    item.origem || item.categoria || item.subtitulo || item.serie || ""
  ).trim();
  const metaPartes = [
    item.data_texto || formatarData(item.data || item.publicado_em || item.created_at),
    item.leitura || item.duracao,
  ].filter(Boolean);

  const temLeitura = Boolean(
    extrairHtml(item) || resolverStorage(item) || extrairTextoSimples(item)
  );

  const card = el("article", { class: "item-conteudo" });
  if (categoria) card.append(el("p", { class: "tipo", text: categoria }));
  card.append(el("h3", { text: titulo }));
  if (resumo) card.append(el("p", { text: resumo }));
  if (metaPartes.length) {
    card.append(el("p", { class: "meta", text: metaPartes.join(" · ") }));
  }
  if (temLeitura) {
    card.append(
      el("button", {
        type: "button",
        class: "link-seta btn-link-seta",
        text: rotuloBotao,
        onClick: () => abrirItemSeguro(item),
      })
    );
  }
  return card;
}

/* ===================== CARREGAMENTO DAS ABAS ===================== */

async function carregarGuias(st) {
  if (!elBoxGuias) return;
  if (st.loading) {
    elBoxGuias.replaceChildren(el("p", { class: "vazio", text: "Verificando acesso…" }));
    return;
  }
  if (!st.user) {
    elBoxGuias.replaceChildren(
      renderCardLogin({
        titulo: "Guias exclusivos para membros",
        descricao:
          "Entre na sua conta ou faça um cadastro gratuito para acessar os guias de leitura e estudo.",
      })
    );
    return;
  }

  elBoxGuias.replaceChildren(el("p", { class: "vazio", text: "Carregando guias…" }));
  const client = getClient();
  try {
    const { data, error } = await client
      .from("conteudos_guias")
      .select("*")
      .order("ordem", { ascending: true });
    if (error) throw error;
    if (!data || !data.length) {
      elBoxGuias.replaceChildren(
        el("p", { class: "vazio", text: "Nenhum guia liberado aqui ainda." })
      );
      return;
    }
    elBoxGuias.replaceChildren(...data.map((item) => renderCardItem(item, "Abrir guia")));
  } catch (err) {
    elBoxGuias.replaceChildren(
      el("p", { class: "vazio", text: traduzirErro(err) })
    );
  }
}

async function buscarMinhaSolicitacao(user) {
  const client = getClient();
  try {
    const { data, error } = await client
      .from("solicitacoes_debates")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!error) return data || null;
  } catch (_) {}

  // Fallback caso a RLS filtre automaticamente pelo usuário autenticado sem expor user_id.
  try {
    const { data } = await client
      .from("solicitacoes_debates")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return data || null;
  } catch (_) {
    return null;
  }
}

function renderCardSolicitacao(solicitacao) {
  const card = el("div", { class: "trava-card" });
  card.append(el("div", { class: "trava-marca" }, iconeCadeado()));
  card.append(el("h3", { text: "Acesso restrito aos Debates Temáticos" }));

  if (solicitacao) {
    const status = normalizarStatus(solicitacao.status);
    card.append(
      el("p", {
        class: `status-pill status-${status}`,
        text: labelStatus(status),
      })
    );
    if (status === "pendente") {
      card.append(
        el("p", {
          text: "Sua solicitação foi registrada e está aguardando análise da administração.",
        })
      );
    } else if (status === "recusada") {
      card.append(
        el("p", {
          text: "Sua solicitação de acesso aos Debates foi recusada. Se achar que houve engano, fale com a administração.",
        })
      );
    } else if (status === "aprovada") {
      card.append(
        el("p", {
          text: "Sua solicitação foi aprovada! Atualize seu acesso para liberar as análises.",
        })
      );
      card.append(
        el(
          "div",
          { class: "trava-acoes" },
          el("button", {
            type: "button",
            class: "botao",
            text: "Atualizar acesso",
            onClick: () => refreshProfile(),
          })
        )
      );
    }
    const ident = String(solicitacao.identificacao || "").trim();
    if (ident) {
      card.append(
        el("p", {
          class: "trava-meta",
          text: `Identificação enviada: ${ident}`,
        })
      );
    }
    return card;
  }

  card.append(
    el("p", {
      text: "As análises dos debates temáticos são liberadas para quem participa da comunidade Fruto. Peça liberação abaixo.",
    })
  );

  const input = el("input", {
    type: "text",
    name: "identificacao",
    maxlength: "120",
    placeholder: "Ex.: João (ou @/apelido no grupo)",
    autocomplete: "off",
  });
  const label = el(
    "label",
    { class: "trava-campo" },
    "Seu nome ou identificação no WhatsApp (opcional)",
    input
  );
  const msgEl = el("p", {
    class: "auth-status",
    role: "status",
    "aria-live": "polite",
  });
  const btn = el("button", {
    type: "submit",
    class: "botao",
    text: "Solicitar acesso aos Debates",
  });

  const form = el("form", { class: "trava-form" }, label, msgEl, btn);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    msgEl.textContent = "";
    msgEl.dataset.tipo = "";
    btn.disabled = true;
    try {
      const client = getClient();
      const ident = input.value.trim();
      const { error } = await client.rpc("solicitar_acesso_debates", {
        p_identificacao: ident || null,
      });
      if (error) throw error;
      await carregarDebates(getState());
    } catch (err) {
      msgEl.textContent = traduzirErro(err);
      msgEl.dataset.tipo = "erro";
      btn.disabled = false;
    }
  });

  card.append(form);
  return card;
}

async function consultarAnalisesDebates() {
  const client = getClient();
  let res = await client
    .from("analises_debates")
    .select("*")
    .order("ordem", { ascending: true });
  if (!res.error) return res.data || [];

  res = await client
    .from("analises_debates")
    .select("*")
    .order("created_at", { ascending: false });
  if (!res.error) return res.data || [];

  res = await client.from("analises_debates").select("*");
  if (res.error) throw res.error;
  return res.data || [];
}

async function carregarDebates(st) {
  if (!elBoxDebates) return;
  if (st.loading) {
    elBoxDebates.replaceChildren(el("p", { class: "vazio", text: "Verificando acesso…" }));
    return;
  }
  if (!st.user) {
    elBoxDebates.replaceChildren(
      renderCardLogin({
        titulo: "Entre para ver as Análises dos Debates",
        descricao:
          "Faça login ou crie sua conta para consultar ou solicitar acesso às análises dos debates temáticos.",
      })
    );
    return;
  }

  if (st.role === "membro") {
    elBoxDebates.replaceChildren(
      el("p", { class: "vazio", text: "Verificando sua solicitação…" })
    );
    const solicitacao = await buscarMinhaSolicitacao(st.user);
    elBoxDebates.replaceChildren(renderCardSolicitacao(solicitacao));
    return;
  }

  elBoxDebates.replaceChildren(el("p", { class: "vazio", text: "Carregando análises…" }));
  try {
    const data = await consultarAnalisesDebates();
    if (!data.length) {
      elBoxDebates.replaceChildren(
        el("p", { class: "vazio", text: "Nenhuma análise liberada aqui ainda." })
      );
      return;
    }
    elBoxDebates.replaceChildren(
      ...data.map((item) => renderCardItem(item, "Abrir análise"))
    );
  } catch (err) {
    elBoxDebates.replaceChildren(
      el("p", { class: "vazio", text: traduzirErro(err) })
    );
  }
}

async function carregarAdmin(st) {
  if (!elBoxAdmin || st.role !== "admin") return;
  elBoxAdmin.replaceChildren(el("p", { class: "vazio", text: "Carregando solicitações…" }));
  const client = getClient();
  try {
    const { data, error } = await client
      .from("solicitacoes_debates")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;

    const rows = data || [];
    if (!rows.length) {
      elBoxAdmin.replaceChildren(
        el("p", { class: "vazio", text: "Nenhuma solicitação registrada até o momento." })
      );
      return;
    }

    // Completa nome/e-mail a partir de public.profiles quando não vierem diretamente na linha.
    const faltandoIds = [
      ...new Set(
        rows
          .filter((r) => r.user_id && !(r.nome && r.email))
          .map((r) => r.user_id)
      ),
    ];
    const perfisPorId = new Map();
    if (faltandoIds.length) {
      const { data: perfis } = await client
        .from("profiles")
        .select("*")
        .in("id", faltandoIds);
      for (const p of perfis || []) perfisPorId.set(p.id, p);
    }

    const toolbar = el(
      "div",
      { class: "admin-topo" },
      el("p", {
        class: "admin-contagem",
        text: `${rows.length} ${rows.length === 1 ? "solicitação" : "solicitações"}`,
      }),
      el("button", {
        type: "button",
        class: "btn-secundario",
        text: "Atualizar lista",
        onClick: () => carregarAdmin(getState()),
      })
    );

    const cards = rows.map((row) => {
      const perfil = perfisPorId.get(row.user_id);
      const nome = String(
        row.nome || perfil?.nome || perfil?.full_name || "Sem nome informado"
      ).trim();
      const email = String(row.email || perfil?.email || "—").trim();
      const ident = String(row.identificacao || "").trim() || "Não informada";
      const status = normalizarStatus(row.status);
      const dataFmt = formatarData(row.created_at);

      const statusMsg = el("p", {
        class: "auth-status",
        role: "status",
        "aria-live": "polite",
      });

      const decidir = async (decisao, botoes) => {
        statusMsg.textContent = "";
        statusMsg.dataset.tipo = "";
        botoes.forEach((b) => (b.disabled = true));
        try {
          const { error: rpcErr } = await client.rpc("decidir_solicitacao_debates", {
            p_solicitacao_id: row.id,
            p_decisao: decisao,
          });
          if (rpcErr) throw rpcErr;
          await carregarAdmin(getState());
        } catch (err) {
          statusMsg.textContent = traduzirErro(err);
          statusMsg.dataset.tipo = "erro";
          botoes.forEach((b) => (b.disabled = false));
        }
      };

      const btnAprovar = el("button", {
        type: "button",
        class: "btn-admin btn-aprovar",
        text: "Aprovar",
      });
      const btnRecusar = el("button", {
        type: "button",
        class: "btn-admin btn-recusar",
        text: "Recusar",
      });
      btnAprovar.addEventListener("click", () => decidir("aprovada", [btnAprovar, btnRecusar]));
      btnRecusar.addEventListener("click", () => decidir("recusada", [btnAprovar, btnRecusar]));

      const info = el(
        "dl",
        { class: "admin-dados" },
        el("div", {}, el("dt", { text: "E-mail" }), el("dd", { text: email })),
        el("div", {}, el("dt", { text: "Identificação" }), el("dd", { text: ident })),
        dataFmt ? el("div", {}, el("dt", { text: "Enviada em" }), el("dd", { text: dataFmt })) : null
      );

      const card = el(
        "article",
        { class: "item-conteudo admin-card" },
        el(
          "div",
          { class: "admin-card-head" },
          el("h3", { text: nome }),
          el("span", {
            class: `status-pill status-${status}`,
            text:
              status === "pendente"
                ? "Pendente"
                : status === "aprovada"
                ? "Aprovada"
                : "Recusada",
          })
        ),
        info
      );

      if (status === "pendente") {
        card.append(el("div", { class: "admin-acoes" }, btnAprovar, btnRecusar));
      }
      card.append(statusMsg);
      return card;
    });

    elBoxAdmin.replaceChildren(toolbar, ...cards);
  } catch (err) {
    elBoxAdmin.replaceChildren(
      el("p", { class: "vazio", text: traduzirErro(err) })
    );
  }
}

/* ===================== BARRA DE STATUS E ABAS ===================== */

function renderBarraAuth(st) {
  if (!elFaixaAuth) return;
  if (st.loading) {
    elFaixaAuth.replaceChildren(
      el("p", { class: "membros-info", text: "Verificando sua sessão…" })
    );
    return;
  }

  if (!st.user) {
    const btnEntrar = el("button", {
      type: "button",
      class: "btn-membros",
      text: "Área de Membros / Entrar",
      onClick: () => openAuthModal("entrar"),
    });
    elFaixaAuth.replaceChildren(btnEntrar);
    return;
  }

  const nome = getDisplayName(st.user, st.profile);
  const roleLabel = ROLE_LABEL[st.role] || "Membro";
  const btnSair = el("button", {
    type: "button",
    class: "btn-secundario",
    text: "Sair",
    onClick: async () => {
      btnSair.disabled = true;
      try {
        await signOut();
      } catch (err) {
        btnSair.disabled = false;
        alert(traduzirErro(err));
      }
    },
  });

  elFaixaAuth.replaceChildren(
    el(
      "div",
      { class: "membros-logado" },
      el(
        "div",
        { class: "membros-id" },
        el("span", { class: "membros-nome", text: nome }),
        el("span", { class: "role-pill", text: roleLabel })
      ),
      btnSair
    )
  );
}

function selecionarAba(nome, { atualizarHash = true } = {}) {
  const st = getState();
  const alvo =
    nome === "admin" && st.role === "admin"
      ? "admin"
      : nome === "debates"
      ? "debates"
      : "guias";
  abaAtiva = alvo;

  const mapa = [
    ["guias", elTabGuias, elSecGuias],
    ["debates", elTabDebates, elSecDebates],
    ["admin", elTabAdmin, elSecAdmin],
  ];
  for (const [id, tab, sec] of mapa) {
    const ativo = id === alvo;
    if (tab) tab.setAttribute("aria-selected", String(ativo));
    if (sec) sec.hidden = !ativo;
  }

  if (atualizarHash && location.hash !== `#${alvo}`) {
    history.replaceState(null, "", `#${alvo}`);
  }
}

function sincronizarHashInicial() {
  const h = (location.hash || "").toLowerCase();
  if (h === "#debates") selecionarAba("debates", { atualizarHash: false });
  else if (h === "#admin") selecionarAba("admin", { atualizarHash: false });
  else if (h === "#guias" || h === "#leitura") {
    selecionarAba("guias", { atualizarHash: false });
  } else {
    selecionarAba(abaAtiva, { atualizarHash: false });
  }

  if (h === "#entrar") openAuthModal("entrar");
  else if (h === "#cadastro") openAuthModal("cadastro");
  else if (h === "#nova-senha" && getState().user) openAuthModal("nova-senha");
}

/* ===================== INICIALIZAÇÃO ===================== */

[elTabGuias, elTabDebates, elTabAdmin].forEach((tab) => {
  if (!tab) return;
  tab.addEventListener("click", () => selecionarAba(tab.dataset.aba));
});

addEventListener("hashchange", sincronizarHashInicial);

let ultimoEstadoChave = null;

onAuthChange((st) => {
  renderBarraAuth(st);
  const ehAdmin = st.role === "admin";
  if (elTabAdmin) elTabAdmin.hidden = !ehAdmin;
  if (!ehAdmin && abaAtiva === "admin") {
    selecionarAba("guias", { atualizarHash: false });
  } else {
    selecionarAba(abaAtiva, { atualizarHash: false });
  }

  const chave = `${st.loading}|${st.configured}|${st.user?.id || ""}|${st.role || ""}`;
  if (chave === ultimoEstadoChave) return;
  ultimoEstadoChave = chave;

  carregarGuias(st);
  carregarDebates(st);
  if (ehAdmin) carregarAdmin(st);
});

initAuth().then(() => {
  sincronizarHashInicial();
});
