/*! Sócrates × Trasímaco · ensaio jogável · Iniciativa @convertendocrente · Comunidade Fruto
 *
 *  COMO USAR
 *  Coloque a tag onde o jogo deve aparecer e carregue este arquivo uma vez na página:
 *    <jogo-socrates></jogo-socrates>
 *    <script src="jogo-socrates.js" defer></script>
 *  O jogo fica centralizado (até 1040 px de largura) e acompanha a rolagem da página, sem rolagem própria;
 *  a barra de etapas fica presa no topo da tela enquanto o jogo está à vista. Só monta quando o visitante
 *  chega perto dele. Uma instância por página.
 *
 *  ATRIBUTOS (todos opcionais)
 *    perfil="@convertendocrente"      assinatura do card de Stories e do rodapé do jogo
 *    comunidade="Comunidade Fruto"    nome da comunidade nos textos
 *    logo="marca-480.webp"            logo do card de Stories (padrão: o arquivo ao lado deste)
 *    link-comunidade="o-fruto.html"   botão "Conhecer a comunidade" do fechamento (padrão: o arquivo ao lado deste)
 *    altura="janela"                  em vez de acompanhar a página, vira uma janela da altura da tela com
 *                                     rolagem própria (no celular, rolagem dentro de rolagem prende o dedo)
 *
 *  VISUAL
 *  Cores, fontes e raios vêm das variáveis do style.css do site (--preto, --grafite, --grafite-2, --texto,
 *  --texto-2, --linha, --linha-2, --vermelho, --vermelho-claro, --f-titulo, --f-texto, --raio, --pilula,
 *  --sombra, --grao). Ajustes só do jogo: --jogo-investiga, --jogo-ataque, --jogo-ruido, --jogo-largura e
 *  --jogo-altura (esta só com altura="janela"). O estilo do jogo fica isolado (Shadow DOM): não mexe no site,
 *  e o site não quebra o jogo.
 *
 *  SOM
 *  Som 3D gerado na hora (Web Audio), sem arquivos. No iPhone, o jogo pede o modo de áudio "playback"
 *  (navigator.audioSession) para tocar mesmo com a chave do silencioso ligada.
 *
 *  PRIVACIDADE
 *  Tudo roda no aparelho de quem joga; nada é enviado. O progresso fica só no navegador (localStorage,
 *  chaves stx.*). Os perfis do comentário simulado do Prólogo (@perfil_17 e outros) são fictícios.
 */
(() => {
'use strict';
/* ===================== ESTILO DO JOGO (isolado no Shadow DOM) ===================== */
const CSS = String.raw`/* ============ HOSPEDEIRO (o elemento <jogo-socrates> na página) ============ */
/* Padrão: o jogo acompanha a rolagem da página (nada de rolagem dentro de rolagem, que prende o dedo
   de quem só quer passar), com a barra de etapas presa no topo enquanto ele está na tela.
   Com altura="janela", vira uma janela da altura da tela com rolagem própria. */ :host{display:block;position:relative;width:100%;max-width:var(--jogo-largura,1040px);margin-inline:auto;
  color-scheme:dark;contain:style;text-align:left;
  font:400 16px/1.6 var(--f-texto,"Inter",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif)}
:host([altura="janela"]){contain:layout style;height:clamp(520px,calc(100vh - 104px),820px);height:var(--jogo-altura,clamp(520px,calc(100svh - 104px),820px))} @media (min-width:760px){:host([altura="janela"]){height:clamp(600px,calc(100vh - 64px),860px);height:var(--jogo-altura,clamp(600px,calc(100svh - 64px),860px))}} :host([hidden]){display:none}
/* ============ TOKENS: lê as variáveis do site, com valores de reserva ============ */
.stx{
  --bg:var(--preto,#0B0B0B); --win:var(--grafite,#151515); --surface:var(--grafite-2,#1D1D1D); --surface-2:#242424;
  --text:var(--texto,#F3F1EF); --text-2:var(--texto-2,#B3AEAA); --line:var(--linha,#2B2B2B); --line-2:var(--linha-2,#3A3A3A);
  --blue:var(--jogo-investiga,#60A5FA); --blue-soft:#132033;
  --red:var(--jogo-ataque,var(--vermelho-claro,#F4515C)); --red-soft:#2B0F12; --red-deep:var(--vermelho,#940008); --red-live:var(--vermelho-vivo,#B0000F);
  --amber:var(--jogo-ruido,#F59E0B); --amber-soft:#2A1E0C;
  --marble:#E6E1DB; --marble-2:#B9B0A7; --ink:#0B0B0B; --eye:#FAF8F5; --mouth:#1D1D1D; --bust-line:#0B0B0B;
  --t-cc:var(--blue); --t-ck:#2DD4BF; --t-gr:#A78BFA; --t-dt:#4ADE80; --t-ac:#EAD7B4; --t-rd:#A8A29E; --t-ad:var(--red);
  --inv-bg:var(--texto,#F3F1EF); --inv-text:var(--preto,#0B0B0B);
  --f-head:var(--f-titulo,"Bodoni Moda","Bodoni 72",Didot,Georgia,serif);
  --f-body:var(--f-texto,"Inter",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif);
  --r:var(--raio,14px); --r-s:10px; --pill:var(--pilula,999px);
  position:relative;isolation:isolate;display:flex;flex-direction:column;overflow:visible;overflow:clip;
  background:var(--win);color:var(--text);border:1px solid var(--line);border-radius:var(--r);
  box-shadow:var(--sombra,inset 0 1px 0 rgba(255,255,255,.04),0 14px 34px rgba(0,0,0,.35));
  font:400 16px/1.6 var(--f-body);-webkit-font-smoothing:antialiased;
  container:stx / inline-size;
}
.stx::after{content:"";position:absolute;inset:0;z-index:-1;background-image:var(--grao,none);opacity:.035;pointer-events:none} .t-cc{--tc:var(--t-cc)}.t-ck{--tc:var(--t-ck)}.t-ad{--tc:var(--t-ad)}.t-ac{--tc:var(--t-ac)} .t-gr{--tc:var(--t-gr)}.t-dt{--tc:var(--t-dt)}.t-rd{--tc:var(--t-rd)}
/* ============ BASE (só dentro do módulo) ============ */ *,*::before,*::after{box-sizing:border-box} h3,h4,h5{font-family:var(--f-head);font-weight:700;letter-spacing:-.01em;line-height:1.1;margin:0;color:var(--text);text-wrap:balance}
p{margin:0 0 1em}
b,strong{font-weight:600}
em{font-style:italic}
a{color:var(--red)}
button{font:inherit;color:inherit}
:focus-visible{outline:3px solid var(--red);outline-offset:3px;border-radius:6px}.num,.mono{font-variant-numeric:tabular-nums} .serif{font-family:var(--f-head);font-style:italic;font-weight:400} .muted{color:var(--text-2)} .blue{color:var(--blue)}.red{color:var(--red)}.amber{color:var(--amber)} .sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
/* ============ BARRA DO MÓDULO (não é fixa sobre o site) ============ */ .stx-bar{flex:none;position:sticky;top:0;z-index:6;display:flex;align-items:center;gap:10px;padding:10px 14px;background:var(--win);border-bottom:1px solid var(--line);border-radius:var(--r) var(--r) 0 0}
:host([altura="janela"]) .stx{height:100%;overflow:hidden} :host([altura="janela"]) .stx-bar{position:relative;border-radius:0} .brand{display:flex;align-items:center;background:none;border:0;padding:0;cursor:pointer;color:var(--text)}.brand-mark{font:700 15px/1 var(--f-head);border:1px solid var(--line-2);padding:7px 10px;border-radius:var(--pill)}
.brand-mark i{font-style:normal;color:var(--red);margin:0 1px} .steps{display:flex;align-items:center;gap:10px;margin-left:auto;min-width:0} .steps ol{list-style:none;display:flex;gap:6px;margin:0;padding:0} .step{width:30px;height:30px;display:grid;place-items:center;font:600 12px/1 var(--f-body);font-variant-numeric:tabular-nums;border:1px solid var(--line-2);background:transparent;border-radius:50%;cursor:pointer;color:var(--text-2);transition:all .2s} .step:hover:not(:disabled){border-color:var(--text-2);color:var(--text)} .step.done{color:var(--blue);border-color:var(--blue)} .step.current{background:var(--inv-bg);color:var(--inv-text);border-color:var(--inv-bg)}
.step:disabled{opacity:.32;cursor:not-allowed}
.step-now{font:600 11px/1.2 var(--f-body);letter-spacing:.08em;text-transform:uppercase;color:var(--text-2);white-space:nowrap;max-width:190px;overflow:hidden;text-overflow:ellipsis} .skip{background:none;border:0;padding:4px 2px;font:500 12px/1 var(--f-body);color:var(--text-2);cursor:pointer;text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--line-2);white-space:nowrap} .skip:hover{color:var(--text)}
.skip[hidden]{display:none} .hdr-tools{display:flex;gap:6px;margin-left:6px;align-items:center} .icon-btn{width:36px;height:36px;display:grid;place-items:center;border:1px solidvar(--line-2);background:transparent;border-radius:50%;cursor:pointer;color:var(--text-2);transition:all .2s} .icon-btn:hover{color:var(--text);border-color:var(--text-2)}
.icon-btn svg{width:18px;height:18px}
.icon-btn[aria-pressed="false"]{opacity:.7} .hint{position:absolute;right:12px;top:calc(100% + 8px);z-index:8;background:var(--surface-2);border:1px solid var(--line-2);border-radius:var(--r-s);padding:8px 12px;font:500 13px/1.35 var(--f-body);color:var(--text);box-shadow:0 10px 24px rgba(0,0,0,.4);pointer-events:none;opacity:0;transform:translateY(-4px);transition:opacity .35s,transform .35s;max-width:260px}
.hint.on{opacity:1;transform:none} .hdr-progress{position:absolute;left:0;right:0;bottom:-1px;height:2px} .hdr-progress span{display:block;height:100%;width:0;background:var(--text);opacity:.75;transition:width .5s cubic-bezier(.2,.7,.2,1)}
@container stx (max-width:820px){.step-now{display:none}}
@container stx (max-width:460px){.skip-t{display:none}.skip{font-size:15px;padding:3px 8px;text-decoration:none;border:1px solid var(--line-2);border-radius:var(--pill);line-height:1}.stx-bar{gap:7px;padding:9px 10px}.steps{gap:6px}.steps ol{gap:4px}.step{width:27px;height:27px;font-size:11px}.icon-btn{width:32px;height:32px}.hdr-tools{margin-left:2px}} @container stx (max-width:340px){.brand{display:none}.steps{margin-left:0}}
/* ============ ÁREA COM ROLAGEM INTERNA ============ */
.stx-scroll{flex:1 1 auto;position:relative}
:host([altura="janela"]) .stx-scroll{min-height:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;scrollbar-color:var(--line-2) transparent} .stx-inner{padding:24px 28px 26px;padding:24px clamp(16px,3.4cqi,36px) 26px} .loading{min-height:420px;display:grid;place-items:center;margin:0;text-align:center;color:var(--text-2);font-size:15px}
/* ============ ETAPAS / QUADROS ============ */
.stage{display:none;padding:0 0 6px}
.stage.active{display:block;animation:fadeUp .45s cubic-bezier(.2,.7,.2,1)} .frame{display:none}
.frame.active{display:block;animation:fadeUp .4s cubic-bezier(.2,.7,.2,1)} @keyframes fadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}} .kicker{font:600 11.5px/1.5 var(--f-body);letter-spacing:.09em;text-transform:uppercase;color:var(--text-2);margin:0 0 10px}
.kicker em{font-style:normal;color:var(--text)} .stage-head{padding-bottom:16px;margin-bottom:20px;border-bottom:1px solid var(--line)}
.stage-head h3{font-size:30px;font-size:clamp(26px,4.6cqi,40px)}
.stage-head .lede{margin:12px 0 0;color:var(--text-2);max-width:62ch;font-size:16.5px}
.stage.playing .stage-head{display:none}
.frame-head{margin-bottom:12px}
.frame-head h3,.frame-head h4{font-size:26px;font-size:clamp(22px,3.6cqi,31px)} .instr{font-size:15.5px;color:var(--text-2);margin:0 0 14px;max-width:62ch} .instr b{color:var(--text)}
.prose{max-width:64ch}
.prose p{margin-bottom:.9em}
.rule{height:1px;background:var(--line);margin:24px 0;border:0} .reveal{animation:fadeUp .5s cubic-bezier(.2,.7,.2,1)} .reveal[hidden]{display:none}
.panel{background:var(--surface);border:1px solid var(--line);border-radius:var(--r);padding:18px} .quote{font-family:var(--f-head);font-style:italic;font-weight:400;font-size:21px;font-size:clamp(19px,2.6cqi,24px);line-height:1.4;border-left:2px solid var(--blue);padding:2px 0 2px 18px;margin:20px 0;max-width:62ch;color:var(--text)}
.quote.q-red{border-color:var(--red)}
.quote cite{display:block;margin-top:10px;font:600 11px/1.5 var(--f-body);font-style:normal;letter-spacing:.09em;text-transform:uppercase;color:var(--text-2)} .note{font-size:14.5px;color:var(--text-2);border-top:1px solid var(--line);padding-top:12px;margin-top:16px;max-width:66ch}
.callout{border:1px solid var(--line);border-left:3px solid var(--blue);background:var(--blue-soft);padding:14px 16px;border-radius:var(--r-s);margin:18px 0;max-width:66ch} .callout.c-red{border-left-color:var(--red);background:var(--red-soft)} .callout.c-amber{border-left-color:var(--amber);background:var(--amber-soft)} .callout p:last-child{margin-bottom:0}
.callout .k{font:600 11px/1.4 var(--f-body);letter-spacing:.09em;text-transform:uppercase;color:var(--text-2);display:block;margin-bottom:6px} @container stx (max-width:520px){.panel{padding:14px}.stx-inner{padding:18px 14px 22px}}
/* ============ BOTÕES (pílula, como no site) ============ */ .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;font:600 15px/1.15 var(--f-body);padding:12px 22px;border:1px solid var(--line-2);background:transparent;color:var(--text);border-radius:var(--pill);cursor:pointer;transition:background-color .18s,color .18s,border-color .18s,box-shadow .18s,transform .12s,opacity .2s;text-decoration:none;text-align:center}
.btn:hover:not(:disabled){border-color:var(--text-2)} .btn:active:not(:disabled){transform:translateY(1px) scale(.98)} .btn:disabled{opacity:.35;cursor:not-allowed} .btn-primary{background:var(--inv-bg);color:var(--inv-text);border-color:var(--inv-bg)} .btn-primary:hover:not(:disabled){background:#fff;border-color:#fff;box-shadow:0 10px 26px rgba(0,0,0,.35)} .btn-red{border-color:var(--red);color:var(--red);background:var(--red-soft)} .btn-red:hover:not(:disabled){background:var(--red-deep);color:#fff;border-color:var(--red-deep)}
.btn-sm{min-height:38px;padding:9px 16px;font-size:14px}
.btn .arr{font-weight:500} .btn-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:16px 0 0} .link-btn{background:none;border:0;padding:0;color:var(--text-2);font:500 13.5px/1.4 var(--f-body);text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.link-btn:hover{color:var(--text)} .frame-nav{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:26px;padding-top:16px;border-top:1px solid var(--line)}
.frame-dots{display:flex;gap:6px;align-items:center;font:500 12px/1 var(--f-body);color:var(--text-2);font-variant-numeric:tabular-nums}
.frame-dots i{width:18px;height:2px;background:var(--line-2);display:block;border-radius:2px}
.frame-dots i.on{background:var(--text)}
.frame-nav .btn[data-next].ready{background:var(--inv-bg);color:var(--inv-text);border-color:var(--inv-bg)} .cta-big{margin-top:26px;display:flex;justify-content:flex-end}
@container stx (max-width:520px){.frame-dots{display:none}.frame-nav .btn{padding:12px 16px}.cta-big .btn{width:100%}}
/* Seletor em pílula */
.seg{display:inline-flex;border:1px solid var(--line-2);border-radius:var(--pill);padding:3px;gap:3px;flex-wrap:wrap}
.seg button{background:none;border:0;padding:9px 14px;font:600 13.5px/1.2 var(--f-body);color:var(--text-2);cursor:pointer;border-radius:var(--pill)}
.seg button[aria-selected="true"],.seg button.on{background:var(--inv-bg);color:var(--inv-text)}
.seg button .n{font-weight:500;opacity:.75}
.seg button small{display:block;font:500 11px/1.35 var(--f-body);opacity:.75;margin-top:3px}
.seg-sc{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));width:100%;border-radius:var(--r)}
.seg-sc button{white-space:normal;line-height:1.25;text-align:center;border-radius:calc(var(--r) - 3px)}
@container stx (max-width:620px){.seg{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);width:100%;border-radius:var(--r)}.seg button{white-space:normal;line-height:1.25;padding:10px 8px;text-align:center;border-radius:calc(var(--r) - 3px)}}
/* Controle deslizante */
.range-row{display:grid;grid-template-columns:1fr auto;gap:6px 16px;align-items:end;margin:6px 0 4px}
.range-row label{font:600 11.5px/1.3 var(--f-body);letter-spacing:.08em;text-transform:uppercase;color:var(--text-2)}
.range-val{font:700 30px/1 var(--f-head);color:var(--text);text-align:right} .range-row input{grid-column:1/-1} .range-ticks{display:flex;justify-content:space-between;font:500 11.5px/1 var(--f-body);color:var(--text-2);margin-top:2px;font-variant-numeric:tabular-nums} input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:30px;background:transparent;margin:0;cursor:pointer;--pct:50%;--rc:var(--blue)} input[type=range].amber{--rc:var(--amber)} input[type=range]::-webkit-slider-runnable-track{height:3px;border-radius:2px;background:linear-gradient(to right,var(--rc) var(--pct),var(--line-2) var(--pct))}
input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:22px;height:22px;border-radius:50%;background:var(--win);border:2px solid var(--rc);margin-top:-9.5px;box-shadow:0 0 0 4px color-mix(in srgb,var(--rc) 18%,transparent)} input[type=range]::-moz-range-track{height:3px;border-radius:2px;background:var(--line-2)}
input[type=range]::-moz-range-progress{height:3px;border-radius:2px;background:var(--rc)} input[type=range]::-moz-range-thumb{width:18px;height:18px;border-radius:50%;background:var(--win);border:2px solid var(--rc)}
/* ============ PRÓLOGO ============ */ .net-top{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px}
.ill{font:600 10.5px/1.3 var(--f-body);letter-spacing:.09em;text-transform:uppercase;color:var(--text-2)} .net-svg{width:100%;height:auto;display:block;max-height:420px;touch-action:pan-y;cursor:grab;-webkit-user-select:none;user-select:none;outline:none} .net-svg:active{cursor:grabbing}
.net-svg:focus-visible{outline:3px solid var(--red);outline-offset:2px;border-radius:var(--r-s)}
.net-floor{fill:color-mix(in srgb,var(--blue) 7%,transparent);stroke:var(--line-2);stroke-width:1}
.net-floor.after{fill:color-mix(in srgb,var(--red) 4%,transparent)} .net-stage{fill:color-mix(in srgb,var(--red) 22%,transparent);stroke:var(--red);stroke-width:1;stroke-dasharray:3 4}
.net-shadow{fill:#000;opacity:.55} .net-ped{stroke:var(--red);stroke-width:2.4;stroke-linecap:round} .net-link{stroke:var(--blue);stroke-width:1.4;opacity:.75;transition:opacity .6s,stroke .6s}
.net-link.flow{stroke-dasharray:4 6;animation:flow 1.6s linear infinite} .net-link.broken{opacity:.12;stroke:var(--text-2);stroke-dasharray:2 5;animation:none}
.net-ray{stroke:var(--red);stroke-width:1.3;stroke-dasharray:3 5;opacity:0;transition:opacity .6s}
.net-ray.on{opacity:.8;animation:flow-out .9s linear infinite}
@keyframes flow{to{stroke-dashoffset:-20}}
@keyframes flow-out{to{stroke-dashoffset:-16}}
.net-node circle{fill:var(--surface-2);stroke:var(--text-2);stroke-width:1.4} .net-node.soc circle{fill:var(--blue-soft);stroke:var(--blue);stroke-width:2} .net-node.thr circle{fill:var(--red-soft);stroke:var(--red);stroke-width:2} .net-node text{font:600 12px var(--f-body);fill:var(--text-2);letter-spacing:.02em}
.net-node.soc text{fill:var(--blue)}.net-node.thr text{fill:var(--red)} .net-node.shaken circle{stroke:var(--text-2);fill:var(--bg)}
.net-svg.narrow .net-node text{font-size:16px}
.net-stats{display:flex;gap:14px 26px;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:12px;margin-top:6px}
.net-stats .stat{flex:1 1 130px}
.stat .v{font:700 30px/1 var(--f-head);display:block}
.stat small{font:600 11px/1.4 var(--f-body);letter-spacing:.08em;text-transform:uppercase;color:var(--text-2)}
.sum3d{perspective:900px;margin:16px 0 4px} .sum-rig{display:grid;gap:12px;transform-style:preserve-3d;transform:rotateX(12deg)}
.sumbar{display:grid;grid-template-columns:110px 1fr 54px;align-items:center;gap:12px;transform-style:preserve-3d;transition:transform .75s cubic-bezier(.2,.7,.2,1)}
.sumbar .lbl{font:600 11.5px/1.2 var(--f-body);letter-spacing:.08em;text-transform:uppercase;color:var(--text-2)}
.sumbar .track{position:relative;height:16px;background:var(--surface-2);border:1px solid var(--line);border-radius:8px;overflow:hidden}
.sumbar .zero{position:absolute;top:0;bottom:0;left:20%;width:1px;background:var(--text-2);z-index:1}
.sumbar .fill{position:absolute;top:0;bottom:0;left:20%;width:0;background:var(--blue);transition:left .6s cubic-bezier(.2,.7,.2,1),width .6s cubic-bezier(.2,.7,.2,1)}
.sumbar .fill.neg{background:var(--red)}
.sumbar .fill.sum{background:var(--text)}
.sumbar .val{font:700 20px/1 var(--f-head);text-align:right}
@container stx (max-width:520px){.sumbar{grid-template-columns:76px 1fr 44px;gap:8px}}
.thread{display:grid;gap:8px;margin-top:12px}
.post{border:1px solid var(--line);border-radius:var(--r-s);padding:14px 16px;background:var(--surface-2)}
.post .who{font:500 12.5px/1.3 var(--f-body);color:var(--text-2)}
.post .txt{font:700 18px/1.3 var(--f-head);margin-top:4px} .cmt{display:grid;grid-template-columns:32px 1fr;gap:10px;border:1px solid var(--line);border-radius:var(--r-s);padding:10px 12px;background:var(--surface);transition:border-color .4s,background .4s}
.cmt .av{width:32px;height:32px;border-radius:50%;background:var(--surface-2);border:1px solid var(--line-2);display:grid;place-items:center;font:600 11px/1 var(--f-body);color:var(--text-2)}
.cmt .h{display:flex;justify-content:space-between;gap:8px;font:500 12px/1.4 var(--f-body);color:var(--text-2)}
.cmt .b{font-size:15.5px;line-height:1.45;margin:2px 0 6px}
.cmt .m{display:flex;gap:14px;flex-wrap:wrap;font:500 12px/1 var(--f-body);color:var(--text-2);font-variant-numeric:tabular-nums}
.cmt .m .hot{color:var(--text)}
.tag{font:600 10px/1 var(--f-body);letter-spacing:.08em;text-transform:uppercase;padding:4px 7px;border-radius:var(--pill);border:1px solid var(--line-2)} .tag.red{color:var(--red);border-color:var(--red)}.tag.blue{color:var(--blue);border-color:var(--blue)} .cmt.top-red{border-color:var(--red);background:var(--red-soft)} .cmt.top-blue{border-color:var(--blue);background:var(--blue-soft)}
/* ============ TABULEIRO / PERSONAGENS ============ */ .board{display:grid;gap:14px 20px;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr) minmax(0,1fr);grid-template-areas:"me center opp" "play play play";align-items:start} .board>.me{grid-area:me}.board>.opp{grid-area:opp}.board>.center{grid-area:center}.board>.play{grid-area:play}
@container stx (max-width:800px){.board{grid-template-columns:1fr 1fr;grid-template-areas:"me opp" "play play" "center center";gap:12px}} .actor{text-align:center;position:relative}
.actor-fig{position:relative}
.actor-fig svg{width:100%;max-width:220px;height:auto;display:block;margin:0 auto;overflow:visible}
.badge{display:inline-block;font:600 10.5px/1.25 var(--f-body);letter-spacing:.09em;text-transform:uppercase;padding:7px 11px;border:1px solid var(--line-2);border-radius:var(--pill);color:var(--text-2);background:var(--surface);margin-top:8px;transition:color .3s,border-color .3s,background .3s} .badge.blue{color:var(--blue);border-color:var(--blue)} .badge.red{color:var(--red);border-color:var(--red)} .actor-score{margin-top:10px;display:flex;justify-content:center;align-items:baseline;gap:6px}
.actor-score .v{font:700 28px/1 var(--f-head)}
.actor-score small{font:600 11px/1 var(--f-body);letter-spacing:.08em;text-transform:uppercase;color:var(--text-2)} .delta{position:absolute;left:50%;top:36%;transform:translateX(-50%);font:700 32px/1 var(--f-head);pointer-events:none;opacity:0;text-shadow:0 2px 12px var(--bg);z-index:3}
.delta.show{animation:deltaUp 1.3s cubic-bezier(.2,.7,.2,1) forwards} .delta.pos{color:var(--blue)}.delta.neg{color:var(--red)}.delta.zero{color:var(--text-2)}
@keyframes deltaUp{0%{opacity:0;transform:translate(-50%,10px)}15%{opacity:1}70% {opacity:1}100%{opacity:0;transform:translate(-50%,-34px)}} .bust{--acc:var(--blue)}
.bust.is-sophist{--acc:var(--red)}
.bust .acc-s{stroke:var(--acc);transition:stroke .45s}
.bust .acc-f{fill:var(--acc);transition:fill .45s}
.bust .lantern .halo{transition:opacity .5s;opacity:1;animation:breathe 3.2s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.bust .lantern .flame{transition:fill .4s,opacity .4s}
.bust .lantern .rays{transition:opacity .4s;opacity:.85}
.bust.lantern-off .lantern .halo{opacity:0}
.bust.lantern-off .lantern .rays{opacity:0}
.bust.lantern-off .lantern .flame{fill:var(--line-2)!important;opacity:.7}
.bust .flame-core{transition:opacity .4s}
.bust.lantern-off .flame-core{opacity:0!important}
@keyframes breathe{50%{transform:scale(1.06)}}
/* máscara em camadas: a máscara flutua na frente do rosto */ .m3d{perspective:700px;max-width:220px;margin:0 auto} .m-rig{position:relative;transform-style:preserve-3d;will-change:transform} .m-layer svg{display:block;width:100%;height:auto;overflow:visible}
.m-front{position:absolute;inset:0;transform:translateZ(18px);transition:transform .7s cubic-bezier(.2,.7,.2,1)}
.m-back{position:relative}
.opp .actor-fig,.mfig{touch-action:pan-y}
.provoke{border:1px solid var(--red);border-left-width:3px;background:var(--red-soft);padding:12px 14px;border-radius:var(--r-s);margin:14px 0 0;display:grid;grid-template-columns:auto 1fr;gap:12px;align-items:start;animation:fadeUp .35s}
.provoke[hidden]{display:none}
.provoke .k{font:600 10.5px/1.7 var(--f-body);letter-spacing:.09em;text-transform:uppercase;color:var(--red);white-space:nowrap}
.provoke p{margin:0;font-family:var(--f-head);font-style:italic;font-size:19px;line-height:1.38}
@container stx (max-width:520px){.provoke{grid-template-columns:1fr;gap:4px}} .round-prompt{font:600 16.5px/1.45 var(--f-body);margin:6px 0 12px}
.round-prompt .k{display:block;font:600 11px/1.4 var(--f-body);letter-spacing:.09em;text-transform:uppercase;color:var(--text-2);margin-bottom:4px} .choices{display:grid;grid-template-columns:1fr 1fr;gap:12px} .btn-c{display:flex;flex-direction:column;align-items:center;gap:4px;padding:16px12px;border:1px solid;border-radius:var(--r);cursor:pointer;font:600 15.5px/1.15 var(--f-body);letter-spacing:.08em;text-transform:uppercase;transition:background-color .2s,color .2s,transform .1s,opacity .2s,box-shadow .3s}
.btn-c small{font:500 12px/1.3 var(--f-body);letter-spacing:0;text-transform:none;opacity:.85} .btn-c.inv{border-color:var(--blue);color:var(--blue);background:var(--blue-soft)}
.btn-c.inv:hover:not(:disabled){background:var(--blue);color:var(--bg)} .btn-c.atk{border-color:var(--red);color:var(--red);background:var(--red-soft)} .btn-c.atk:hover:not(:disabled){background:var(--red-deep);border-color:var(--red-deep);color:#fff}
.btn-c:active:not(:disabled){transform:translateY(1px) scale(.99)} .btn-c:disabled{opacity:.35;cursor:not-allowed} .btn-c.suggest{animation:pulseRing 1.6s ease-out infinite} .btn-c.inv.suggest{--pr:var(--blue)}.btn-c.atk.suggest{--pr:var(--red)} @keyframes pulseRing{0%{box-shadow:0 0 0 0 color-mix(in srgb,var(--pr) 55%,transparent)}100%{box-shadow:0 0 0 12px transparent}} .result{min-height:26px;margin-top:14px;font-size:16px;line-height:1.5}
.result .line{font:600 13px/1.4 var(--f-body);font-variant-numeric:tabular-nums} .result p{margin:.4em 0 0}
.result .cf{color:var(--text-2);font-size:15px}
/* Matriz */
.matrix{display:grid;grid-template-columns:auto 1fr 1fr;gap:5px;font-size:13px} .mx-h{font:600 10.5px/1.25 var(--f-body);letter-spacing:.08em;text-transform:uppercase;color:var(--text-2);display:flex;align-items:flex-end;justify-content:center;text-align:center;padding:4px} .mx-h.row{justify-content:flex-start;align-items:center;text-align:left;max-width:86px}
.mx-cell{border:1px solid var(--line);border-radius:var(--r-s);padding:10px 10px 9px;background:var(--surface);transition:outline-color .3s,transform .3s,background .3s;outline:2px solid transparent;outline-offset:1px}
.mx-cell b{display:block;font:700 18px/1 var(--f-head);margin-bottom:6px} .mx-cell span{display:block;color:var(--text-2);font-size:12.5px;line-height:1.35}
.mx-cell.cc{background:var(--blue-soft);border-color:color-mix(in srgb,var(--blue) 40%,var(--line))}
.mx-cell.cc b{color:var(--blue)}
.mx-cell.cd b,.mx-cell.dc b{color:var(--red)} .mx-cell.cd,.mx-cell.dc{background:var(--red-soft);border-color:color-mix(in srgb,var(--red) 30%,var(--line))}
.mx-cell.dd b{color:var(--text-2)} .mx-cell.hit{outline-color:var(--text);transform:scale(1.02)}
@container stx (max-width:520px){.mx-cell{padding:8px}.mx-cell span{font-size:11.5px}.mx-cell b{font-size:16px}.mx-h.row{max-width:66px;font-size:9.5px}} .matrix.mini .mx-cell span{display:none}
.matrix.mini .mx-cell b{margin:0;font-size:15px}
/* Placar / histórico */ .hud{display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px 18px;border:1px solid var(--line);border-radius:var(--r);padding:12px 16px;background:var(--surface);margin-bottom:16px}
.hud .it small{display:block;font:600 10.5px/1.3 var(--f-body);letter-spacing:.09em;text-transform:uppercase;color:var(--text-2)}
.hud .it b{font:700 21px/1.2 var(--f-head)}
.hist{border:1px solid var(--line);border-radius:var(--r);padding:12px;background:var(--surface)} .hist-row{display:grid;grid-template-columns:56px 1fr;gap:8px;align-items:center;margin:4px 0}
.hist-row .who{font:600 10.5px/1 var(--f-body);letter-spacing:.09em;text-transform:uppercase;color:var(--text-2)} .chips{display:flex;gap:4px;flex-wrap:wrap;min-height:22px} .chip{width:22px;height:22px;border-radius:6px;display:grid;place-items:center;font:600 10px/1 var(--f-body);animation:chipIn .3s cubic-bezier(.2,.7,.2,1)}
.chip.c{background:var(--blue-soft);border:1px solid var(--blue);color:var(--blue)}
.chip.d{background:var(--red-soft);border:1px solid var(--red);color:var(--red)} .chip.noise{box-shadow:0 0 0 2px var(--amber)} .chip.pre{opacity:0;animation:none}
@keyframes chipIn{from{transform:scale(.4);opacity:0}to{transform:none;opacity:1}} .hist-cap{font:500 11.5px/1.4 var(--f-body);color:var(--text-2);margin-top:8px} /* Desmascaramento: cartas que viram em 3D */ .unmask-top{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:18px}
@container stx (max-width:700px){.unmask-top{grid-template-columns:1fr}} .kpi{border:1px solid var(--line);border-radius:var(--r);padding:16px;background:var(--surface)}
.kpi small{display:block;font:600 10.5px/1.3 var(--f-body);letter-spacing:.09em;text-transform:uppercase;color:var(--text-2);margin-bottom:8px} .kpi .v{font:700 42px/1 var(--f-head)}
.kpi .sub{font-size:14px;color:var(--text-2);margin-top:8px} .lbar{height:10px;display:flex;border:1px solid var(--line);margin-top:10px;background:var(--surface-2);border-radius:6px;overflow:hidden}
.lbar i{display:block;height:100%}
.lbar .on{background:var(--blue)}.lbar .off{background:var(--red)} .masks{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px;margin-top:16px} .mcard{perspective:1100px;min-height:100%}
.mcard .tw{height:100%;transform-style:preserve-3d}
.mcard .flip{display:grid;height:100%;transform-style:preserve-3d;transition:transform .85s cubic-bezier(.2,.7,.2,1)}
.mcard.revealed .flip{transform:rotateY(180deg)}
.mcard .face{grid-area:1/1;-webkit-backface-visibility:hidden;backface-visibility:hidden;border:1px solid var(--line);border-radius:var(--r);background:var(--surface);padding:14px;display:flex;flex-direction:column;gap:10px}
.mcard .face.back{transform:rotateY(180deg);border-color:var(--tc,var(--line-2))} .mcard .mhead{display:flex;gap:12px;align-items:center}
.mcard .mfig{width:70px;flex:none}
.mcard .mfig .m3d{perspective:420px}
.mcard .mname{font:600 10.5px/1.35 var(--f-body);letter-spacing:.09em;text-transform:uppercase;color:var(--text-2)}
.mcard .mtitle{font:700 19px/1.15 var(--f-head);margin-top:4px;outline:none} .mcard .mdesc{font-size:14.5px;line-height:1.5;color:var(--text-2);margin:0} .mcard .mstat{font:500 12.5px/1.4 var(--f-body);color:var(--text-2);font-variant-numeric:tabular-nums}
.mcard .mstat b{color:var(--text)}
.mcard .swatch{display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--tc);margin-right:6px;vertical-align:middle}
.mcard .mini-chips .chip{width:16px;height:16px;font-size:0;border-radius:4px} .mcard .face .btn{margin-top:auto}
/* ============ ARENA ============ */ .arena-layout{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:20px;align-items:start}
@container stx (max-width:900px){.arena-layout{grid-template-columns:1fr}} .a3d{perspective:1100px;touch-action:pan-y} .a-rig{transform-style:preserve-3d;will-change:transform} .arena-svg{width:100%;height:auto;display:block;max-width:540px;margin:0 auto;overflow:visible} .a-line{stroke:var(--line-2);stroke-width:.7;opacity:.08;transition:opacity .35s,stroke .2s}
.a-line.on{opacity:.75;stroke-width:1} .a-line.lc{stroke:var(--blue)}.a-line.ld{stroke:var(--red)} .a-disk{fill:none;stroke:var(--line);stroke-width:1}
.a-tok .a-body{fill:var(--surface);fill:color-mix(in srgb,var(--tc) 20%,var(--surface));stroke:var(--tc);stroke-width:1.7}
.a-tok .a-gl{stroke:var(--tc);fill:none;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.a-tok .a-eye{fill:var(--tc)}
.a-tok.doomed .a-body{stroke:var(--text-2);stroke-dasharray:2 2.5;fill:var(--bg)} .a-tok.chosen .a-ring{opacity:1}
.a-ring{fill:none;stroke:var(--text);stroke-width:1.2;opacity:0;transition:opacity .25s}
.a-score{font:600 9.5px var(--f-body);fill:var(--text-2);text-anchor:middle;dominant-baseline:middle;font-variant-numeric:tabular-nums} .a-center{font:600 11px var(--f-body);fill:var(--text-2);text-anchor:middle;letter-spacing:.12em}
.a-center.big{font:700 36px var(--f-head);fill:var(--text);letter-spacing:0} .controls{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:12px}
.gen-line{display:flex;justify-content:center;gap:16px;font:600 11.5px/1 var(--f-body);letter-spacing:.08em;color:var(--text-2);margin-top:6px;text-transform:uppercase}
.gen-line b{color:var(--text);font-weight:600} .legend{display:flex;flex-wrap:wrap;gap:6px 12px;margin-bottom:12px} .lg{display:flex;align-items:center;gap:6px;font:500 12.5px/1.2 var(--f-body);color:var(--text-2)}
.lg i{width:11px;height:11px;border-radius:50%;background:color-mix(in srgb,var(--tc) 25%,var(--surface));border:1.5px solid var(--tc);display:block}
.lg b{color:var(--text);font-weight:600;font-variant-numeric:tabular-nums} .pop-wrap{border:1px solid var(--line);border-radius:var(--r);background:var(--surface);padding:10px 10px 6px;overflow:hidden} .pop-chart{width:100%;height:110px;display:block;border-radius:6px} .pc-area{fill:var(--tc);opacity:.85;stroke:var(--win);stroke-width:.6;vector-effect:non-scaling-stroke} .pop-cap{display:flex;justify-content:space-between;font:500 11px/1.6 var(--f-body);color:var(--text-2)}
.avgs{display:grid;gap:6px;margin-top:12px} .avg{display:grid;grid-template-columns:120px 1fr 52px;gap:10px;align-items:center;font:500 13px/1.2 var(--f-body);color:var(--text-2)}
.avg .bar{height:8px;background:var(--surface-2);position:relative;border:1px solid var(--line);border-radius:5px;overflow:hidden}
.avg .bar i{position:absolute;left:0;top:0;bottom:0;background:var(--tc);transition:width .5s}
.avg .n{text-align:right;color:var(--text);font-weight:600;font-variant-numeric:tabular-nums}
.narr{margin-top:14px;border-left:2px solid var(--line-2);padding:2px 0 2px 14px;min-height:60px}
.narr .k{font:600 10.5px/1.6 var(--f-body);letter-spacing:.09em;text-transform:uppercase;color:var(--text-2)}
.narr p{margin:.25em 0 0;font-size:16px;line-height:1.55}
.side-title{font:600 11px/1.4 var(--f-body);letter-spacing:.09em;text-transform:uppercase;color:var(--text-2);margin:16px 0 8px}
/* Laboratórios dos pilares */ .lab{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-areas:"a b" "c b";gap:16px 22px;align-items:start} .lab-a{grid-area:a}.lab-b{grid-area:b}.lab-c{grid-area:c}
.lab .lab-c .verdict{margin-top:0}
@container stx (max-width:860px){.lab{grid-template-columns:1fr;grid-template-areas:"a" "b" "c"}.lab.p3{grid-template-areas:"a" "c" "b"}.mini-arena{max-width:290px}}
.verdict{border:1px solid var(--line);border-left:3px solid var(--text-2);border-radius:var(--r-s);padding:14px 16px;background:var(--surface);min-height:84px;transition:border-color .4s} .verdict.win-cc{border-left-color:var(--blue)}.verdict.win-ad{border-left-color:var(--red)}.verdict.win-ck{border-left-color:var(--t-ck)}.verdict.win-mix{border-left-color:var(--text-2)}
.verdict .k{font:600 10.5px/1.6 var(--f-body);letter-spacing:.09em;text-transform:uppercase;color:var(--text-2)}
.verdict p{margin:.3em 0 0;font-size:16px;line-height:1.55} .verdict.running{opacity:.75}
.mini-arena{max-width:320px;margin:0 auto}
.duel{display:grid;gap:12px}
.duel-pair{border:1px solid var(--line);border-radius:var(--r-s);padding:10px 12px;background:var(--surface)}
.duel-pair .ttl{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font:600 11px/1.4 var(--f-body);letter-spacing:.08em;text-transform:uppercase;color:var(--text-2);margin-bottom:6px}
.duel-pair .ttl b{font:700 16px/1 var(--f-head);color:var(--text);letter-spacing:0}
.duel-pair .chips{display:grid;grid-template-columns:repeat(20,minmax(0,1fr));gap:2px;min-height:0}
.duel-pair .chip{width:auto;height:14px;border-radius:3px;font-size:0;animation:none;transition:opacity .2s}
.duel-pair .chip.noise{box-shadow:none;outline:2px solid var(--amber);outline-offset:-1px}
.duel-pair .hist-row{grid-template-columns:28px 1fr} .duel-note{font-size:14.5px;color:var(--text-2);margin:8px 0 0} .pillar-tag{display:inline-flex;flex-wrap:wrap;gap:6px 8px;align-items:center;font:600 11px/1.3 var(--f-body);letter-spacing:.09em;text-transform:uppercase;color:var(--text-2);margin-bottom:8px}
.pillar-tag i{font-style:normal;color:var(--text);border:1px solid var(--line-2);padding:4px 10px;border-radius:var(--pill);white-space:nowrap} .lesson{border-top:1px solid var(--line);margin-top:18px;padding-top:14px} .lesson .k{font:600 10.5px/1.6 var(--f-body);letter-spacing:.09em;text-transform:uppercase;color:var(--text-2)}
.lesson p{margin:.35em 0 0;font:700 19px/1.4 var(--f-head);max-width:60ch}
/* ============ LABORATÓRIO LIVRE ============ */ .tabs{display:flex;gap:0;border-bottom:1px solid var(--line);margin-bottom:20px;overflow-x:auto;scrollbar-width:none} .tabs::-webkit-scrollbar{display:none}
.tabs button{background:none;border:0;border-bottom:2px solid transparent;padding:12px 14px;margin-bottom:-1px;font:600 14px/1.2 var(--f-body);color:var(--text-2);cursor:pointer;white-space:nowrap}
.tabs button[aria-selected="true"]{color:var(--text);border-bottom-color:var(--text)}
@container stx (max-width:560px){.tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}.tabs button{white-space:normal;padding:10px 6px;font-size:12.5px;line-height:1.25;text-align:center}} .sbx{display:grid;grid-template-columns:minmax(270px,.9fr) minmax(0,1.1fr);gap:20px;align-items:start}
@container stx (max-width:900px){.sbx{grid-template-columns:1fr}.sbx-arena{order:-1}}
.ctl-group{border:1px solid var(--line);border-radius:var(--r);background:var(--surface);padding:14px;margin-bottom:12px}
.ctl-group h4{font:600 11px/1.4 var(--f-body);letter-spacing:.09em;text-transform:uppercase;color:var(--text-2);margin:0 0 10px} .pop-row{display:grid;grid-template-columns:1fr auto;align-items:center;gap:10px;padding:5px 0;border-bottom:1px dashed var(--line)} .pop-row:last-of-type{border-bottom:0}
.pop-row .nm{display:flex;align-items:center;gap:8px;font-size:14.5px;line-height:1.25}
.pop-row .nm i{width:12px;height:12px;border-radius:50%;flex:none;background:color-mix(in srgb,var(--tc) 25%,var(--surface));border:1.5px solid var(--tc)} .stepper{display:flex;align-items:center;border:1px solid var(--line-2);border-radius:var(--pill)}
.stepper button{width:34px;height:30px;background:none;border:0;cursor:pointer;font:600 17px/1 var(--f-body);color:var(--text)}
.stepper button:disabled{opacity:.3;cursor:not-allowed}
.stepper output{min-width:30px;text-align:center;font:600 14px/1 var(--f-body);font-variant-numeric:tabular-nums} .pop-total{display:flex;justify-content:space-between;font:600 12.5px/1.4 var(--f-body);margin-top:8px;color:var(--text-2)}
.pop-total.bad{color:var(--amber)} .presets{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px} .pay-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px} .pay-cell{border:1px solid var(--line);border-radius:var(--r-s);padding:8px;display:flex;flex-direction:column;gap:6px}
.pay-cell small{font:500 11.5px/1.3 var(--f-body);color:var(--text-2)}
.pay-cell .stepper{align-self:flex-start}
.pay-cell.cc{border-color:color-mix(in srgb,var(--blue) 40%,var(--line))} .pay-cell.dc,.pay-cell.cd{border-color:color-mix(in srgb,var(--red) 35%,var(--line))}
.sbx-arena .panel{padding:14px}
.warn{font:500 13px/1.4 var(--f-body);color:var(--amber);margin-top:8px} .warn[hidden]{display:none}
/* ============ FECHAMENTO EDITORIAL ============ */
.ed{max-width:780px}
.ed-lede{font-size:18px;line-height:1.5;margin:14px 0 24px} .pillar{display:grid;grid-template-columns:62px 1fr;gap:16px;padding:22px 0;border-top:1px solid var(--line)}
.pillar .n{font:italic 400 32px/1 var(--f-head);color:var(--red)}
.pillar h5{font-size:22px;font-size:clamp(20px,2.8cqi,25px);margin-bottom:6px} .pillar .map{font:600 11px/1.5 var(--f-body);letter-spacing:.09em;text-transform:uppercase;color:var(--blue);margin-bottom:10px}
.pillar p{color:var(--text);margin:0 0 .6em}
.pillar p.m{color:var(--text-2);font-size:15.5px}
@container stx (max-width:520px){.pillar{grid-template-columns:1fr;gap:6px}} .manifesto{border-top:1px solid var(--line);padding-top:24px;margin-top:8px} .manifesto .big{font:italic 400 28px/1.25 var(--f-head);font-size:clamp(24px,3.6cqi,34px);color:var(--red);max-width:26ch}
.manifesto .sig{font:600 12px/1.6 var(--f-body);letter-spacing:.08em;text-transform:uppercase;color:var(--text-2);margin-top:16px}
.manifesto .btn{margin-top:6px}
/* Card */
.card-wrap{display:grid;grid-template-columns:minmax(0,1fr) 290px;gap:24px;align-items:start}
@container stx (max-width:820px){.card-wrap{grid-template-columns:1fr}} .card-prev{border:1px solid var(--line);border-radius:var(--r);background:var(--surface);padding:10px;max-width:290px;margin:0 auto;width:100%}
.card-prev canvas{width:100%;height:auto;display:block;aspect-ratio:9/16;background:#0B0B0B;border-radius:6px} .phrases{display:grid;gap:8px;margin:10px 0 0} .phrase{display:grid;grid-template-columns:20px 1fr;gap:10px;align-items:start;border:1px solid var(--line);border-radius:var(--r-s);padding:12px;cursor:pointer;background:var(--surface);transition:border-color .2s}
.phrase input{margin:4px 0 0;accent-color:var(--blue)}
.phrase span{font-family:var(--f-head);font-style:italic;font-size:17.5px;line-height:1.4} .phrase:has(input:checked){border-color:var(--blue);background:var(--blue-soft)} .card-empty{border:1px dashed var(--line-2);border-radius:var(--r);padding:18px;color:var(--text-2)}
.card-empty[hidden]{display:none}
/* ============ RODAPÉ DO MÓDULO ============ */
.ftr{border-top:1px solid var(--line);padding-top:20px;margin-top:22px;color:var(--text-2);font-size:13.5px;line-height:1.6}
.ftr .sig{font:600 13.5px/1.4 var(--f-body);color:var(--text);margin-bottom:8px} .ftr p{margin:0 0 .5em;max-width:80ch}
@media (prefers-reduced-motion: reduce){
  *,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
}
`;
/* ===================== ESTRUTURA DO JOGO (HTML das seis etapas) ===================== */
const MARKUP = String.raw`<div class="stx" role="region" aria-label="Jogo Sócrates × Trasímaco">
  <div class="stx-bar">
    <button class="brand" type="button" data-go="0" aria-label="S×T, voltar ao começo do jogo"><span class="brand-mark" aria-hidden="true">S<i>×</i>T</span> </button>
    <nav class="steps" aria-label="Etapas do jogo">
      <ol id="stepList"></ol>
      <span class="step-now" id="stepNow"></span>
      <button class="skip" id="skipBtn" type="button" title="Desbloquear e ir para a próxima etapa" aria-label="Pular para a próxima etapa"><span class="skip-t">pular </span>›</button>
    </nav>
    <div class="hdr-tools">
      <button class="icon-btn" id="soundBtn" type="button" aria-pressed="true" aria-label="Som 3D ligado. Toque para silenciar."></button>
    </div>
    <div class="hint" id="soundHint" role="status">Som 3D: fica melhor com fone de ouvido.</div>
    <div class="hdr-progress" aria-hidden="true"><span id="progressBar"></span> </div>
  </div>
  <div class="stx-scroll" id="scroller">
    <div class="stx-inner">
      <p class="loading" id="loading">Carregando o jogo…</p>
<!-- ===================== ETAPA 0 ===================== -->
<section class="stage" data-stage="0" aria-label="Prólogo">
  <div class="frames">
    <article class="frame" data-frame="0">
      <div class="frame-head">
        <p class="kicker">Prólogo · Quadro 1 · Atenas, século V a.C. · <em>República</em>, Livro I</p>
        <h3>O salto de Trasímaco</h3>
      </div>
      <p class="instr">Uma roda de conversa no Pireu, vista de cima. Toque em <b>O salto</b> e veja o que acontece com ela.</p>
      <div class="panel net-card">
        <div class="net-top">
          <div class="seg" role="tablist" aria-label="Momento da cena">
            <button type="button" role="tab" aria-selected="true" data-net="before">Antes</button>
            <button type="button" role="tab" aria-selected="false" data-net="after">O salto <span class="n">336b</span></button>
          </div>
          <span class="ill">Arraste para girar a roda</span>
        </div>
        <svg class="net-svg" id="netSvg" viewBox="0 0 600 340" role="img" tabindex="0" aria-label="Roda de conversa em 3D. Antes do salto, todos no mesmo plano e conectados. Depois, Trasímaco sobe ao centro, acima de todos, e as conversas se rompem. Use as setas para girar."></svg>
        <div class="net-stats">
          <div class="stat"><span class="v" id="netLinks">0</span> <small>conversas de investigação</small></div>
          <div class="stat"><span class="v red" id="netCenter">0</span> <small>vozes acima da roda</small></div>
        </div>
      </div>
      <div class="reveal prose" id="q1Text" hidden>
        <p style="margin-top:20px">Casa de Polemarco, no Pireu. Sócrates discute o que é justiça: pergunta, escuta, testa cada resposta. Trasímaco segura a língua até não aguentar mais. Então se encolhe e salta sobre o grupo “como uma fera”, como se fosse despedaçá-lo (336b).</p>
        <p>Antes de falar, exige pagamento (337d). Depois crava a tese e cobra o aplauso:</p>
        <blockquote class="quote q-red">Ouça: afirmo que o justo não é outra coisa senão a vantagem do mais forte. Por que você não me elogia? Ah, não vai querer.<cite>Platão · República, 338c · tradução livre</cite></blockquote>
        <p>Para Trasímaco, conversa é disputa de força: quem domina leva, quem confia sai perdendo. Mais adiante, ele chama a justiça de “uma ingenuidade muito nobre” (348c).</p>
      </div>
      <div class="frame-nav"><span></span><span class="frame-dots" data-dots> </span><button class="btn" type="button" data-next>Continuar <span class="arr">→</span></button></div>
    </article>
    <article class="frame" data-frame="1">
      <div class="frame-head">
        <p class="kicker">Prólogo · Quadro 2 · <em>Górgias</em>, 458a</p>
        <h3>A soma não-zero</h3>
      </div>
      <p class="instr">Dois jeitos de terminar a mesma conversa. Toque nos dois e compare o placar da sala.</p>
      <div class="panel" id="sumPanel">
        <div class="seg" role="tablist" aria-label="Modo da conversa">
          <button type="button" role="tab" aria-selected="false" data-sum="stage">Palco · um vence o outro</button>
          <button type="button" role="tab" aria-selected="false" data-sum="roda">Roda · os dois investigam</button>
        </div>
        <div class="sum3d">
          <div class="sum-rig" id="sumRig">
            <div class="sumbar" data-row="a"><span class="lbl">Você</span><div class="track"><i class="zero"></i><i class="fill" data-bar="a"></i></div><span class="val" data-val="a">0</span></div>
            <div class="sumbar" data-row="b"><span class="lbl">O outro</span><div class="track"><i class="zero"></i><i class="fill" data-bar="b"></i></div><span class="val" data-val="b">0</span></div>
            <div class="sumbar" data-row="s"><span class="lbl">Soma da sala</span><div class="track"><i class="zero"></i><i class="fill sum" data-bar="s"></i></div><span class="val" data-val="s">0</span></div>
          </div>
        </div>
        <p class="note" id="sumNote" style="margin-bottom:0">Escolha um modo acima.</p>
      </div>
      <div class="reveal prose" id="q2Text" hidden>
        <p style="margin-top:20px">Sócrates recusa o palco. No <em>Górgias</em>, ele explica por quê:</p>
        <blockquote class="quote">Sou dos que gostam de ser refutados quando dizem algo falso, e de refutar quando outro diz — e não gosto menos de ser refutado do que de refutar. Considero isso um bem maior: livrar a mim mesmo do pior dos males vale mais do que livrar outra pessoa dele.<cite>Platão · Górgias, 458a · tradução livre</cite></blockquote>
        <p>O pior dos males, para ele, é a opinião falsa. Se ser corrigido é lucro, perder a discussão deixa de ser derrota — e os dois lados podem sair ganhando ao mesmo tempo. Em teoria dos jogos, isso tem nome: <b>soma não-zero</b>.</p>
      </div>
      <div class="frame-nav"><button class="btn" type="button" data-prev><span class="arr">←</span> Voltar</button><span class="frame-dots" data-dots></span> <button class="btn" type="button" data-next>Continuar <span class="arr">→</span> </button></div>
    </article>
    <article class="frame" data-frame="2">
      <div class="frame-head">
        <p class="kicker">Prólogo · Quadro 3 · Hoje</p>
        <h3>O espelho digital</h3>
      </div>
      <p class="instr">Mesmo post, mesmos comentários. Mude o que a plataforma premia e veja o que sobe para o topo.</p>
      <div class="panel">
        <div class="net-top">
          <div class="seg" role="tablist" aria-label="O que a plataforma premia">
            <button type="button" role="tab" aria-selected="true" data-rank="likes">Premiar curtidas</button>
            <button type="button" role="tab" aria-selected="false" data-rank="replies">Premiar respostas</button>
          </div>
          <span class="ill">Exemplo ilustrativo</span>
        </div>
        <div class="thread">
          <div class="post"><div class="who">@perfil_qualquer · post</div><div class="txt">Toda crença deveria aguentar perguntas?</div></div>
          <div id="cmtList" class="thread" style="margin-top:0"></div>
        </div>
      </div>
      <div class="reveal prose" id="q3Text" hidden>
        <p style="margin-top:20px">Caixa de comentário funciona como um encontro de uma rodada só: você fala com um desconhecido, uma vez, na frente de uma plateia que premia o golpe mais rápido. É exatamente o palco que Trasímaco queria.</p>
        <p>O contrário disso tem nome: <b>interação inteligente</b> — quando a arquitetura da conversa faz dois cérebros pensarem melhor juntos do que sozinhos. Ela não depende de gente boa. Depende de regras. Este jogo mostra quais.</p>
        <div class="callout"><span class="k">Para quem é</span><p>Para quem está desconstruindo a fé e para quem crê e quer pensar com rigor. O alvo aqui não é a crença de ninguém. É o mecanismo que transforma conversa em palco.</p></div>
      </div>
      <div class="frame-nav"><button class="btn" type="button" data-prev><span class="arr">←</span> Voltar</button><span class="frame-dots" data-dots></span> <button class="btn btn-primary" type="button" data-unlock="1">Entrar na roda <span class="arr">→</span></button></div>
    </article>
  </div>
</section>
<!-- ===================== ETAPA 1 ===================== -->
<section class="stage" data-stage="1" aria-labelledby="t1">
  <div class="stage-head">
    <p class="kicker">Etapa 1 · O jogo de uma rodada</p>
    <h3 id="t1">O jogo da caixa de comentários</h3>
    <p class="lede">Você é Sócrates. A cada rodada, você e o outro escolhem ao mesmo tempo, sem combinar.</p>
  </div>
  <div class="frames">
    <article class="frame" data-frame="0">
      <div class="board">
        <div class="actor me" id="s1Me"></div>
        <div class="center">
          <p class="kicker" style="margin-bottom:8px">A regra · pontos de clareza (você / ele)</p>
          <div id="s1Matrix"></div>
        </div>
        <div class="actor opp" id="s1Opp"></div>
        <div class="play">
          <p class="round-prompt" id="s1Prompt"></p>
          <div class="choices">
            <button class="btn-c inv" type="button" data-move="0">Investigar<small>testar premissas com honestidade</small></button>
            <button class="btn-c atk" type="button" data-move="1">Lacrar / Atacar<small>jogar para vencer a plateia</small></button>
          </div>
          <div class="provoke" id="s1Provoke" role="status" hidden><span class="k">Espelho</span><p></p></div>
          <div class="result" id="s1Result" aria-live="polite"></div>
          <div class="btn-row" id="s1Actions"></div>
        </div>
      </div>
      <div class="reveal" id="s1Lesson" hidden>
        <hr class="rule">
        <p class="kicker">Faça a conta</p>
        <div class="prose">
          <p>Se o outro <b class="red">lacra</b>: lacrar te dá <span class="num">0</span>; investigar te dá <span class="num">−1</span>.<br>Se o outro <b class="blue">investiga</b>: lacrar te dá <span class="num">+3</span>; investigar te dá <span class="num">+2</span>.</p>
          <p>Seja qual for a escolha dele, lacrar paga mais para você. Só que ele faz a mesma conta. Os dois lacram e saem com <span class="num">0</span> — quando investigar junto daria <span class="num">+2</span> para cada.</p>
          <p>Esse é o dilema do prisioneiro, um dos problemas mais estudados da teoria dos jogos. <b>Em encontro único e anônimo, lacrar sempre compensa.</b> É por isso que caixa de comentário vira palco.</p>
        </div>
        <div class="cta-big"><button class="btn btn-primary" type="button" data-unlock="2">E se a conversa não acabasse aqui? <span class="arr">→</span></button> </div>
      </div>
    </article>
  </div>
</section>
<!-- ===================== ETAPA 2 ===================== -->
<section class="stage" data-stage="2" aria-labelledby="t2">
  <div class="stage-head">
    <p class="kicker">Etapa 2 · O jogo repetido</p>
    <h3 id="t2">Cinco máscaras na ágora</h3>
  </div>
  <div class="frames">
    <article class="frame" data-frame="0">
      <div class="prose">
        <p style="font-size:18px">Agora você vai conversar com <b>cinco interlocutores</b>, um de cada vez. Eles usam máscaras: você não sabe como cada um joga. Descubra observando.</p>
        <p>Cada conversa dura de <b>3 a 7 rodadas</b>. Você não sabe qual é a última. A cada rodada, a máscara se solta um pouco — mas só o convívio mostra quem está por trás.</p>
        <div class="callout"><span class="k">República, 344d</span><p>Depois do discurso, Trasímaco quis ir embora. Os presentes não deixaram: obrigaram-no a ficar e prestar contas do que tinha dito. Quando a conversa continua, o que você faz agora volta na rodada seguinte.</p></div>
        <p class="muted">A lanterna de Sócrates acende quando você investiga e apaga quando você lacra. O jogo conta as duas.</p>
      </div>
      <div class="btn-row"><button class="btn btn-primary" type="button" id="s2Start">Começar <span class="arr">→</span></button></div>
    </article>
    <article class="frame" data-frame="1">
      <div class="hud" id="s2Hud">
        <div class="it"><small>Interlocutor</small><b id="s2Who">I de V</b></div>
        <div class="it"><small>Rodada</small><b id="s2Round">1</b></div>
        <div class="it"><small>Nesta conversa</small><b id="s2Match">0 × 0</b> </div>
        <div class="it"><small>Seu total</small><b id="s2Total">0</b></div>
      </div>
      <div class="board">
        <div class="actor me" id="s2Me"></div>
        <div class="center">
          <div class="hist">
            <div class="hist-row"><span class="who">Você</span><div class="chips" id="s2HMe"></div></div>
            <div class="hist-row"><span class="who">Ele</span><div class="chips" id="s2HOp"></div></div>
            <p class="hist-cap">Azul: investigou (I) · carmesim: lacrou (L)</p>
          </div>
          <div style="margin-top:12px"><div id="s2Matrix"></div></div>
        </div>
        <div class="actor opp" id="s2Opp"></div>
        <div class="play">
          <p class="round-prompt" id="s2Prompt"></p>
          <div class="choices" id="s2Choices">
            <button class="btn-c inv" type="button" data-move="0">Investigar<small>+2 se ele investigar</small></button>
            <button class="btn-c atk" type="button" data-move="1">Lacrar / Atacar<small>+3 se ele investigar</small></button>
          </div>
          <div class="provoke" id="s2Provoke" role="status" hidden><span class="k">Espelho</span><p></p></div>
          <div class="result" id="s2Result" aria-live="polite"></div>
          <div class="btn-row" id="s2Actions"></div>
        </div>
      </div>
    </article>
    <article class="frame" data-frame="2">
      <p class="kicker">Desmascaramento</p>
      <h4 style="font-size:clamp(24px,4.2cqi,38px);margin-bottom:18px">Quem estava por trás de cada máscara</h4>
      <div class="unmask-top">
        <div class="kpi"><small>Placar final</small><div class="v" id="umScore">0</div><div class="sub" id="umScoreSub"></div></div>
        <div class="kpi"><small>Lanterna acesa × máscara de Trasímaco</small><div class="v"><span class="blue" id="umOn">0</span><span class="muted" style="font-size:26px"> / </span><span class="red" id="umOff">0</span></div><div class="lbar"><i class="on" id="umBarOn"></i><i class="off" id="umBarOff"></i> </div><div class="sub" id="umPct"></div></div>
        <div class="kpi"><small>Seu jeito de jogar lembra</small><div class="v" style="font-size:25px;line-height:1.15" id="umStyle">—</div><div class="sub" id="umStyleSub"></div></div>
      </div>
      <div class="callout" id="umCompare"></div>
      <div class="btn-row" style="margin-top:6px"><button class="btn btn-sm" type="button" id="umRevealAll">Tirar todas as máscaras</button><span class="muted" style="font-size:14px">ou toque em cada carta · incline para inspecionar</span></div>
      <div class="masks" id="umMasks"></div>
      <div class="prose" style="margin-top:22px" id="umLesson"></div>
      <div class="btn-row" style="justify-content:space-between">
        <button class="link-btn" type="button" id="s2Replay">Jogar as cinco conversas de novo</button>
        <button class="btn btn-primary" type="button" data-unlock="3">Agora, uma população inteira <span class="arr">→</span></button>
      </div>
    </article>
  </div>
</section>
<!-- ===================== ETAPA 3 ===================== -->
<section class="stage" data-stage="3" aria-labelledby="t3">
  <div class="stage-head">
    <p class="kicker">Etapa 3 · O torneio evolutivo · <em>República</em>, 351c</p>
    <h3 id="t3">O argumento dos ladrões</h3>
    <p class="lede">Tire você do jogo: 25 interlocutores, cada um com uma estratégia fixa. A cada geração, todos conversam com todos (10 rodadas), os 5 piores saem e os 5 melhores ganham um seguidor que joga igual. É um modelo simples de como uma postura se espalha numa rede.</p>
  </div>
  <div class="arena-layout">
    <div>
      <div class="panel">
        <div class="seg seg-sc" role="tablist" aria-label="Cenário" style="margin-bottom:6px">
          <button type="button" role="tab" aria-selected="true" data-sc="1">Ágora comum<small>15 Ingênuos · 5 Trasímacos · 5 Recíprocos</small></button>
          <button type="button" role="tab" aria-selected="false" data-sc="2">Testar núcleo socrático em ambiente hostil<small>20 Trasímacos · 5 Recíprocos</small></button>
        </div>
        <div id="a3Arena"></div>
        <div class="gen-line"><span>Geração <b id="a3Gen">0</b></span><span id="a3Phase">pronto</span></div>
        <div class="controls">
          <button class="btn btn-primary btn-sm" type="button" id="a3Step">Avançar 1 geração</button>
          <button class="btn btn-sm" type="button" id="a3Auto" aria-pressed="false">Rodar automático</button>
          <button class="btn btn-sm" type="button" id="a3Reset">Resetar</button>
        </div>
      </div>
    </div>
    <aside>
      <div class="narr" id="a3Narr" aria-live="polite" style="margin-top:0"> </div>
      <p class="side-title">Média de pontos na última geração</p>
      <div class="avgs" id="a3Avgs"><p class="muted" style="font-size:14px;margin:0">Avance uma geração para ver quem pontua mais.</p></div>
      <p class="side-title">População</p>
      <div class="legend" id="a3Legend"></div>
      <div class="pop-wrap"><div id="a3Chart"></div><div class="pop-cap"> <span>geração 0</span><span>ao longo do tempo</span><span id="a3ChartEnd">agora</span></div></div>
    </aside>
  </div>
  <div class="reveal prose" id="a3Plato" hidden>
    <hr class="rule">
    <blockquote class="quote">Você acha que uma cidade, um exército, piratas, ladrões ou qualquer outro grupo que persiga junto um fim injusto conseguiria fazer alguma coisa se seus membros cometessem injustiça uns contra os outros? <cite>Platão · República, 351c · tradução livre</cite></blockquote>
    <p>Trasímaco é obrigado a admitir que não. A injustiça gera brigas e ódio, e paralisa até quem vive dela (351d–352c). Platão chega lá sem uma linha de matemática. A arena acima mostra uma condição em que o argumento dele funciona — e a próxima etapa mostra quando ele falha.</p>
  </div>
  <div class="cta-big"><button class="btn btn-primary" type="button" data-unlock="4">Isso sempre funciona? <span class="arr">→</span></button></div> </section>
<!-- ===================== ETAPA 4 ===================== -->
<section class="stage" data-stage="4" aria-labelledby="t4">
  <div class="stage-head">
    <p class="kicker">Etapa 4 · Os 3 pilares da interação inteligente</p>
    <h3 id="t4">Mexa nas regras. Veja quando a investigação perde.</h3>
  </div>
  <div class="frames">
    <article class="frame" data-frame="0">
      <span class="pillar-tag"><i>Pilar 1</i> República, 344d</span>
      <div class="frame-head"><h4>Permanecer na roda</h4></div>
      <p class="instr">Quantas rodadas cada conversa precisa durar? Arraste e veja a mesma arena da Etapa 3 evoluir.</p>
      <div class="lab">
        <div class="lab-a panel">
          <div class="range-row"><label for="p1Range">Rodadas por encontro</label><output class="range-val" id="p1Val">10</output><input type="range" id="p1Range" min="1" max="20" step="1" value="10"></div>
          <div class="range-ticks"><span>1</span><span>5</span><span>10</span> <span>15</span><span>20</span></div>
        </div>
        <div class="lab-b">
          <div class="mini-arena" id="p1Arena"></div>
          <div class="gen-line"><span>Geração <b id="p1Gen">0</b></span></div>
          <div class="legend" id="p1Legend" style="justify-content:center;margin-top:10px"></div>
          <div class="pop-wrap"><div id="p1Chart"></div></div>
        </div>
        <div class="lab-c">
          <div class="verdict" id="p1Verdict"><span class="k">Resultado</span> <p>Carregando…</p></div>
          <div class="lesson"><span class="k">Lição</span><p>Conversa descartável favorece o sofista. Nesta arena, com até 4 rodadas Trasímaco vence; a partir de 5, a reciprocidade vence. Saia do debate de uma rodada só e crie convívio contínuo.</p></div>
        </div>
      </div>
      <div class="frame-nav"><span></span><span class="frame-dots" data-dots> </span><button class="btn" type="button" data-next>Pilar 2 <span class="arr">→</span></button></div>
    </article>
    <article class="frame" data-frame="1">
      <span class="pillar-tag"><i>Pilar 2</i> Górgias, 458a</span>
      <div class="frame-head"><h4>A refutação como lucro</h4></div>
      <p class="instr">Quanto vale descobrir um erro junto? Mude o prêmio da investigação mútua. As conversas ficam fixas em 5 rodadas — o limiar do Pilar 1. </p>
      <div class="lab">
        <div class="lab-a panel">
          <div class="range-row"><label for="p2Range">Prêmio da investigação mútua</label><output class="range-val" id="p2Val">+2</output><input type="range" id="p2Range" min="1" max="4" step="1" value="2"></div>
          <div class="range-ticks"><span>+1</span><span>+2</span><span>+3</span> <span>+4</span></div>
          <div id="p2Matrix" style="margin-top:14px"></div>
        </div>
        <div class="lab-b">
          <div class="mini-arena" id="p2Arena"></div>
          <div class="gen-line"><span>Geração <b id="p2Gen">0</b></span></div>
          <div class="legend" id="p2Legend" style="justify-content:center;margin-top:10px"></div>
          <div class="pop-wrap"><div id="p2Chart"></div></div>
        </div>
        <div class="lab-c">
          <div class="verdict" id="p2Verdict"><span class="k">Resultado</span> <p>Carregando…</p></div>
          <div class="lesson"><span class="k">Lição</span><p>Quando investigar junto não rende mais do que explorar o outro, o sofisma vence. Quando corrigir a própria ideia vale mais do que humilhar o outro, a investigação vence. É a aposta do Górgias, em números.</p></div>
        </div>
      </div>
      <div class="frame-nav"><button class="btn" type="button" data-prev><span class="arr">←</span> Pilar 1</button><span class="frame-dots" data-dots></span> <button class="btn" type="button" data-next>Pilar 3 <span class="arr">→</span> </button></div>
    </article>
    <article class="frame" data-frame="2">
      <span class="pillar-tag"><i>Pilar 3</i> As Nuvens, 423 a.C. · Apologia, 18b–19c</span>
      <div class="frame-head"><h4>O ruído de <em>As Nuvens</em></h4></div>
      <p class="instr">E se parte das investigações chegar ao outro como ataque? Aumente o ruído de leitura e ouça a mensagem perder a forma.</p>
      <div class="lab p3">
        <div class="lab-a panel">
          <div class="range-row"><label for="p3Range">Ruído de leitura</label> <output class="range-val amber" id="p3Val">10%</output><input type="range" class="amber" id="p3Range" min="0" max="50" step="1" value="10"></div>
          <div class="range-ticks"><span>0%</span><span>10%</span><span>25% </span><span>50%</span></div>
          <p class="muted" style="font-size:14px;margin:10px 0 0">Ruído = chance de uma investigação sair (ou ser lida) como ataque.</p>
        </div>
        <div class="lab-c">
          <p class="side-title" style="margin-top:0">Mesma conversa, mesmos erros de leitura, duas reações</p>
          <div class="duel" id="p3Duel"></div>
          <div class="btn-row" style="margin-top:10px"><button class="btn btn-sm" type="button" id="p3Reroll">Sortear outra conversa</button></div>
          <p class="duel-note" id="p3DuelNote"></p>
        </div>
        <div class="lab-b">
          <div class="mini-arena" id="p3Arena"></div>
          <div class="gen-line"><span>Geração <b id="p3Gen">0</b></span></div>
          <div class="legend" id="p3Legend" style="justify-content:center;margin-top:10px"></div>
          <div class="pop-wrap"><div id="p3Chart"></div></div>
          <div class="verdict" id="p3Verdict" style="margin-top:12px"><span class="k">Resultado</span><p>Carregando…</p></div>
        </div>
      </div>
      <div class="prose" style="margin-top:22px">
        <div class="callout c-amber"><span class="k">O ruído que pesou em 399 a.C.</span><p>Em 423 a.C., Aristófanes levou ao teatro um Sócrates caricato em <em>As Nuvens</em>. Na <em>Apologia</em>, escrita por Platão sobre o julgamento de 399 a.C., Sócrates diz temer mais essa fama antiga — e cita a comédia — do que os acusadores do processo (18b–19c). Ruído é isso: o que chega ao outro não é o que você quis dizer.</p></div>
        <div class="callout" style="border-left-color:var(--t-ck)"><span class="k">Novo arquétipo · Socrático com Margem de Perdão</span><p>Começa investigando. Só lacra se você lacrar <b>duas vezes seguidas</b>. Dá ao outro o benefício da dúvida — uma vez. (No jogo original, <em>Copykitten</em>; na literatura de teoria dos jogos, <em>tit for two tats</em>.)</p></div>
      </div>
      <div class="lesson"><span class="k">Lição</span><p>Com ruído, retaliação automática destrói conversas boas. Uma margem de perdão absorve as falhas humanas de comunicação sem se deixar explorar.</p></div>
      <div class="frame-nav"><button class="btn" type="button" data-prev><span class="arr">←</span> Pilar 2</button><span class="frame-dots" data-dots></span> <button class="btn btn-primary" type="button" data-unlock="5">O laboratório é seu <span class="arr">→</span></button></div>
    </article>
  </div>
</section>
<!-- ===================== ETAPA 5 ===================== -->
<section class="stage" data-stage="5" aria-labelledby="t5">
  <div class="stage-head">
    <p class="kicker">Etapa 5 · Laboratório livre e fechamento</p>
    <h3 id="t5">Monte a sua ágora</h3>
  </div>
  <div class="tabs" role="tablist" aria-label="Seções da Etapa 5">
    <button type="button" role="tab" aria-selected="true" data-tab="0">Laboratório</button>
    <button type="button" role="tab" aria-selected="false" data-tab="1">Por que o <span data-community-short>Fruto</span> é assim</button>
    <button type="button" role="tab" aria-selected="false" data-tab="2">Seu card</button>
  </div>
  <div class="frames">
    <article class="frame" data-frame="0">
      <div class="sbx">
        <div class="sbx-ctl">
          <div class="ctl-group">
            <h4>População inicial (25 agentes)</h4>
            <div id="sbPop"></div>
            <div class="pop-total" id="sbTotal"></div>
            <div class="presets" id="sbPresets"></div>
          </div>
          <div class="ctl-group">
            <h4>Matriz de pagamentos</h4>
            <div class="pay-grid" id="sbPay"></div>
          </div>
          <div class="ctl-group">
            <div class="range-row"><label for="sbRounds">Rodadas por encontro</label><output class="range-val" id="sbRoundsV">10</output><input type="range" id="sbRounds" min="1" max="50" value="10"></div>
            <div class="range-row" style="margin-top:12px"><label for="sbNoise">Ruído de leitura</label><output class="range-val amber" id="sbNoiseV">0%</output><input type="range" class="amber" id="sbNoise" min="0" max="50" value="0"></div>
            <div class="range-row" style="margin-top:12px"><label for="sbK">Trocas por geração</label><output class="range-val" id="sbKV">5</output><input type="range" id="sbK" min="1" max="12" value="5"> </div>
          </div>
        </div>
        <div class="sbx-arena">
          <div class="panel">
            <div id="sbArena"></div>
            <div class="gen-line"><span>Geração <b id="sbGen">0</b></span><span id="sbPhase">pronto</span></div>
            <p class="warn" id="sbWarn" hidden></p>
            <div class="controls">
              <button class="btn btn-primary btn-sm" type="button" id="sbStep">Avançar 1 geração</button>
              <button class="btn btn-sm" type="button" id="sbAuto" aria-pressed="false">Rodar automático</button>
              <button class="btn btn-sm" type="button" id="sbReset">Resetar</button>
            </div>
          </div>
          <div class="legend" id="sbLegend" style="margin-top:14px"></div>
          <div class="pop-wrap"><div id="sbChart"></div><div class="pop-cap"> <span>geração 0</span><span>evolução da população</span><span>agora</span></div> </div>
          <p class="side-title">Média de pontos na última geração</p>
          <div class="avgs" id="sbAvgs"><p class="muted" style="font-size:14px;margin:0">Avance uma geração para ver as médias.</p></div>
        </div>
      </div>
    </article>
    <article class="frame" data-frame="1">
      <div class="ed">
        <p class="kicker">Fechamento</p>
        <h4 style="font-size:clamp(26px,4.4cqi,42px)">Por que desenhamos o <span data-community-short>Fruto</span> assim</h4>
        <p class="ed-lede">Os três pilares deste jogo não são teoria solta. Foram eles que decidiram como a <span data-community>Comunidade Fruto</span> funciona — uma comunidade de autonomia intelectual, metacognição e autocrítica.</p>
        <div class="pillar">
          <div class="n">01</div>
          <div>
            <p class="map">Permanecer na roda → convívio repetido</p>
            <h5>Grupos contínuos no lugar de comentários descartáveis</h5>
            <p>Comentário é encontro de uma rodada: a investigação perde antes de começar. Por isso o Fruto é feito de espaços onde as mesmas pessoas se reencontram: o grupo <b>A Semente 🌱</b>, com debate semanal e tema votado; a <b>Escuta Ativa</b>, para quem vive ou viveu conflitos ligados à religião; e o <b>DedoBate</b>, debate ao vivo com tese combinada antes e a plateia como júri, com a primeira edição em preparação.</p>
            <p class="m">Na Etapa 4, cinco rodadas bastaram para virar o jogo. Convívio é o que dá rodadas à conversa.</p>
          </div>
        </div>
        <div class="pillar">
          <div class="n">02</div>
          <div>
            <p class="map">A refutação como lucro → repertório construído junto</p>
            <h5>Corrigir uma ideia precisa valer mais do que vencer</h5>
            <p>Para isso, a conversa precisa de material. O Fruto oferece um acervo de mais de 500 livros, <b>Guias de leitura e fricção</b> em texto e audiobook e pautas escolhidas por enquete. Depois de cada debate, uma <b>análise espelho</b> mostra como os argumentos foram construídos — dos dois lados.</p>
            <p class="m">É o Górgias aplicado: sair da conversa com um erro a menos conta como ganho.</p>
          </div>
        </div>
        <div class="pillar">
          <div class="n">03</div>
          <div>
            <p class="map">Baixo ruído → segurança sem tribunal</p>
            <h5>Ruído se reduz com regra, não com expulsão</h5>
            <p>No debate, a vez de falar é pedida e a fala é por áudio: o tom de voz reduz a má leitura que o texto cria. Afirmação sem checagem é marcada como “ainda sem fonte”, não como mentira. O critério é o mesmo para quem está desconstruindo a fé e para religiosos que querem senso crítico: entender como uma certeza nasce — inclusive a sua.</p>
            <p class="m">É a margem de perdão do Pilar 3: um erro de leitura não vira guerra.</p>
          </div>
        </div>
        <div class="manifesto">
          <p class="big">Pessoas que separam crença e opinião de fato e evidência.</p>
          <p class="sig"><span data-community>Comunidade Fruto</span> · <span data-handle>@convertendocrente</span></p>
          <a class="btn btn-primary" data-community-link href="o-fruto.html">Conhecer a comunidade <span class="arr">→</span></a>
        </div>
      </div>
    </article>
    <article class="frame" data-frame="2">
      <div class="card-wrap">
        <div>
          <p class="kicker">Card para Stories · 1080 × 1920</p>
          <h4 style="font-size:clamp(24px,3.8cqi,36px);margin-bottom:10px">Seu diagnóstico na ágora</h4>
          <p class="muted" style="max-width:56ch">O card é gerado aqui mesmo, no seu aparelho, a partir das suas jogadas na Etapa 2. Sem nome, sem dados pessoais. </p>
          <div class="card-empty" id="cardEmpty" hidden><p style="margin:0 0 12px">Você ainda não jogou as cinco conversas da Etapa 2. O diagnóstico sai delas.</p><button class="btn btn-sm" type="button" id="cardGoS2">Jogar a Etapa 2</button></div>
          <p class="side-title">Escolha a frase do card</p>
          <div class="phrases" id="cardPhrases"></div>
          <div class="btn-row">
            <button class="btn btn-primary" type="button" id="cardDownload">Baixar PNG</button>
            <button class="btn" type="button" id="cardShare" hidden>Compartilhar</button>
          </div>
        </div>
        <div class="card-prev"><canvas id="cardCanvas" width="1080" height="1920" aria-label="Prévia do card para Stories"></canvas></div>
      </div>
    </article>
  </div>
</section>
      <div class="ftr">
        <p class="sig"><span data-initiative>Iniciativa @convertendocrente</span> · <span data-community>Comunidade Fruto</span></p>
        <p>Tudo roda no seu aparelho. Nada do que você joga é coletado ou enviado.</p>
        <p>Mecânica inspirada em <em>The Evolution of Trust</em> (Nicky Case, 2017) e nos torneios de dilema do prisioneiro de Robert Axelrod (1980). Citações de Platão em tradução livre, com a numeração de Stephanus.</p>
        <button class="link-btn" type="button" id="resetAll">Recomeçar do zero</button>
      </div>
    </div>
  </div>
</div>
`;
/* ===================== 01 · BASE ===================== */
let ROOT = null, HOST = null, SCROLLER = null;
// Endereço deste arquivo: o logo e a página da comunidade são procurados ao lado dele,
// então o jogo funciona em qualquer página do site, não só na inicial.
const BASE = (document.currentScript && document.currentScript.src) || location.href;
const near = f => { try { return new URL(f, BASE).href; } catch (e) { return f; } };
const $ = (s, r) => (r || ROOT).querySelector(s);
const $$ = (s, r) => Array.from((r || ROOT).querySelectorAll(s));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const sleep = ms => new Promise(r => setTimeout(r, REDUCED ? Math.min(ms, 40) : ms));
const MINUS = '−';
const sgn = n => (n > 0 ? '+' + n : n < 0 ? MINUS + Math.abs(n) : '0');
const nfmt = n => (n < 0 ? MINUS + Math.abs(n) : String(n));
const pctOf = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const plural = (n, s, p) => n + ' ' + (n === 1 ? s : p);
const SVGNS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs, parent) {
  const e = document.createElementNS(SVGNS, tag);
  if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
function html(str) { const t = document.createElement('template'); t.innerHTML = str.trim(); return t.content.firstElementChild; }
const store = {
  get(k, d) { try { const v = localStorage.getItem('stx.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('stx.' + k, JSON.stringify(v)); } catch (e) { /* armazenamento indisponível */ } },
  clear() { try { Object.keys(localStorage).filter(k => k.indexOf('stx.') === 0).forEach(k => localStorage.removeItem(k)); } catch (e) { /* nada */ } }
};
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = Math.random;
function shuffle(a, rng = rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
const randInt = (a, b, rng = rnd) => a + Math.floor(rng() * (b - a + 1));
/* Identidade: lida dos atributos do <jogo-socrates> no boot */
const BRAND = {
  handle: '@convertendocrente',
  community: 'Comunidade Fruto',
  communityShort: 'Fruto',
  initiative: 'Iniciativa @convertendocrente',
  logo: near('marca-480.webp'),
  link: near('o-fruto.html')
};
/* Rolagem: o módulo rola por dentro; a página só acompanha quando o topo dele some */
function innerScroll() { return !!SCROLLER && SCROLLER.scrollHeight > SCROLLER.clientHeight + 2 && getComputedStyle(SCROLLER).overflowY !== 'visible'; }
// No modo padrão, a barra do jogo fica presa no topo da tela: a rolagem desconta a altura dela.
function barH() { const b = ROOT && ROOT.querySelector('.stx-bar'); return b && getComputedStyle(b).position === 'sticky' ? b.offsetHeight : 0; }
function ensureInView() {
  if (!HOST) return;
  const r = HOST.getBoundingClientRect();
  if (r.top < -4) window.scrollBy({ top: r.top - 12, behavior: REDUCED ? 'auto' : 'smooth' });
}
function scrollModuleTop() {
  if (innerScroll()) SCROLLER.scrollTop = 0;
  ensureInView();
}
function scrollToEl(el, off) {
  if (!el) return;
  off = off == null ? 12 : off;
  if (innerScroll()) {
    const y = SCROLLER.scrollTop + el.getBoundingClientRect().top - SCROLLER.getBoundingClientRect().top - off;
    SCROLLER.scrollTo({ top: Math.max(0, y), behavior: REDUCED ? 'auto' : 'smooth' });
  } else {
    const y = el.getBoundingClientRect().top + window.scrollY - off - barH();
    window.scrollTo({ top: Math.max(0, y), behavior: REDUCED ? 'auto' : 'smooth' });
  }
}
/* Motor de animação compartilhado */
const Tween = { items: new Set(), raf: 0 };
Tween.run = function (fn, dur) {
  return new Promise(res => {
    Tween.items.add({ fn, dur: Math.max(1, REDUCED ? 1 : dur), t0: performance.now(), res });
    if (!Tween.raf) Tween.raf = requestAnimationFrame(Tween.tick);
  });
};
Tween.tick = function (now) {
  Tween.items.forEach(it => {
    const t = clamp((now - it.t0) / it.dur, 0, 1);
    try { it.fn(t); } catch (e) { /* uma animação com erro não trava as outras */ }
    if (t >= 1) { Tween.items.delete(it); it.res(); }
  });
  Tween.raf = Tween.items.size ? requestAnimationFrame(Tween.tick) : 0;
};
/* O módulo só anima enquanto está na tela */
const Visible = {
  on: true,
  init() {
    if (!('IntersectionObserver' in window)) return;
    new IntersectionObserver(es => {
      this.on = es[es.length - 1].isIntersecting;
      if (this.on) { Tilt.kick(); NET.kick(); } else Sound.nap(3000);
    }, { threshold: 0 }).observe(HOST);
  }
};
const ICON = {
  soundOn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"> <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6"/> <path d="M18.3 6.5a8 8 0 0 1 0 11"/></svg>',
  soundOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"> <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/> </svg>'
};
/* ===================== 02 · SOM 3D (Web Audio espacializado, sem arquivos) =====================
   Ouvinte no centro, olhando para a frente (−z). x: esquerda/direita · y: altura · z: profundidade.
   PannerNode com HRTF; sem ele, StereoPanner; sem os dois, som direto. */
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const SILENT_WAV = 'data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';
const Sound = {
  ctx: null, out: null, mode: 'none', on: store.get('sound', true), noiseBuf: null, unmuted: false, napT: 0,
  // iPhone: som gerado na hora fica mudo com a chave do silencioso ligada (o site já passou por isso).
  // O tipo "playback" (Safari 16.4 em diante) faz o jogo tocar como um vídeo tocaria.
  // Em iPhone mais antigo, tocar um áudio mudo curto dentro do toque tem o mesmo efeito.
  session() {
    try {
      const s = navigator.audioSession;
      if (s) { if (s.type !== 'playback') s.type = 'playback'; return; }
    } catch (e) { /* segue para a reserva */ }
    if (this.unmuted || !IOS) return;
    this.unmuted = true;
    try {
      const a = document.createElement('audio');
      a.setAttribute('playsinline', ''); a.setAttribute('x-webkit-airplay', 'deny');
      a.src = SILENT_WAV;
      const p = a.play(); if (p && p.catch) p.catch(() => {});
    } catch (e) { /* sem efeito */ }
  },
  ensure() {
    if (!this.on) return null;
    clearTimeout(this.napT);
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.session();
      try { this.ctx = new AC(); } catch (e) { return null; }
      const c = this.ctx;
      const comp = c.createDynamicsCompressor();
      try { comp.threshold.value = -16; comp.ratio.value = 3; } catch (e) { /* padrão */ }
      this.out = c.createGain();
      this.out.gain.value = 0.62;
      this.out.connect(comp); comp.connect(c.destination);
      this.mode = typeof c.createPanner === 'function' ? 'hrtf' : (typeof c.createStereoPanner === 'function' ? 'stereo' : 'mono');
      const L = c.listener;
      try {
        if (L.positionX) {
          L.positionX.value = 0; L.positionY.value = 0; L.positionZ.value = 0;
          L.forwardX.value = 0; L.forwardY.value = 0; L.forwardZ.value = -1;
          L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
        } else if (L.setPosition) { L.setPosition(0, 0, 0); L.setOrientation(0, 0, -1, 0, 1, 0); }
      } catch (e) { this.mode = typeof c.createStereoPanner === 'function' ? 'stereo' : 'mono'; }
    }
    if (this.ctx.state !== 'running') { this.session(); try { this.ctx.resume().catch(() => {}); } catch (e) { /* segue */ } } // suspenso ou interrompido (ligação, Siri)
    return this.ctx;
  },
  // Fora da tela ou com a aba escondida, o áudio dorme (economiza bateria); o próximo toque acorda.
  nap(delay) {
    clearTimeout(this.napT);
    this.napT = setTimeout(() => { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }, delay || 0);
  },
  // Um ponto no espaço que pode se mover. path = [[segundos, x, y, z], ...]
  space(t0, path) {
    const c = this.ctx;
    if (REDUCED) { const mid = path[Math.floor((path.length - 1) / 2)]; path = [[0, mid[1], mid[2], mid[3]]]; }
    const p0 = path[0];
    if (this.mode === 'hrtf') {
      try {
        const pn = c.createPanner();
        pn.panningModel = 'HRTF'; pn.distanceModel = 'inverse';
        pn.refDistance = 1; pn.maxDistance = 40; pn.rolloffFactor = 0.85;
        if (pn.positionX) {
          pn.positionX.setValueAtTime(p0[1], t0); pn.positionY.setValueAtTime(p0[2], t0); pn.positionZ.setValueAtTime(p0[3], t0);
          for (let i = 1; i < path.length; i++) {
            const q = path[i], tt = t0 + q[0];
            pn.positionX.linearRampToValueAtTime(q[1], tt); pn.positionY.linearRampToValueAtTime(q[2], tt); pn.positionZ.linearRampToValueAtTime(q[3], tt);
          }
        } else if (pn.setPosition) {
          pn.setPosition(p0[1], p0[2], p0[3]);
          path.slice(1).forEach(q => setTimeout(() => { try { pn.setPosition(q[1], q[2], q[3]); } catch (e) { /* nada */ } }, Math.max(0, (t0 - c.currentTime + q[0]) * 1000)));
        }
        pn.connect(this.out);
        return pn;
      } catch (e) { this.mode = typeof c.createStereoPanner === 'function' ? 'stereo' : 'mono'; }
    }
    if (this.mode === 'stereo') {
      const sp = c.createStereoPanner(), pan = x => clamp(x / 1.6, -1, 1);
      sp.pan.setValueAtTime(pan(p0[1]), t0);
      path.slice(1).forEach(q => sp.pan.linearRampToValueAtTime(pan(q[1]), t0 + q[0]));
      sp.connect(this.out);
      return sp;
    }
    return this.out;
  },
  voice(dest, freq, t, dur, o) {
    o = o || {};
    const c = this.ctx, osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.glide) osc.frequency.exponentialRampToValueAtTime(o.glide, t + dur);
    if (o.vib && !REDUCED) { // vibrato: a mensagem perde a forma
      const lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = o.vibRate || 6.5; lg.gain.value = o.vib;
      lfo.connect(lg); lg.connect(osc.detune); lfo.start(t); lfo.stop(t + dur + 0.05);
    }
    const peak = o.gain || 0.2, a = o.attack || 0.01;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = osc;
    if (o.lp) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.setValueAtTime(o.lp, t);
      if (o.lpTo) f.frequency.exponentialRampToValueAtTime(o.lpTo, t + dur);
      osc.connect(f); node = f;
    }
    node.connect(g); g.connect(dest);
    osc.start(t); osc.stop(t + dur + 0.05);
  },
  hiss(dest, t, dur, gain, lp) { // sopro curto (o ar do salto)
    const c = this.ctx;
    if (!this.noiseBuf) {
      this.noiseBuf = c.createBuffer(1, Math.floor(c.sampleRate * 0.6), c.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; f.type = 'bandpass'; f.frequency.setValueAtTime(lp || 900, t); f.frequency.exponentialRampToValueAtTime(260, t + dur); f.Q.value = 0.8;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain || 0.12, t + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t); s.stop(t + dur + 0.05);
  },
  // Posição horizontal de um elemento na tela, em metros virtuais (−1.6 a 1.6)
  xOf(el) {
    if (!el || !el.getBoundingClientRect) return 0;
    const r = el.getBoundingClientRect(), w = window.innerWidth || 1;
    return clamp(((r.left + r.width / 2) / w - 0.5) * 3.2, -1.6, 1.6);
  },
  play(kind, o) {
    const c = this.ensure();
    if (!c) return;
    o = o || {};
    const t = c.currentTime + 0.012 + (o.delay || 0);
    const xa = o.x == null ? -1.1 : o.x, xb = o.x2 == null ? 1.1 : o.x2;
    switch (kind) {
      case 'coop': { // acorde claro que sai de quem pergunta e se encontra no centro
        const sp = this.space(t, [[0, xa, 0, -1.25], [0.55, 0, 0.05, -1.0]]);
        [523.25, 659.25, 783.99].forEach((f, i) => this.voice(sp, f, t + i * 0.014, 0.8, { type: 'triangle', gain: 0.1 }));
        this.voice(sp, 1046.5, t + 0.02, 0.55, { gain: 0.03 });
        break;
      }
      case 'cheat': { // pulso grave e rítmico que atravessa para o lado do outro
        const sp = this.space(t, [[0, xa, 0, -1.5], [0.22, xb, -0.05, -0.75]]);
        [0, 0.085, 0.17].forEach((d, i) => {
          this.voice(sp, 98, t + d, 0.13, { type: 'square', gain: 0.12 - i * 0.025, lp: 380, attack: 0.004 });
          this.voice(sp, 55, t + d, 0.2, { gain: 0.22 - i * 0.05, attack: 0.004 });
        });
        break;
      }
      case 'leap': { // o salto de Trasímaco: vem do canto, ganha velocidade e invade o centro, perto de você
        const sp = this.space(t, [[0, 2.6, 0.2, -4.4], [0.42, 0.4, 0.45, -1.2], [0.6, 0, 0.5, -0.42]]);
        [0, 0.17, 0.3, 0.39, 0.46].forEach((d, i) => {
          this.voice(sp, 92 - i * 4, t + d, 0.16, { type: 'square', gain: 0.07 + i * 0.022, lp: 420, attack: 0.004 });
          this.voice(sp, 52, t + d, 0.24, { gain: 0.12 + i * 0.03, attack: 0.004 });
        });
        this.hiss(sp, t, 0.6, 0.11, 1300);
        break;
      }
      case 'gain': { // ganho mútuo: limpo, equilibrado, no centro
        const sp = this.space(t, [[0, 0, 0.1, -1.0]]);
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.voice(sp, f, t + i * 0.075, 0.32, { type: 'triangle', gain: 0.085 }));
        break;
      }
      case 'betray': { // traição sofrida: desce do lado de quem atacou até você
        const sp = this.space(t, [[0, xb, 0, -1.25], [0.6, xa * 0.7, -0.1, -1.0]]);
        this.voice(sp, 440, t, 0.62, { gain: 0.11, glide: 277.18 });
        this.voice(sp, 220, t + 0.04, 0.58, { type: 'triangle', gain: 0.045, glide: 138.59 });
        break;
      }
      case 'flat': { // lacre contra lacre: dois baques, um de cada lado, e nada no meio
        const l = this.space(t, [[0, -1.35, 0, -1.1]]), r = this.space(t, [[0, 1.35, 0, -1.1]]);
        this.voice(l, 196, t, 0.26, { type: 'triangle', gain: 0.06, lp: 900 });
        this.voice(r, 185, t + 0.02, 0.26, { type: 'triangle', gain: 0.06, lp: 900 });
        break;
      }
      case 'noise': { // ruído de leitura: o acorde sai limpo, mas se desloca, oscila e perde o brilho no caminho
        const sp = this.space(t, [[0, -1.0, 0, -1.2], [0.18, 0.9, 0.35, -1.7], [0.36, -0.5, -0.25, -0.9], [0.56, 1.25, 0.1, -1.5], [0.75, 0.35, -0.3, -2.1]]);
        [523.25, 659.25, 783.99].forEach((f, i) => this.voice(sp, f * (i === 1 ? 1.012 : 1), t + i * 0.012, 0.78, { type: 'triangle', gain: 0.075, vib: 32 + i * 8, vibRate: 6 + i, lp: 5200, lpTo: 650 }));
        break;
      }
      case 'reveal': { // a máscara cai: dois toques vindos da carta
        const sp = this.space(t, [[0, xa, 0.2, -1.2], [0.4, xa * 0.6, 0.1, -0.9]]);
        this.voice(sp, 783.99, t, 0.35, { type: 'triangle', gain: 0.07 });
        this.voice(sp, 1174.66, t + 0.09, 0.45, { type: 'triangle', gain: 0.06 });
        break;
      }
      case 'out': { // alguém sai da arena: um toque grave no ponto dele
        const sp = this.space(t, [[0, xa, 0, o.z == null ? -1.2 : o.z]]);
        this.voice(sp, 146.83, t, 0.18, { type: 'triangle', gain: 0.05, lp: 700 });
        break;
      }
      case 'in': { // alguém ganha um seguidor: um toque agudo no ponto dele
        const sp = this.space(t, [[0, xa, 0.1, o.z == null ? -1.2 : o.z]]);
        this.voice(sp, 1318.5, t, 0.12, { gain: 0.03 });
        break;
      }
      case 'tick': {
        const sp = this.space(t, [[0, o.x == null ? 0 : o.x, 0, -1]]);
        this.voice(sp, 1320, t, 0.05, { gain: 0.025 });
        break;
      }
    }
  },
  set(on) {
    this.on = on; store.set('sound', on);
    if (on) { this.ensure(); this.play('tick'); this.hint(); }
    else if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
    this.paint();
  },
  hint() {
    if (store.get('hint3d', false)) return;
    store.set('hint3d', true);
    const h = $('#soundHint');
    h.classList.add('on');
    setTimeout(() => h.classList.remove('on'), 4200);
  },
  paint() {
    const b = $('#soundBtn');
    b.innerHTML = this.on ? ICON.soundOn : ICON.soundOff;
    b.setAttribute('aria-pressed', String(this.on));
    b.setAttribute('aria-label', this.on ? 'Som 3D ligado. Toque para silenciar.' : 'Som 3D desligado. Toque para ligar.');
    b.title = this.on ? 'Som 3D ligado (melhor com fone)' : 'Som desligado';
  },
  init() {
    this.paint();
    $('#soundBtn').addEventListener('click', () => this.set(!this.on));
    // Liga o áudio no primeiro gesto que o navegador aceita: clique do mouse, toque solto (não a rolagem) ou tecla.
    const unlock = e => {
      if (e.type === 'pointerdown' && e.pointerType !== 'mouse') return;
      ['pointerdown', 'pointerup', 'keydown'].forEach(t => ROOT.removeEventListener(t, unlock, true));
      if (this.on) { this.ensure(); this.hint(); }
    };
    ['pointerdown', 'pointerup', 'keydown'].forEach(t => ROOT.addEventListener(t, unlock, true));
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.nap(0); });
  }
};
/* ===================== 03 · MOVIMENTO DO CELULAR E INCLINAÇÃO 3D ===================== */
// Lê a inclinação do aparelho quando o navegador entrega (o site já pede a permissão no iPhone).
const Motion = {
  x: 0, y: 0, last: 0, baseG: null, baseB: null,
  init() {
    if (!window.DeviceOrientationEvent || REDUCED) return;
    window.addEventListener('deviceorientation', e => {
      if (e.gamma == null || e.beta == null) return;
      if (this.baseG === null) { this.baseG = e.gamma; this.baseB = e.beta; }
      this.baseG += (e.gamma - this.baseG) * 0.01; // o jeito de segurar vira o centro
      this.baseB += (e.beta - this.baseB) * 0.01;
      this.x = clamp((e.gamma - this.baseG) / 14, -1, 1);
      this.y = clamp((e.beta - this.baseB) / 14, -1, 1);
      this.last = performance.now();
      Tilt.kick(); NET.kick();
    });
  },
  fresh() { return performance.now() - this.last < 1200; }
};
// Inclina um "rig" 3D com o mouse, com arraste lateral no toque e com o movimento do celular.
class Tilt {
  constructor(zone, rig, o) {
    this.zone = zone; this.rig = rig;
    this.o = Object.assign({ max: 10, persp: 0, base: [0, 0], motion: true, after: '' }, o || {});
    this.tx = 0; this.ty = 0; this.cx = 0; this.cy = 0; this.hover = false; this.drag = false;
    if (!REDUCED) {
      zone.addEventListener('pointermove', e => {
        if (e.pointerType === 'mouse') {
          const r = zone.getBoundingClientRect();
          this.tx = clamp(((e.clientX - r.left) / r.width - 0.5) * 2, -1, 1);
          this.ty = clamp(((e.clientY - r.top) / r.height - 0.5) * 2, -1, 1);
          this.hover = true; Tilt.kick();
        } else if (this.drag) { this.tx = clamp((e.clientX - this.sx) / 80, -1, 1); Tilt.kick(); }
      });
      zone.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { this.hover = false; this.tx = 0; this.ty = 0; Tilt.kick(); } });
      zone.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { this.drag = true; this.sx = e.clientX; } });
      const end = () => { if (this.drag) { this.drag = false; this.tx = 0; this.ty = 0; Tilt.kick(); } };
      zone.addEventListener('pointerup', end);
      zone.addEventListener('pointercancel', end);
    }
    Tilt.all.add(this);
    this.apply();
  }
  apply() {
    const m = this.o.max, b = this.o.base;
    const rx = -this.cy * m * 0.75 + b[0], ry = this.cx * m + b[1];
    // a inclinação vai direto no transform (o Safari do iPhone não redesenha pela variável)
    this.rig.style.transform = (this.o.persp ? 'perspective(' + this.o.persp + 'px) ' : '') + 'rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)' + (this.o.after ? ' ' + this.o.after : '');
  }
  frame() {
    let tx = this.tx, ty = this.ty;
    if (!this.hover && !this.drag && this.o.motion && Motion.fresh()) { tx = Motion.x; ty = Motion.y; }
    this.cx += (tx - this.cx) * 0.14; this.cy += (ty - this.cy) * 0.14;
    this.apply();
    return Math.abs(tx - this.cx) > 0.003 || Math.abs(ty - this.cy) > 0.003 || this.hover || this.drag;
  }
}
Tilt.all = new Set(); Tilt.raf = 0;
Tilt.kick = () => { if (!Tilt.raf && !REDUCED) Tilt.raf = requestAnimationFrame(Tilt.loop); };
Tilt.loop = () => {
  Tilt.raf = 0;
  if (!Visible.on) return;
  let busy = false;
  Tilt.all.forEach(t => {
    if (!t.zone.isConnected) { Tilt.all.delete(t); return; }
    if (!t.zone.getClientRects().length) return; // etapa escondida
    if (t.frame()) busy = true;
  });
  if (busy || Motion.fresh()) Tilt.raf = requestAnimationFrame(Tilt.loop);
};
/* ===================== 04 · NAVEGAÇÃO ===================== */
const STAGES = ['Prólogo', 'Uma rodada', 'Jogo repetido', 'Torneio evolutivo', 'Os 3 pilares', 'Laboratório'];
const Frames = {
  setup(stage) {
    const frames = $$('.frames > .frame', stage);
    if (!frames.length) return;
    stage._frames = frames; stage._fi = -1;
    frames.forEach((f, i) => {
      const dots = $('[data-dots]', f);
      if (dots && frames.length > 1) dots.innerHTML = frames.map((_, j) => '<i class="' + (j === i ? 'on' : '') + '"></i>').join('') + '<span style="margin-left:6px">' + (i + 1) + '/' + frames.length + '</span>';
      const nx = $('[data-next]', f); if (nx) nx.addEventListener('click', () => { Sound.play('tick'); this.show(stage, i + 1); });
      const pv = $('[data-prev]', f); if (pv) pv.addEventListener('click', () => { Sound.play('tick'); this.show(stage, i - 1); });
    });
    this.show(stage, 0, true);
  },
  show(stage, i, silent) {
    const fr = stage._frames;
    if (!fr) return;
    i = clamp(i, 0, fr.length - 1);
    const prev = stage._fi; stage._fi = i;
    fr.forEach((f, j) => f.classList.toggle('active', j === i));
    if (!silent) scrollModuleTop();
    if (stage._onFrame) stage._onFrame(i, prev);
  },
  ready(frame) { const b = frame && $('[data-next]', frame); if (b) b.classList.add('ready'); }
};
const Nav = {
  cur: -1, unlocked: clamp(store.get('unlocked', 0) | 0, 0, 5), hooks: {},
  init() {
    const ol = $('#stepList');
    STAGES.forEach((t, i) => {
      const li = document.createElement('li');
      li.innerHTML = '<button class="step" type="button" data-go="' + i + '" title="Etapa ' + i + ' · ' + t + '" aria-label="Etapa ' + i + ': ' + t + '">' + i + '</button>';
      ol.appendChild(li);
    });
    ROOT.addEventListener('click', e => {
      const go = e.target.closest('[data-go]');
      if (go) { const n = +go.dataset.go; if (n <= this.unlocked) { Sound.play('tick'); this.go(n); } return; }
      const un = e.target.closest('[data-unlock]');
      if (un) { const n = +un.dataset.unlock; Sound.play('tick'); this.unlock(n); this.go(n); }
    });
    $('#skipBtn').addEventListener('click', () => { const n = Math.min(5, this.cur + 1); this.unlock(n); this.go(n); });
    $$('.stage').forEach(st => Frames.setup(st));
  },
  unlock(n) { if (n > this.unlocked) { this.unlocked = n; store.set('unlocked', n); } this.paint(); },
  go(n, silent) {
    if (n === this.cur) { if (!silent) scrollModuleTop(); return; }
    const prev = this.cur; this.cur = n;
    if (this.hooks[prev] && this.hooks[prev].leave) this.hooks[prev].leave();
    $$('.stage').forEach(s => s.classList.toggle('active', +s.dataset.stage === n));
    this.paint();
    if (!silent) scrollModuleTop();
    if (this.hooks[n] && this.hooks[n].enter) this.hooks[n].enter();
  },
  paint() {
    $$('.step').forEach(b => {
      const i = +b.dataset.go;
      b.disabled = i > this.unlocked;
      b.classList.toggle('current', i === this.cur);
      b.classList.toggle('done', i !== this.cur && i <= this.unlocked);
      if (i === this.cur) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    $('#stepNow').textContent = this.cur >= 0 ? 'Etapa ' + this.cur + ' · ' + STAGES[this.cur] : '';
    $('#progressBar').style.width = ((this.cur + 1) / 6 * 100) + '%';
    $('#skipBtn').hidden = this.cur >= 5;
  }
};
/* ===================== 05 · PERSONAGENS (SVG expressivo) ===================== */
// Expressões: bl/br = [deslocamento vertical, inclinação da ponta interna em graus]
// eye = [abertura, pupila x, pupila y] · m = [curvatura, abertura, largura, assimetria]
const EXPR = {
  neutro:      { bl: [0, 0],   br: [0, 0],   eye: [1, 0, 0],          m: [0.08, 0, 1, 0] },
  curioso:     { bl: [-2, -4], br: [-7, 6],  eye: [1.08, 0.45, -0.15], m: [0.14, 0.04, 0.82, 0.12] },
  cooperando:  { bl: [-3, -5], br: [-3, -5], eye: [0.86, 0, 0],       m: [0.62, 0.08, 1, 0] },
  desconfiado: { bl: [3, 12],  br: [2, 13],  eye: [0.45, -0.55, 0],    m: [-0.18, 0, 0.78, 0.18] },
  traido:      { bl: [-4, -15], br: [-4, -15], eye: [1.05, 0, 0.35],   m: [-0.72, 0.16, 0.92, 0] },
  triunfante:  { bl: [-6, -6], br: [-6, -6], eye: [0.55, 0, 0],       m: [0.95, 0.5, 1.12, 0] },
  cinico:      { bl: [3, 10],  br: [-8, -4], eye: [0.55, 0.5, 0],      m: [0.38, 0, 0.92, 0.75] }
};
const GEOM = {
  socrates: { eyes: [[95, 113], [131, 113]], er: [8, 6.6], pr: 3.3, brows: [[95, 97], [131, 97]], bl: 12, bw: 4.4, mouth: [113, 164], mw: 12, hc: 4.6, ho: 6.5, mo: 0 },
  thrasy:   { eyes: [[96, 101], [128, 101]], er: [7, 5.4], pr: 2.9, brows: [[96, 87], [128, 87]], bl: 11, bw: 3.8, mouth: [112, 133], mw: 11, hc: 4, ho: 6, mo: 0 },
  listener: { eyes: [[97, 112], [127, 112]], er: [6.8, 5.6], pr: 2.8, brows: [[97, 98], [127, 98]], bl: 10.5, bw: 3.6, mouth: [112, 142], mw: 10, hc: 4, ho: 6, mo: 0 },
  mask:     { eyes: [[92, 112], [132, 112]], er: [12.5, 7.6], pr: 3.3, brows: [[92, 93], [132, 93]], bl: 15, bw: 5, mouth: [112, 158], mw: 15, hc: 6, ho: 9, mo: 0.22, mask: true }
};
const MASKS = [
  { base: '#C2694A', dark: '#6E3422', deco: 'band' },
  { base: '#4F9C8A', dark: '#245247', deco: 'crest' },
  { base: '#D6C9A8', dark: '#7F7154', deco: 'laurel' },
  { base: '#7D86B3', dark: '#3E4570', deco: 'ridge' },
  { base: '#A8834F', dark: '#5E4522', deco: 'stripes' }
];
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
// Cores explícitas (para o card em PNG), no tom do site
const PAL = { marble: '#E6E1DB', marble2: '#B9B0A7', ink: '#0B0B0B', eye: '#FAF8F5', mouth: '#1D1D1D', line: '#0B0B0B', surface2: '#1D1D1D', surface: '#151515', text2: '#B3AEAA', blue: '#60A5FA', red: '#F4515C', bg: '#0B0B0B' }; const VARS = { marble: 'var(--marble)', marble2: 'var(--marble-2)', ink: 'var(--ink)', eye: 'var(--eye)', mouth: 'var(--mouth)', line: 'var(--bust-line)', surface2: 'var(--surface-2)', surface: 'var(--surface)', text2: 'var(--text-2)', blue: 'var(--blue)', red: 'var(--red)', bg: 'var(--bg)', acc: 'var(--acc)' }; function palette(o) {
  if (!o.explicit) return k => VARS[k];
  const acc = o.sophist ? PAL.red : (o.accHex || PAL.blue);
  return k => (k === 'acc' ? acc : PAL[k]);
}
const cloneE = e => ({ bl: e.bl.slice(), br: e.br.slice(), eye: e.eye.slice(), m: e.m.slice() });
const mixE = (a, b, t) => ({
  bl: a.bl.map((v, i) => lerp(v, b.bl[i], t)), br: a.br.map((v, i) => lerp(v, b.br[i], t)),
  eye: a.eye.map((v, i) => lerp(v, b.eye[i], t)), m: a.m.map((v, i) => lerp(v, b.m[i], t))
});
const f1 = v => (Math.round(v * 10) / 10).toString();
function feat(g, p, blink) {
  blink = blink == null ? 1 : blink;
  const brow = (i, b) => {
    const cx = g.brows[i][0], y = g.brows[i][1] + b[0];
    const k = (i === 0 ? 1 : -1) * b[1] * Math.PI / 180;
    const dx = Math.cos(k) * g.bl, dy = Math.sin(k) * g.bl;
    return 'M' + f1(cx - dx) + ' ' + f1(y - dy) + ' Q' + f1(cx) + ' ' + f1(y - 3.2) + ' ' + f1(cx + dx) + ' ' + f1(y + dy);
  };
  const eyes = g.eyes.map(([cx, cy]) => {
    const open = clamp(p.eye[0] * blink, 0.06, 1.3);
    const rx = g.er[0], ry = Math.max(0.4, g.er[1] * open);
    return {
      cx, cy, rx, ry,
      px: cx + p.eye[1] * rx * 0.42, py: cy + p.eye[2] * ry * 0.45,
      pr: g.pr, pry: Math.min(g.pr, ry * 0.85),
      lid: 'M' + f1(cx - rx) + ' ' + cy + ' A' + rx + ' ' + f1(ry) + ' 0 0 1 ' + f1(cx + rx) + ' ' + cy
    };
  });
  const mx = g.mouth[0], my = g.mouth[1];
  const c = p.m[0], o = Math.max(0, p.m[1] + g.mo), W = g.mw * p.m[2], a = p.m[3];
  const yL = my - c * g.hc + a * g.hc * 0.9, yR = my - c * g.hc - a * g.hc * 1.25;
  const qx = mx + a * W * 0.22, c1 = my + c * g.hc - o * g.ho * 0.25, c2 = my + c * g.hc + o * g.ho * 1.7 + 1.3;
  const m = 'M' + f1(mx - W) + ' ' + f1(yL) + ' Q' + f1(qx) + ' ' + f1(c1) + ' ' + f1(mx + W) + ' ' + f1(yR) + ' Q' + f1(qx) + ' ' + f1(c2) + ' ' + f1(mx - W) + ' ' + f1(yL) + 'Z';
  return { bl: brow(0, p.bl), br: brow(1, p.br), eyes, m };
}
function featureSVG(g, p, C) {
  const f = feat(g, p, 1), M = !!g.mask;
  const sclera = M ? '#070707' : C('eye'), pupil = M ? '#EFEAE4' : C('ink');
  const browC = M ? 'rgba(0,0,0,.62)' : C('ink'), lidC = M ? 'rgba(0,0,0,.5)' : C('ink');
  let s = '';
  f.eyes.forEach((e, i) => {
    s += '<ellipse class="f-e' + i + '" cx="' + e.cx + '" cy="' + e.cy + '" rx="' + e.rx + '" ry="' + f1(e.ry) + '" style="fill:' + sclera + '"/>';
    s += '<ellipse class="f-p' + i + '" cx="' + f1(e.px) + '" cy="' + f1(e.py) + '" rx="' + e.pr + '" ry="' + f1(e.pry) + '" style="fill:' + pupil + '"/>';
    s += '<path class="f-l' + i + '" d="' + e.lid + '" style="fill:none;stroke:' + lidC + ';stroke-width:' + (M ? 2.2 : 1.6) + ';stroke-linecap:round"/>';
  });
  s += '<path class="f-bl" d="' + f.bl + '" style="fill:none;stroke:' + browC + ';stroke-width:' + g.bw + ';stroke-linecap:round"/>';
  s += '<path class="f-br" d="' + f.br + '" style="fill:none;stroke:' + browC + ';stroke-width:' + g.bw + ';stroke-linecap:round"/>';
  const mc = M ? '#070707' : C('mouth');
  s += '<path class="f-m" d="' + f.m + '" style="fill:' + mc + ';stroke:' + mc + ';stroke-width:1.6;stroke-linejoin:round"/>';
  return s;
}
let BUST_ID = 0;
function svgOpen(o, cls, label) {
  const size = o.explicit ? ' width="' + (o.w || 448) + '" height="' + (o.h || 528) + '"' : '';
  const a11y = label ? ' role="img" aria-label="' + label + '"' : ' aria-hidden="true" focusable="false"';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 224 264"' + size + ' class="' + cls + '"' + a11y + '>';
}
function socratesSVG(o) {
  const C = palette(o), id = 'sb' + (++BUST_ID), p = EXPR[o.expr || 'curioso'];
  const S = (k, extra) => 'style="' + k + (extra ? ';' + extra : '') + '"';
  const halo = o.explicit ? PAL.blue : 'var(--blue)';
  const cls = 'bust soc' + (o.lantern === false ? ' lantern-off' : '') + (o.sophist ? ' is-sophist' : '');
  const lanternOff = o.explicit && o.lantern === false;
  let s = svgOpen(o, cls, 'Sócrates, busto com barba, segurando uma lanterna');
  s += '<defs><radialGradient id="' + id + 'h" cx="50%" cy="50%" r="50%"><stop offset="0" style="stop-color:' + halo + ';stop-opacity:.6"/><stop offset=".45" style="stop-color:' + halo + ';stop-opacity:.18"/><stop offset="1" style="stop-color:' + halo + ';stop-opacity:0"/></radialGradient></defs>';
  s += '<g class="lantern">' + (lanternOff || o.noHalo ? '' : '<circle class="halo" cx="186" cy="210" r="64" fill="url(#' + id + 'h)"/>') + '</g>';
  s += '<path d="M26 264 L34 232 Q44 210 78 202 L146 202 Q176 208 188 226 L198 264 Z" ' + S('fill:' + C('surface2') + ';stroke:' + C('acc') + ';stroke-width:1.6') + ' class="acc-s"/>';
  s += '<path d="M40 222 Q70 204 104 204 L98 214 Q68 214 46 232 Z" class="acc-f" ' + S('fill:' + C('acc') + ';opacity:.22') + '/>';
  s += '<path d="M60 207 L132 264 M82 203 L156 264 M48 215 Q86 236 104 264" class="acc-s" ' + S('fill:none;stroke:' + C('acc') + ';stroke-width:1.1;opacity:.45') + '/>';
  s += '<path d="M98 186 L98 206 Q113 212 128 206 L128 186 Z" ' + S('fill:' + C('marble2')) + '/>';
  s += '<ellipse cx="68" cy="122" rx="7" ry="11" ' + S('fill:' + C('marble') + ';stroke:' + C('line') + ';stroke-width:.8') + '/>';
  s += '<ellipse cx="158" cy="122" rx="7" ry="11" ' + S('fill:' + C('marble') + ';stroke:' + C('line') + ';stroke-width:.8') + '/>';
  s += '<path d="M66 94 Q57 112 63 133 Q70 142 75 130 Q68 116 75 99 Z M160 94 Q169 112 163 133 Q156 142 151 130 Q158 116 151 99 Z" ' + S('fill:' + C('marble2') + ';stroke:' + C('line') + ';stroke-width:.7') + '/>';
  s += '<ellipse cx="113" cy="118" rx="45" ry="52" ' + S('fill:' + C('marble') + ';stroke:' + C('line') + ';stroke-width:1.1') + '/>';
  s += '<path d="M97 86 Q113 81 129 86 M101 79 Q113 76 125 79" ' + S('fill:none;stroke:' + C('marble2') + ';stroke-width:1.3;stroke-linecap:round') + '/>';
  s += '<path d="M70 126 Q70 156 84 180 Q98 200 113 207 Q128 200 142 180 Q156 156 156 126 Q150 144 138 151 Q126 157 113 155 Q100 157 88 151 Q76 144 70 126 Z" ' + S('fill:' + C('marble2') + ';stroke:' + C('line') + ';stroke-width:.9') + '/>';
  s += '<path d="M113 158 L113 204 M97 156 L92 193 M129 156 L134 193 M83 149 L80 173 M143 149 L146 173" ' + S('fill:none;stroke:' + C('line') + ';stroke-width:.8;opacity:.32') + '/>';
  s += '<path d="M107 112 Q103 128 98 135 Q105 143 113 141 Q121 143 128 135 Q123 128 119 112" ' + S('fill:' + C('marble') + ';stroke:' + C('line') + ';stroke-width:1') + '/>';
  s += '<ellipse cx="106" cy="137" rx="2.4" ry="1.5" ' + S('fill:' + C('ink') + ';opacity:.55') + '/><ellipse cx="120" cy="137" rx="2.4" ry="1.5" ' + S('fill:' + C('ink') + ';opacity:.55') + '/>';
  s += '<path d="M91 153 Q102 145 113 150 Q124 145 135 153 Q124 151 113 156 Q102 151 91 153 Z" ' + S('fill:' + C('marble2') + ';stroke:' + C('line') + ';stroke-width:.8') + '/>';
  s += featureSVG(GEOM.socrates, p, C);
  s += '<path d="M164 240 L172 200 Q176 191 186 193 L193 197 L183 242 Z" class="acc-s" ' + S('fill:' + C('surface2') + ';stroke:' + C('acc') + ';stroke-width:1.4') + '/>';
  s += '<g class="lantern">';
  s += '<g class="rays" ' + S('stroke:' + halo + ';stroke-width:1.6;stroke-linecap:round;fill:none' + (lanternOff ? ';opacity:0' : '')) + '><path d="M205 205 L214 202 M205 216 L215 219 M168 205 L159 202 M168 216 L158 219 M186 232 L186 240"/></g>';
  s += '<circle cx="186" cy="182" r="4.2" ' + S('fill:none;stroke:' + C('text2') + ';stroke-width:1.6') + '/>';
  s += '<path d="M176 197 L186 189 L196 197 Z" ' + S('fill:' + C('text2')) + '/>';
  s += '<rect x="177" y="197" width="18" height="26" rx="2" ' + S('fill:' + (lanternOff ? 'rgba(179,174,170,.08)' : 'rgba(96,165,250,.16)') + ';stroke:' + C('text2') + ';stroke-width:1.4') + '/>';
  s += '<path d="M186 197 L186 223" ' + S('stroke:' + C('text2') + ';stroke-width:.9') + '/>';
  s += '<path class="flame" d="M186 203 Q192 210 186 218 Q180 210 186 203 Z" ' + S('fill:' + (lanternOff ? '#3A3A3A' : halo)) + '/>';
  s += '<ellipse cx="186" cy="212" rx="1.6" ry="2.6" ' + S('fill:#fff;opacity:' + (lanternOff ? 0 : 0.85)) + ' class="flame-core"/>';
  s += '<rect x="175" y="223" width="22" height="4" rx="1" ' + S('fill:' + C('text2')) + '/>';
  s += '</g>';
  s += '<ellipse cx="186" cy="188" rx="8.5" ry="7.5" ' + S('fill:' + C('marble') + ';stroke:' + C('line') + ';stroke-width:.8') + '/>';
  return s + '</svg>';
}
function thrasySVG(o) {
  const C = palette(Object.assign({}, o, { accHex: PAL.red })), p = EXPR[o.expr || 'cinico'];
  const S = k => 'style="' + k + '"';
  let s = svgOpen(o, 'bust thr', 'Trasímaco, busto sobre um pedestal, segurando um pergaminho');
  const acc = o.explicit ? PAL.red : 'var(--red)';
  s += '<rect x="46" y="212" width="132" height="10" ' + S('fill:' + C('surface2') + ';stroke:' + acc + ';stroke-width:1.4') + '/>';
  s += '<rect x="56" y="222" width="112" height="42" ' + S('fill:' + C('surface') + ';stroke:' + acc + ';stroke-width:1.2') + '/>';
  s += '<path d="M70 226 V262 M84 226 V262 M98 226 V262 M112 226 V262 M126 226 V262 M140 226 V262 M154 226 V262" ' + S('stroke:' + acc + ';stroke-width:1;opacity:.35') + '/>';
  s += '<path d="M60 212 Q66 186 96 178 L128 178 Q158 186 164 212 Z" ' + S('fill:' + C('surface2') + ';stroke:' + acc + ';stroke-width:1.6') + '/>';
  s += '<path d="M76 192 Q112 206 150 190" ' + S('fill:none;stroke:' + acc + ';stroke-width:1.1;opacity:.5') + '/>';
  s += '<path d="M100 146 L100 180 Q112 186 124 180 L124 146 Z" ' + S('fill:' + C('marble2')) + '/>';
  s += '<g transform="rotate(-4 112 104)">';
  s += '<ellipse cx="73" cy="106" rx="6" ry="9" ' + S('fill:' + C('marble') + ';stroke:' + C('line') + ';stroke-width:.8') + '/><ellipse cx="151" cy="106" rx="6" ry="9" ' + S('fill:' + C('marble') + ';stroke:' + C('line') + ';stroke-width:.8') + '/>';
  s += '<ellipse cx="112" cy="104" rx="40" ry="46" ' + S('fill:' + C('marble') + ';stroke:' + C('line') + ';stroke-width:1.1') + '/>';
  let curls = '';
  for (let a = 192; a <= 348; a += 13) { const r = a * Math.PI / 180; curls += '<circle cx="' + f1(112 + 41 * Math.cos(r)) + '" cy="' + f1(100 + 44 * Math.sin(r)) + '" r="8.2"/>'; }
  for (let a = 222; a <= 318; a += 16) { const r = a * Math.PI / 180; curls += '<circle cx="' + f1(112 + 30 * Math.cos(r)) + '" cy="' + f1(98 + 33 * Math.sin(r)) + '" r="6.4"/>'; }
  s += '<g ' + S('fill:' + C('marble2') + ';stroke:' + C('line') + ';stroke-width:.7') + '>' + curls + '</g>';
  s += '<path d="M112 93 L106 118 Q112 123 118 119" ' + S('fill:none;stroke:' + C('line') + ';stroke-width:1.4;stroke-linecap:round;stroke-linejoin:round') + '/>';
  s += '<path d="M80 120 Q82 146 98 160 Q106 166 112 173 Q118 166 126 160 Q142 146 144 120 Q136 134 124 140 Q112 144 100 140 Q88 134 80 120 Z" ' + S('fill:' + C('marble2') + ';stroke:' + C('line') + ';stroke-width:.9') + '/>';
  s += '<path d="M112 146 L112 170 M100 144 L98 160 M124 144 L126 160" ' + S('fill:none;stroke:' + C('line') + ';stroke-width:.8;opacity:.3') + '/>';
  s += featureSVG(GEOM.thrasy, p, C);
  s += '</g>';
  s += '<g transform="rotate(-18 50 160)">';
  s += '<path d="M26 156 L78 156 L74 199 Q52 204 30 199 Z" ' + S('fill:' + C('marble') + ';stroke:' + C('line') + ';stroke-width:.8') + '/>';
  s += '<path d="M34 167 H68 M34 175 H71 M34 183 H62 M34 191 H69" ' + S('stroke:' + acc + ';stroke-width:1.5;stroke-linecap:round') + '/>';
  s += '<rect x="20" y="146" width="64" height="13" rx="6.5" ' + S('fill:' + C('marble2') + ';stroke:' + C('line') + ';stroke-width:1') + '/>';
  s += '<ellipse cx="52" cy="152" rx="8.5" ry="7.5" ' + S('fill:' + C('marble') + ';stroke:' + C('line') + ';stroke-width:.8') + '/>';
  s += '</g>';
  return s + '</svg>';
}
function listenerSVG(o) {
  const C = palette(o), p = EXPR[o.expr || 'curioso'];
  const S = k => 'style="' + k + '"';
  let s = svgOpen(o, 'bust lis', 'Ouvinte de boa-fé, busto de cabelo curto');
  s += '<path d="M30 264 L38 230 Q50 208 84 202 L140 202 Q174 208 186 230 L194 264 Z" ' + S('fill:' + C('surface2') + ';stroke:' + C('text2') + ';stroke-width:1.4') + '/>';
  s += '<path d="M62 210 L120 264 M86 204 L150 264" ' + S('fill:none;stroke:' + C('text2') + ';stroke-width:1;opacity:.35') + '/>';
  s += '<path d="M98 176 L98 206 Q112 212 126 206 L126 176 Z" ' + S('fill:' + C('marble2')) + '/>';
  s += '<ellipse cx="70" cy="117" rx="6.5" ry="10" ' + S('fill:' + C('marble') + ';stroke:' + C('line') + ';stroke-width:.8') + '/><ellipse cx="154" cy="117" rx="6.5" ry="10" ' + S('fill:' + C('marble') + ';stroke:' + C('line') + ';stroke-width:.8') + '/>';
  s += '<ellipse cx="112" cy="114" rx="42" ry="48" ' + S('fill:' + C('marble') + ';stroke:' + C('line') + ';stroke-width:1.1') + '/>';
  s += '<path d="M70 108 Q69 64 112 61 Q155 64 154 108 Q148 85 128 80 Q112 92 93 82 Q76 89 70 108 Z" ' + S('fill:' + C('marble2') + ';stroke:' + C('line') + ';stroke-width:.8') + '/>';
  s += '<path d="M112 108 L107 128 Q112 132 117 129" ' + S('fill:none;stroke:' + C('line') + ';stroke-width:1.3;stroke-linecap:round;stroke-linejoin:round') + '/>';
  s += featureSVG(GEOM.listener, p, C);
  return s + '</svg>';
}
// Máscara em duas camadas: atrás, o rosto escuro; na frente, a máscara (com as expressões)
function maskInner(o) {
  const M = MASKS[o.mask || 0], p = EXPR[o.expr || 'neutro'], C = palette(o);
  const S = k => 'style="' + k + '"', d = M.dark;
  let back = '';
  back += '<path d="M28 264 L36 228 Q50 206 86 200 L138 200 Q174 206 188 228 L196 264 Z" ' + S('fill:' + C('surface2') + ';stroke:' + d + ';stroke-width:1.5') + '/>';
  back += '<path d="M58 214 L112 250 L166 214" ' + S('fill:none;stroke:' + M.base + ';stroke-width:1.2;opacity:.5') + '/>';
  back += '<ellipse cx="112" cy="120" rx="54" ry="64" ' + S('fill:#080808;stroke:' + d + ';stroke-width:1;stroke-opacity:.5') + '/>';
  back += '<path d="M58 112 Q42 126 40 154 M166 112 Q182 126 184 154" ' + S('fill:none;stroke:' + d + ';stroke-width:2.6;stroke-linecap:round') + '/>';
  let front = '';
  front += '<path d="M112 50 C158 50 174 86 172 118 C170 160 150 198 112 204 C74 198 54 160 52 118 C50 86 66 50 112 50 Z" ' + S('fill:' + M.base + ';stroke:' + d + ';stroke-width:1.6') + '/>';
  front += '<path d="M58 136 C66 172 86 196 112 200 C138 196 158 172 166 136 C150 168 132 180 112 182 C92 180 74 168 58 136 Z" ' + S('fill:' + d + ';opacity:.2') + '/>';
  front += '<path d="M112 104 L105 137 Q112 142 119 137 Z" ' + S('fill:' + d + ';opacity:.28') + '/>';
  if (M.deco === 'band') {
    front += '<path d="M60 74 Q112 58 164 74 L162 84 Q112 69 62 84 Z" ' + S('fill:' + d + ';opacity:.55') + '/>';
    [76, 94, 112, 130, 148].forEach(x => { front += '<circle cx="' + x + '" cy="' + (x === 112 ? 71 : x === 94 || x === 130 ? 73 : 76) + '" r="2.6" ' + S('fill:' + M.base) + '/>'; });
  } else if (M.deco === 'crest') {
    let c = '';
    for (let a = 200; a <= 340; a += 20) { const r = a * Math.PI / 180; c += '<circle cx="' + f1(112 + 50 * Math.cos(r)) + '" cy="' + f1(112 + 60 * Math.sin(r)) + '" r="7.5"/>'; }
    front += '<g ' + S('fill:' + M.base + ';stroke:' + d + ';stroke-width:1.4') + '>' + c + '</g>';
    front += '<path d="M80 66 Q112 52 144 66" ' + S('fill:none;stroke:' + d + ';stroke-width:1.4;opacity:.6') + '/>';
  } else if (M.deco === 'laurel') {
    let l = '';
    [[64, 96, -40], [60, 110, -20], [60, 124, 0], [160, 96, 40], [164, 110, 20], [164, 124, 0], [72, 84, -60], [152, 84, 60]].forEach(([x, y, r]) => { l += '<ellipse cx="' + x + '" cy="' + y + '" rx="4" ry="8" transform="rotate(' + r + ' ' + x + ' ' + y + ')"/>'; });
    front += '<g ' + S('fill:' + d + ';opacity:.6') + '>' + l + '</g>';
  } else if (M.deco === 'ridge') {
    front += '<path d="M68 99 Q92 82 112 94 Q132 82 156 99" ' + S('fill:none;stroke:' + d + ';stroke-width:5;stroke-linecap:round;opacity:.7') + '/>';
    front += '<path d="M76 134 L80 166 M148 134 L144 166 M88 140 L90 170 M136 140 L134 170" ' + S('fill:none;stroke:' + d + ';stroke-width:1.6;opacity:.5') + '/>';
  } else {
    front += '<path d="M62 128 L82 152 M66 120 L88 146 M162 128 L142 152 M158 120 L136 146 M100 62 L112 74 L124 62" ' + S('fill:none;stroke:' + d + ';stroke-width:2.4;stroke-linecap:round;opacity:.55') + '/>';
  }
  front += featureSVG(GEOM.mask, p, C);
  front += '<text x="112" y="194" text-anchor="middle" ' + S('font:600 11px ' + "Inter,system-ui,sans-serif" + ';fill:' + d + ';letter-spacing:1px') + '>' + ROMAN[o.mask || 0] + '</text>';
  return { back, front };
}
function maskSVG(o) { const m = maskInner(o); return svgOpen(o, 'bust msk', 'Interlocutor ' + ROMAN[o.mask || 0] + ', figura com máscara teatral grega') + m.back + m.front + '</svg>'; }
function maskLayered(o) {
  const m = maskInner(o);
  return '<div class="m3d"><div class="m-rig">' +
    '<div class="m-layer m-back">' + svgOpen(o, 'bust msk-back', '') + m.back + '</svg></div>' +
    '<div class="m-layer m-front">' + svgOpen(o, 'bust msk', 'Interlocutor ' + ROMAN[o.mask || 0] + ', figura com máscara teatral grega') + m.front + '</svg> </div>' +
    '</div></div>';
}
function buildBust(kind, o) {
  o = o || {};
  if (kind === 'socrates') return socratesSVG(o);
  if (kind === 'thrasy') return thrasySVG(o);
  if (kind === 'listener') return listenerSVG(o);
  return maskSVG(o);
}
class Face {
  constructor(svg, kind, expr) {
    this.svg = svg; this.g = GEOM[kind]; this.p = cloneE(EXPR[expr] || EXPR.neutro); this.blink = 1; this.anim = 0;
    this.q = {
      bl: svg.querySelector('.f-bl'), br: svg.querySelector('.f-br'), m: svg.querySelector('.f-m'),
      e: [0, 1].map(i => ({ s: svg.querySelector('.f-e' + i), p: svg.querySelector('.f-p' + i), l: svg.querySelector('.f-l' + i) }))
    };
    this.apply();
    this.scheduleBlink();
  }
  apply() {
    const f = feat(this.g, this.p, this.blink), q = this.q;
    q.bl.setAttribute('d', f.bl); q.br.setAttribute('d', f.br); q.m.setAttribute('d', f.m);
    f.eyes.forEach((e, i) => {
      const x = q.e[i];
      x.s.setAttribute('ry', f1(e.ry));
      x.p.setAttribute('cx', f1(e.px)); x.p.setAttribute('cy', f1(e.py)); x.p.setAttribute('ry', f1(e.pry));
      x.l.setAttribute('d', e.lid);
    });
  }
  set(name, dur) {
    const to = EXPR[name] || EXPR.neutro, from = cloneE(this.p), id = ++this.anim;
    this.name = name;
    return Tween.run(t => { if (id !== this.anim) return; this.p = mixE(from, to, easeOut(t)); this.apply(); }, dur || 320);
  }
  scheduleBlink() {
    clearTimeout(this.bt);
    this.bt = setTimeout(() => {
      if (!this.svg.isConnected) return;
      if (!document.hidden && Visible.on && this.svg.getBoundingClientRect().width > 0) {
        Tween.run(t => { this.blink = t < 0.5 ? 1 - t * 1.8 : 0.1 + (t - 0.5) * 1.8; this.apply(); }, 170).then(() => { this.blink = 1; this.apply(); });
      }
      this.scheduleBlink();
    }, 2600 + Math.random() * 3800);
  }
}
function makeActor(host, kind, o) {
  o = o || {};
  host.innerHTML = '';
  const fig = html('<div class="actor-fig' + (kind === 'mask' ? ' mask-fig' : '') + '"></div>');
  fig.innerHTML = kind === 'mask' ? maskLayered(o) : buildBust(kind, o);
  host.appendChild(fig);
  const svg = kind === 'mask' ? fig.querySelector('.m-front svg') : fig.querySelector('svg');
  const face = new Face(svg, kind === 'mask' ? 'mask' : kind, o.expr || 'neutro');
  const delta = html('<div class="delta" aria-hidden="true"></div>');
  fig.appendChild(delta);
  const badge = html('<div class="badge ' + (o.badgeCls || '') + '"></div>');
  badge.textContent = o.badge || '';
  host.appendChild(badge);
  const sc = html('<div class="actor-score"><span class="v num">0</span> <small>pontos</small></div>');
  host.appendChild(sc);
  const scoreEl = sc.querySelector('.v');
  const front = kind === 'mask' ? fig.querySelector('.m-front') : null;
  if (kind === 'mask') new Tilt(fig, fig.querySelector('.m-rig'), { max: 18 });
  return {
    svg, face, badge, kind,
    setScore(v) { scoreEl.textContent = nfmt(v); },
    pop(d) { delta.className = 'delta ' + (d > 0 ? 'pos' : d < 0 ? 'neg' : 'zero'); delta.textContent = sgn(d); void delta.offsetWidth; delta.classList.add('show'); },
    lantern(on) { svg.classList.toggle('lantern-off', !on); },
    sophist(on) { svg.classList.toggle('is-sophist', !!on); },
    setBadge(text, cls) { badge.textContent = text; badge.className = 'badge ' + (cls || ''); },
    // A máscara se solta aos poucos, rodada a rodada (0 = presa ao rosto, 1 = quase caindo)
    lift(v) {
      if (!front) return;
      v = clamp(v, 0, 1);
      front.style.transform = 'translateZ(' + (18 + v * 30).toFixed(1) + 'px) translateY(' + (-v * 6).toFixed(1) + 'px) rotateX(' + (-v * 12).toFixed(1) + 'deg) rotateZ(' + (v * 3).toFixed(1) + 'deg)';
    }
  };
}
/* ===================== 06 · MOTOR DO JOGO ===================== */
const C = 0, D = 1;
const PAY0 = { R: 2, T: 3, S: -1, P: 0 };
const TYPES = {
  cc: { name: 'Socrático Recíproco', short: 'Recíproco', orig: 'Copycat' },
  ck: { name: 'Socrático com Margem de Perdão', short: 'Com Perdão', orig: 'Copykitten' },
  gr: { name: 'Tribunal Rancoroso', short: 'Rancoroso', orig: 'Grudger' },
  dt: { name: 'Calculista', short: 'Calculista', orig: 'Detective' },
  ac: { name: 'Ingênuo', short: 'Ingênuo', orig: 'Always Cooperate' },
  rd: { name: 'Aleatório', short: 'Aleatório', orig: 'Random' },
  ad: { name: 'Trasímaco', short: 'Trasímaco', orig: 'Always Cheat' }
};
const ORDER = ['cc', 'ck', 'gr', 'dt', 'ac', 'rd', 'ad'];
const DESC = {
  cc: 'Começa investigando. Depois repete a sua última jogada: investigou, ele investiga; lacrou, ele lacra. Não é bonzinho nem vingativo: é espelho.',
  ad: 'Lacra em todas as rodadas. Não está ali para descobrir nada, só para vencer a plateia. Contra ele, investigar sempre custa ' + MINUS + '1.',
  ac: 'Investiga e confia sempre, mesmo explorado rodada após rodada. Trasímaco chamaria isso de “uma ingenuidade muito nobre” (República, 348c).',
  gr: 'Coopera até o primeiro ataque. Depois disso, nunca mais. Como o júri que condenou Sócrates em 399 a.C.: veredito dado, sem recurso.',
  dt: 'Testa você nas quatro primeiras rodadas: investiga, lacra, investiga, investiga. Se você revida, passa a jogar como o Recíproco. Se você aceita calado, passa a explorar você até o fim.',
  ck: 'Começa investigando. Só lacra depois de levar dois ataques seguidos. Absorve um erro de leitura sem se deixar explorar.',
  rd: 'Investiga ou lacra no cara ou coroa. Não segue critério nenhum.'
};
// Cada estratégia recebe o histórico do OPONENTE, a rodada (0…) e o sorteio
const STRAT = {
  cc: (op, r) => (r === 0 ? C : op[r - 1]),
  ck: (op, r) => (r >= 2 && op[r - 1] === D && op[r - 2] === D ? D : C),
  gr: op => (op.indexOf(D) >= 0 ? D : C),
  dt: (op, r) => (r < 4 ? [C, D, C, C][r] : (op.slice(0, 4).indexOf(D) >= 0 ? op[r - 1] : D)),
  ac: () => C,
  rd: (op, r, rng) => (rng() < 0.5 ? C : D),
  ad: () => D
};
function payoff(a, b, pay) {
  if (a === C) return b === C ? [pay.R, pay.R] : [pay.S, pay.T];
  return b === C ? [pay.T, pay.S] : [pay.P, pay.P];
}
// Ruído de leitura: uma investigação sai (ou é lida) como ataque
function playMatch(ta, tb, n, noise, pay, rng) {
  const ha = [], hb = [];
  let sa = 0, sb = 0, mutual = 0;
  for (let r = 0; r < n; r++) {
    let a = STRAT[ta](hb, r, rng), b = STRAT[tb](ha, r, rng);
    if (noise > 0) {
      if (a === C && rng() < noise) a = D;
      if (b === C && rng() < noise) b = D;
    }
    ha.push(a); hb.push(b);
    const x = payoff(a, b, pay);
    sa += x[0]; sb += x[1];
    if (a === C && b === C) mutual++;
  }
  return { sa, sb, coop: mutual / n };
}
function runTournament(types, n, noise, pay, rng) {
  const N = types.length, scores = new Array(N).fill(0), pairs = [];
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
    const m = playMatch(types[i], types[j], n, noise, pay, rng);
    scores[i] += m.sa; scores[j] += m.sb;
    pairs.push([i, j, m.coop]);
  }
  return { scores, pairs };
}
function selectIdx(scores, k, rng) {
  const N = scores.length;
  k = clamp(k, 1, Math.floor(N / 2));
  const idx = shuffle(scores.map((_, i) => i), rng);
  idx.sort((a, b) => scores[b] - scores[a]);
  return { top: idx.slice(0, k), bottom: idx.slice(N - k) };
}
function expand(spec) { const out = []; ORDER.forEach(t => { for (let i = 0; i < (spec[t] || 0); i++) out.push(t); }); return out; }
function winnerOf(c) { let best = null; ORDER.forEach(t => { if ((c[t] || 0) > (best ? c[best] : 0)) best = t; }); return best; }
/* ===================== 07 · ARENA EM CÍRCULO (inclinável em 3D) ===================== */
function drawGlyph(g, type) {
  const eye = (x, y) => svgEl('circle', { cx: x, cy: y, r: 0.12, class: 'a-eye' }, g);
  const path = d => svgEl('path', { d, class: 'a-gl', 'vector-effect': 'non-scaling-stroke' }, g);
  eye(-0.34, -0.12); eye(0.34, -0.12);
  switch (type) {
    case 'cc': path('M-.32 .34 L.32 .34'); break;
    case 'ck': path('M-.34 .26 Q0 .5 .34 .26'); break;
    case 'gr': path('M-.34 .46 Q0 .22 .34 .46'); path('M-.52 -.42 L-.16 -.28 M.52 -.42 L.16 -.28'); break;
    case 'dt': path('M-.28 .36 L.3 .3'); svgEl('circle', { cx: 0.34, cy: -0.12, r: 0.25, class: 'a-gl', 'vector-effect': 'non-scaling-stroke' }, g); break;
    case 'ac': path('M-.4 .2 Q0 .64 .4 .2'); break;
    case 'rd': path('M-.42 .32 Q-.21 .12 0 .32 Q.21 .52 .42 .32'); break;
    case 'ad': path('M-.36 .4 Q.06 .44 .4 .12'); path('M-.52 -.44 L-.18 -.3 M.52 -.44 L.18 -.3'); break;
  }
}
class Arena {
  constructor(host, o) {
    this.o = Object.assign({ size: 400, radius: 150, tokenR: 13, lines: true, scores: true, labelR: 180, mini: false }, o || {});
    const sz = this.o.size;
    this.c = sz / 2;
    this.wrap = html('<div class="a3d"><div class="a-rig"></div></div>');
    host.appendChild(this.wrap);
    this.svg = svgEl('svg', { viewBox: '0 0 ' + sz + ' ' + sz, class: 'arena-svg', role: 'img', 'aria-label': this.o.label || 'Arena com 25 interlocutores dispostos em círculo' }, this.wrap.firstChild);
    svgEl('circle', { cx: this.c, cy: this.c, r: this.o.radius, class: 'a-disk' }, this.svg);
    this.gL = svgEl('g', {}, this.svg);
    this.gT = svgEl('g', {}, this.svg);
    this.gS = svgEl('g', {}, this.svg);
    this.cBig = svgEl('text', { x: this.c, y: this.c + (this.o.mini ? 4 : 6), class: 'a-center big' }, this.svg);
    this.cSub = svgEl('text', { x: this.c, y: this.c + (this.o.mini ? 24 : 30), class: 'a-center' }, this.svg);
    if (this.o.mini) this.cBig.setAttribute('style', 'font-size:28px');
    this.agents = []; this.tok = new Map(); this.nid = 1; this.N = 0; this.busy = false; this.gen = 0;
    new Tilt(this.wrap, this.wrap.firstChild, { max: this.o.mini ? 6 : 8 });
  }
  buildSlots(N) {
    if (N === this.N) return;
    this.N = N;
    const R = this.o.radius, L = this.o.labelR, c = this.c;
    this.slots = Array.from({ length: N }, (_, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / N; return [c + R * Math.cos(a), c + R * Math.sin(a), a]; });
    this.gL.innerHTML = ''; this.lines = [];
    if (this.o.lines) for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      this.lines.push(svgEl('line', { x1: f1(this.slots[i][0]), y1: f1(this.slots[i][1]), x2: f1(this.slots[j][0]), y2: f1(this.slots[j][1]), class: 'a-line' }, this.gL));
    }
    this.gS.innerHTML = ''; this.lbl = [];
    if (this.o.scores) for (let i = 0; i < N; i++) {
      const a = this.slots[i][2];
      this.lbl.push(svgEl('text', { x: f1(c + L * Math.cos(a)), y: f1(c + L * Math.sin(a)), class: 'a-score' }, this.gS));
    }
  }
  setPopulation(types) {
    this.gT.innerHTML = ''; this.tok.clear();
    this.agents = types.map(t => ({ id: this.nid++, type: t }));
    this.sort();
    this.buildSlots(this.agents.length);
    this.agents.forEach((a, i) => { const g = this.makeTok(a); this.place(g, this.slots[i][0], this.slots[i][1]); this.gT.appendChild(g); this.tok.set(a.id, g); });
    this.clearScores(); this.gen = 0; this.busy = false;
    this.center('0', 'geração');
  }
  sort() { this.agents.sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type) || a.id - b.id); }
  makeTok(a) {
    const g = svgEl('g', { class: 'a-tok t-' + a.type });
    const r = this.o.tokenR;
    svgEl('circle', { r: r + 3.5, class: 'a-ring' }, g);
    svgEl('circle', { r, class: 'a-body' }, g);
    const gg = svgEl('g', { transform: 'scale(' + r + ')' }, g);
    drawGlyph(gg, a.type);
    const t = svgEl('title', {}, g); t.textContent = TYPES[a.type].name;
    return g;
  }
  place(g, x, y) { g._x = x; g._y = y; g.setAttribute('transform', 'translate(' + f1(x) + ' ' + f1(y) + ')'); }
  counts() { const c = {}; this.agents.forEach(a => { c[a.type] = (c[a.type] || 0) + 1; }); return c; }
  clearScores() { if (this.lbl) this.lbl.forEach(t => { t.textContent = ''; }); }
  center(big, sub) { this.cBig.textContent = big == null ? '' : big; this.cSub.textContent = (sub || '').toUpperCase(); }
  // posição de som de cada lugar da roda: esquerda/direita e perto/longe
  where(i) { const a = this.slots[i][2]; return { x: Math.cos(a) * 1.5, z: -1.3 + Math.sin(a) * 0.7 }; }
  flash(pairs, dur) {
    const n = pairs.length, order = shuffle(pairs.map((_, i) => i)), on = [];
    let done = 0;
    return Tween.run(t => {
      const upto = Math.floor(t * n), now = performance.now();
      for (; done < upto; done++) {
        const p = order[done], el = this.lines[p];
        el.setAttribute('class', 'a-line on ' + (pairs[p][2] >= 0.5 ? 'lc' : 'ld'));
        on.push([el, now]);
      }
      while (on.length && now - on[0][1] > 230) on.shift() [0].setAttribute('class', 'a-line');
    }, dur).then(() => { on.forEach(x => x[0].setAttribute('class', 'a-line')); });
  }
  relayout(dur) {
    const c = this.c, R = this.o.radius;
    const mv = this.agents.map((a, i) => {
      const g = this.tok.get(a.id);
      const a0 = Math.atan2(g._y - c, g._x - c), a1 = this.slots[i][2];
      let da = a1 - a0;
      while (da > Math.PI) da -= 2 * Math.PI;
      while (da < -Math.PI) da += 2 * Math.PI;
      return { g, a0, da };
    });
    return Tween.run(t => {
      const e = easeInOut(t);
      mv.forEach(m => { const a = m.a0 + m.da * e; this.place(m.g, c + R * Math.cos(a), c + R * Math.sin(a)); if (m.g._new) m.g.style.opacity = String(e); });
    }, dur).then(() => mv.forEach(m => { m.g._new = false; m.g.style.opacity = ''; }));
  }
  async step(P) {
    if (this.busy) return null;
    this.busy = true;
    const types = this.agents.map(a => a.type);
    const T = runTournament(types, P.rounds, P.noise, P.pay, rnd);
    const sums = {}, cnt = {};
    types.forEach((t, i) => { sums[t] = (sums[t] || 0) + T.scores[i]; cnt[t] = (cnt[t] || 0) + 1; });
    const avg = {}; Object.keys(sums).forEach(t => { avg[t] = sums[t] / cnt[t]; });
    const mini = this.o.mini, fast = !!P.fast;
    const dPlay = mini ? 0 : fast ? 300 : 900, dMark = mini ? 110 : fast ? 200 : 520, dFade = mini ? 80 : fast ? 150 : 320, dMove = mini ? 170 : fast ? 320 : 640;
    const g1 = String(this.gen + 1);
    this.center(g1, 'jogando');
    if (this.o.lines && dPlay) await this.flash(T.pairs, dPlay);
    if (this.o.scores) T.scores.forEach((s, i) => { this.lbl[i].textContent = nfmt(s); });
    const sel = selectIdx(T.scores, P.k, rnd);
    this.center(g1, 'seleção');
    sel.bottom.forEach(i => this.tok.get(this.agents[i].id).classList.add('doomed'));
    sel.top.forEach(i => this.tok.get(this.agents[i].id).classList.add('chosen'));
    if (!mini && !fast) { // som 3D: cada saída e cada seguidor soam do ponto deles na roda
      sel.bottom.slice(0, 8).forEach((i, k) => { const w = this.where(i); Sound.play('out', { x: w.x, z: w.z, delay: k * 0.04 }); });
      sel.top.slice(0, 8).forEach((i, k) => { const w = this.where(i); Sound.play('in', { x: w.x, z: w.z, delay: 0.25 + k * 0.04 }); });
    }
    await sleep(dMark);
    const fading = sel.bottom.map(i => this.tok.get(this.agents[i].id));
    await Tween.run(t => { fading.forEach(g => { g.style.opacity = String(1 - t); }); }, dFade);
    const dead = new Set(sel.bottom.map(i => this.agents[i].id));
    const born = sel.top.map(i => ({ id: this.nid++, type: this.agents[i].type, from: this.agents[i].id }));
    dead.forEach(id => { const g = this.tok.get(id); if (g) g.remove(); this.tok.delete(id); });
    this.tok.forEach(g => g.classList.remove('chosen'));
    this.agents = this.agents.filter(a => !dead.has(a.id)).concat(born);
    this.sort();
    born.forEach(a => {
      const pg = this.tok.get(a.from), g = this.makeTok(a);
      this.place(g, pg ? pg._x : this.c, pg ? pg._y : this.c);
      g.style.opacity = '0'; g._new = true;
      this.gT.appendChild(g); this.tok.set(a.id, g);
    });
    this.clearScores();
    this.center(g1, 'reprodução');
    await this.relayout(dMove);
    this.gen++;
    this.center(String(this.gen), 'geração');
    this.busy = false;
    const s0 = T.scores[0];
    return { scores: T.scores, avg, counts: this.counts(), tied: T.scores.every(s => s === s0) };
  }
}
class PopChart {
  constructor(host, o) {
    this.h = (o && o.height) || 110;
    this.svg = svgEl('svg', { viewBox: '0 0 600 ' + this.h, preserveAspectRatio: 'none', class: 'pop-chart', role: 'img', 'aria-label': 'Gráfico da população por arquétipo ao longo das gerações' }, host);
    this.svg.style.height = this.h + 'px';
    this.paths = {};
    ORDER.forEach(t => { this.paths[t] = svgEl('path', { class: 'pc-area t-' + t }, this.svg); });
  }
  update(hist, total) {
    total = total || 25;
    const H = this.h, data = hist.length === 1 ? [hist[0], hist[0]] : hist, n = data.length;
    const x = i => f1(i * 600 / (n - 1));
    let base = new Array(n).fill(0);
    ORDER.forEach(t => {
      const top = base.map((b, i) => b + (data[i][t] || 0));
      if (top.every((v, i) => v === base[i])) { this.paths[t].setAttribute('d', ''); base = top; return; }
      let d = '';
      for (let i = 0; i < n; i++) d += (i ? 'L' : 'M') + x(i) + ' ' + f1(H - top[i] / total * H);
      for (let i = n - 1; i >= 0; i--) d += 'L' + x(i) + ' ' + f1(H - base[i] / total * H);
      this.paths[t].setAttribute('d', d + 'Z');
      base = top;
    });
  }
}
function renderLegend(host, counts, only) {
  const list = ORDER.filter(t => (only ? only.indexOf(t) >= 0 : true));
  host.innerHTML = list.map(t => '<span class="lg t-' + t + '"><i></i>' + TYPES[t].short + ' <b>' + (counts[t] || 0) + '</b></span>').join('');
}
function renderAvgs(host, avg) {
  const ts = Object.keys(avg).sort((a, b) => avg[b] - avg[a]);
  const mx = Math.max(1, ...ts.map(t => Math.abs(avg[t])));
  host.innerHTML = ts.map(t => '<div class="avg t-' + t + '"><span>' + TYPES[t].short + '</span><span class="bar"><i style="width:' + Math.max(0, avg[t]) / mx * 100 + '%"></i></span><span class="n">' + nfmt(Math.round(avg[t])) + '</span></div>').join('');
}
function buildMatrix(host, pay, o) {
  o = o || {};
  const note = t => (o.mini ? '' : '<span>' + t + '</span>');
  host.innerHTML = '<div class="matrix' + (o.mini ? ' mini' : '') + '">' +
    '<div></div><div class="mx-h">Ele investiga</div><div class="mx-h">Ele lacra</div>' +
    '<div class="mx-h row">Você investiga</div>' +
    '<div class="mx-cell cc" data-cell="cc"><b></b>' + note('Os dois testam premissas e saem enxergando mais.') + '</div>' +
    '<div class="mx-cell cd" data-cell="cd"><b></b>' + note('Sua dúvida honesta é usada contra você. Ele leva o aplauso.') + '</div>' +
    '<div class="mx-h row">Você lacra</div>' +
    '<div class="mx-cell dc" data-cell="dc"><b></b>' + note('Você leva o aplauso. Ele fica exposto.') + '</div>' +
    '<div class="mx-cell dd" data-cell="dd"><b></b>' + note('Ruído. Ninguém aprende nada.') + '</div></div>';
  const cells = {};
  ['cc', 'cd', 'dc', 'dd'].forEach(k => { cells[k] = host.querySelector('[data-cell="' + k + '"]'); });
  const api = {
    update(p) {
      cells.cc.querySelector('b').textContent = sgn(p.R) + ' / ' + sgn(p.R);
      cells.cd.querySelector('b').textContent = sgn(p.S) + ' / ' + sgn(p.T);
      cells.dc.querySelector('b').textContent = sgn(p.T) + ' / ' + sgn(p.S);
      cells.dd.querySelector('b').textContent = sgn(p.P) + ' / ' + sgn(p.P);
    },
    hit(m, op) { api.clear(); cells[(m === C ? 'c' : 'd') + (op === C ? 'c' : 'd')].classList.add('hit'); },
    clear() { Object.keys(cells).forEach(k => cells[k].classList.remove('hit')); }
  };
  api.update(pay);
  return api;
}
function chip(m, extra) {
  const e = document.createElement('span');
  e.className = 'chip ' + (m === C ? 'c' : 'd') + (extra ? ' ' + extra : '');
  e.textContent = m === C ? 'I' : 'L';
  e.title = m === C ? 'Investigou' : 'Lacrou';
  return e;
}
function setRange(input) {
  const min = +input.min, max = +input.max, v = +input.value;
  input.style.setProperty('--pct', ((v - min) / (max - min) * 100) + '%');
}
/* ===================== 08 · PRÓLOGO: A RODA EM 3D ===================== */
// A roda é desenhada por projeção 3D (perspectiva calculada à mão) dentro de um SVG:
// antes do salto, todos no mesmo chão; no salto, Trasímaco sobe acima da roda, no centro.
const NET = {
  ready: false, raf: 0, hover: false, hx: 0, hy: 0, animating: false,
  init() {
    const svg = $('#netSvg');
    this.svg = svg;
    const narrow = (HOST.clientWidth || 600) < 560;
    this.VW = narrow ? 400 : 600; this.VH = narrow ? 360 : 380; this.narrow = narrow;
    svg.setAttribute('viewBox', '0 0 ' + this.VW + ' ' + this.VH);
    svg.classList.toggle('narrow', narrow);
    this.f = narrow ? 380 : 480; this.D = 3.7; // cabe a roda inteira girando, perto e longe
    this.cx = this.VW / 2; this.cy = this.VH * (narrow ? 0.46 : 0.435);
    this.yaw = -0.38; this.pitch = 0.6; this.oy = 0; this.op = 0; this.vy = 0; this.t = 0; this.mode = 'before'; this.lastUser = 0;
    const N = 11;
    this.nodes = [];
    for (let i = 0; i < N; i++) {
      const a = -Math.PI / 2 + i * 2 * Math.PI / N;
      this.nodes.push({ kind: i === 0 ? 'soc' : 'oth', b: [Math.cos(a), 0, Math.sin(a)], f: [1.36 * Math.cos(a), 0, 1.36 * Math.sin(a)] });
    }
    this.nodes.forEach(n => { n.p = n.b.slice(); });
    this.thr = { kind: 'thr', b: [1.2, 0, 0.82], f: [0, 0.48, 0] };
    this.thr.p = this.thr.b.slice();
    const links = [];
    const add = (i, j, keep) => links.push({ i, j, keep: !!keep });
    for (let i = 0; i < N; i++) add(i, (i + 1) % N, i === 0 || i === 10 || i === 5);
    for (let i = 0; i < N - 1; i += 2) add(i, (i + 2) % N);
    add(0, 4); add(0, 7); add(0, 5);
    this.links = links;
    svg.innerHTML = '';
    const gF = svgEl('g', {}, svg);
    this.floor = svgEl('path', { class: 'net-floor' }, gF);
    this.stageDisk = svgEl('path', { class: 'net-stage', opacity: 0 }, gF);
    this.shadow = svgEl('ellipse', { class: 'net-shadow', rx: 0, ry: 0 }, gF);
    this.gLinks = svgEl('g', {}, svg);
    this.gRays = svgEl('g', {}, svg);
    this.ped = svgEl('line', { class: 'net-ped', opacity: 0 }, svg);
    this.gNodes = svgEl('g', {}, svg);
    links.forEach(l => { l.el = svgEl('line', { class: 'net-link flow' }, this.gLinks); });
    this.rays = this.nodes.map(() => svgEl('line', { class: 'net-ray' }, this.gRays));
    const mk = (n, label) => {
      n.g = svgEl('g', { class: 'net-node ' + n.kind }, this.gNodes);
      n.c = svgEl('circle', { r: 8 }, n.g);
      if (label) { n.tx = svgEl('text', { 'text-anchor': n.kind === 'thr' ? 'middle' : 'start' }, n.g); n.tx.textContent = label; }
    };
    this.nodes.forEach((n, i) => mk(n, i === 0 ? 'Sócrates' : ''));
    mk(this.thr, 'Trasímaco');
    this.all = this.nodes.concat([this.thr]);
    this.bindInput();
    this.counts();
    // a roda só gira enquanto aparece na tela
    this.onScreen = true;
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { this.onScreen = es[es.length - 1].isIntersecting; if (this.onScreen) this.kick(); }).observe(svg);
    this.ready = true;
    this.draw();
    this.kick();
    $$('[data-net]').forEach(b => b.addEventListener('click', () => this.setMode(b.dataset.net)));
  },
  proj(p) {
    const Y = this.yaw + this.oy, P = clamp(this.pitch + this.op, 0.3, 0.86);
    const cY = Math.cos(Y), sY = Math.sin(Y), cP = Math.cos(P), sP = Math.sin(P);
    const x1 = p[0] * cY - p[2] * sY, z1 = p[0] * sY + p[2] * cY;
    const y2 = p[1] * cP - z1 * sP, z2 = p[1] * sP + z1 * cP;
    const k = this.f / (this.D - z2);
    return [this.cx + x1 * k, this.cy - y2 * k, z2, k * this.D / this.f];
  },
  ring(R, n) {
    let d = '';
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, q = this.proj([R * Math.cos(a), 0, R * Math.sin(a)]); d += (i ? 'L' : 'M') + f1(q[0]) + ' ' + f1(q[1]); }
    return d + 'Z';
  },
  draw() {
    const P = q => this.proj(q);
    this.floor.setAttribute('d', this.ring(lerp(1.2, 1.56, this.t), 56));
    this.floor.setAttribute('class', 'net-floor' + (this.t > 0.5 ? ' after' : ''));
    const rs = 0.3 * this.t;
    this.stageDisk.setAttribute('d', rs > 0.01 ? this.ring(rs, 36) : '');
    this.stageDisk.setAttribute('opacity', this.t.toFixed(2));
    this.all.forEach(n => { n.s = P(n.p); });
    const th = this.thr, h = th.p[1], base = P([th.p[0], 0, th.p[2]]);
    const pitchNow = clamp(this.pitch + this.op, 0.3, 0.86), rx = 15 * base[3];
    this.shadow.setAttribute('cx', f1(base[0])); this.shadow.setAttribute('cy', f1(base[1]));
    this.shadow.setAttribute('rx', f1(rx)); this.shadow.setAttribute('ry', f1(rx * Math.sin(pitchNow)));
    this.shadow.setAttribute('opacity', (0.25 + 0.45 * clamp(h / 0.48, 0, 1)).toFixed(2));
    this.ped.setAttribute('x1', f1(base[0])); this.ped.setAttribute('y1', f1(base[1]));
    this.ped.setAttribute('x2', f1(th.s[0])); this.ped.setAttribute('y2', f1(th.s[1]));
    this.ped.setAttribute('opacity', clamp(h / 0.2, 0, 1).toFixed(2));
    this.links.forEach(l => {
      const a = this.nodes[l.i].s, b = this.nodes[l.j].s;
      l.el.setAttribute('x1', f1(a[0])); l.el.setAttribute('y1', f1(a[1])); l.el.setAttribute('x2', f1(b[0])); l.el.setAttribute('y2', f1(b[1]));
    });
    this.rays.forEach((r, i) => {
      const b = this.nodes[i].s;
      r.setAttribute('x1', f1(th.s[0])); r.setAttribute('y1', f1(th.s[1])); r.setAttribute('x2', f1(b[0])); r.setAttribute('y2', f1(b[1]));
    });
    this.all.slice().sort((a, b) => a.s[2] - b.s[2]).forEach(n => {
      const r0 = n.kind === 'oth' ? (this.narrow ? 10 : 8) : (this.narrow ? 13 : 11), rr = r0 * n.s[3];
      n.c.setAttribute('r', f1(rr));
      n.g.setAttribute('transform', 'translate(' + f1(n.s[0]) + ' ' + f1(n.s[1]) + ')');
      if (n.tx) {
        if (n.kind === 'thr') { n.tx.setAttribute('x', 0); n.tx.setAttribute('y', f1(-rr - 8)); }
        else { // o nome de Sócrates fica do lado oposto ao de Trasímaco, para não encavalar
          const left = n.s[0] < th.s[0] && Math.abs(n.s[1] - th.s[1]) < 60;
          n.tx.setAttribute('text-anchor', left ? 'end' : 'start');
          n.tx.setAttribute('x', f1(left ? -rr - 6 : rr + 6)); n.tx.setAttribute('y', 5);
        }
      }
      this.gNodes.appendChild(n.g);
    });
  },
  bindInput() {
    const svg = this.svg;
    let drag = false, lx = 0, ly = 0, lastDx = 0, mouse = false;
    this.isDragging = () => drag;
    svg.addEventListener('pointerdown', e => {
      drag = true; mouse = e.pointerType === 'mouse'; lx = e.clientX; ly = e.clientY; lastDx = 0; this.vy = 0;
      this.lastUser = performance.now();
      if (mouse) { try { svg.setPointerCapture(e.pointerId); } catch (x) { /* nada */ } }
      this.kick();
    });
    svg.addEventListener('pointermove', e => {
      if (drag) {
        const dx = e.clientX - lx, dy = e.clientY - ly;
        lx = e.clientX; ly = e.clientY;
        this.yaw += dx * 0.011; lastDx = dx;
        if (mouse) this.pitch = clamp(this.pitch + dy * 0.005, 0.3, 0.84);
        this.lastUser = performance.now();
        this.kick();
      } else if (e.pointerType === 'mouse') {
        const r = svg.getBoundingClientRect();
        this.hx = (e.clientX - r.left) / r.width - 0.5; this.hy = (e.clientY - r.top) / r.height - 0.5; this.hover = true;
        this.kick();
      }
    });
    const end = () => { if (!drag) return; drag = false; this.vy = REDUCED ? 0 : lastDx * 0.011; this.lastUser = performance.now(); this.kick(); };
    svg.addEventListener('pointerup', end);
    svg.addEventListener('pointercancel', end);
    svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') this.hover = false; });
    svg.addEventListener('keydown', e => {
      const k = e.key;
      if (k === 'ArrowLeft' || k === 'ArrowRight') { this.yaw += k === 'ArrowLeft' ? -0.2 : 0.2; }
      else if (k === 'ArrowUp' || k === 'ArrowDown') { this.pitch = clamp(this.pitch + (k === 'ArrowUp' ? -0.08 : 0.08), 0.3, 0.84); }
      else return;
      e.preventDefault(); this.lastUser = performance.now(); this.kick();
    });
  },
  kick() { if (!this.ready || this.raf) return; this.raf = requestAnimationFrame(() => this.loop()); },
  loop() {
    this.raf = 0;
    if (!Visible.on || !this.onScreen || !this.svg.getClientRects().length) return; // fora da tela ou quadro escondido: para
    const now = performance.now();
    let busy = this.animating || this.isDragging();
    if (Math.abs(this.vy) > 0.0005 && !this.isDragging()) { this.yaw += this.vy; this.vy *= 0.93; busy = true; }
    if (!REDUCED && !this.isDragging() && now - this.lastUser > 3500) { this.yaw += 0.0022; busy = true; } // giro lento sozinho
    let ty = 0, tp = 0;
    if (this.hover) { ty = this.hx * 0.45; tp = this.hy * 0.22; }
    else if (Motion.fresh()) { ty = Motion.x * 0.4; tp = Motion.y * 0.18; }
    this.oy += (ty - this.oy) * 0.1; this.op += (tp - this.op) * 0.1;
    if (Math.abs(ty - this.oy) > 0.001 || Math.abs(tp - this.op) > 0.001) busy = true;
    this.draw();
    if (busy) this.raf = requestAnimationFrame(() => this.loop());
  },
  counts() {
    const after = this.mode === 'after';
    $('#netLinks').textContent = after ? this.links.filter(l => l.keep).length : this.links.length;
    $('#netCenter').textContent = after ? 1 : 0;
  },
  setMode(m) {
    if (m === this.mode) return;
    this.mode = m;
    const after = m === 'after';
    $$('[data-net]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.net === m)));
    Sound.play(after ? 'leap' : 'coop', { x: 0 });
    const from = this.all.map(n => n.p.slice()), to = this.all.map(n => (after ? n.f : n.b)), t0 = this.t, t1 = after ? 1 : 0, ti = this.all.length - 1;
    this.links.forEach(l => l.el.setAttribute('class', 'net-link ' + (after && !l.keep ? 'broken' : 'flow')));
    this.rays.forEach(r => r.setAttribute('class', 'net-ray' + (after ? ' on' : '')));
    this.nodes.forEach(n => n.g.classList.toggle('shaken', after && n.kind === 'oth'));
    this.animating = true;
    this.kick();
    Tween.run(t => {
      const e = easeInOut(t);
      this.all.forEach((n, i) => {
        const a = from[i], b = to[i];
        n.p = [lerp(a[0], b[0], e), lerp(a[1], b[1], e), lerp(a[2], b[2], e)];
        if (i === ti && after) n.p[1] += Math.sin(Math.PI * e) * 0.35; // o salto: um arco no ar até o centro
      });
      this.t = lerp(t0, t1, e);
    }, 1000).then(() => { this.animating = false; this.kick(); });
    this.counts();
    if (after && $('#q1Text').hidden) { $('#q1Text').hidden = false; Frames.ready($('#q1Text').closest('.frame')); }
  }
};
/* ===================== 09 · PRÓLOGO: SOMA E ESPELHO DIGITAL ===================== */
const S0 = {
  init() {
    NET.init();
    this.initSum();
    this.initThread();
    const st = $('[data-stage="0"]');
    st._onFrame = i => { if (i === 0) NET.kick(); };
  },
  initSum() {
    this.seen = {};
    const V = { stage: [3, -1, 2], roda: [2, 2, 4] };
    // profundidade de cada linha: no palco, um sobe e o outro afunda; na roda, ficam lado a lado
    const Z = { stage: { a: 34, b: -16, s: 0 }, roda: { a: 16, b: 16, s: 8 } };
    new Tilt($('#sumPanel'), $('#sumRig'), { max: 9, base: [12, 0] });
    const setBar = (k, v) => {
      const el = $('[data-bar="' + k + '"]'), zero = 20, unit = 16, w = Math.abs(v) * unit;
      el.style.left = (v >= 0 ? zero : zero - w) + '%';
      el.style.width = w + '%';
      if (k !== 's') el.classList.toggle('neg', v < 0);
      $('[data-val="' + k + '"]').textContent = sgn(v);
    };
    $$('[data-sum]').forEach(b => b.addEventListener('click', () => {
      const m = b.dataset.sum, v = V[m];
      $$('[data-sum]').forEach(x => x.setAttribute('aria-selected', String(x === b)));
      setBar('a', v[0]); setBar('b', v[1]); setBar('s', v[2]);
      ['a', 'b', 's'].forEach(k => { $('[data-row="' + k + '"]').style.transform = 'translateZ(' + Z[m][k] + 'px)'; });
      Sound.play(m === 'stage' ? 'cheat' : 'gain', { x: -0.9, x2: 1.1 });
      $('#sumNote').innerHTML = m === 'stage'
        ? 'Soma da sala: <b class="num">+2</b>. Você leva o aplauso; o outro sai exposto. Alguém só ganhou porque o outro perdeu.'
        : 'Soma da sala: <b class="num">+4</b>. Os dois saem sabendo mais — e ninguém precisou perder para isso.';
      this.seen[m] = true;
      if ($('#q2Text').hidden) $('#q2Text').hidden = false;
      if (this.seen.stage && this.seen.roda) Frames.ready(b.closest('.frame'));
    }));
  },
  initThread() {
    this.cmts = [
      { h: '@perfil_17', b: 'Lacrou. Fim de papo.', likes: 2418, rep: 0, k: 'd' },
      { h: '@perfil_04', b: 'Quem pergunta isso nunca leu nada na vida.', likes: 1902, rep: 3, k: 'd' },
      { h: '@perfil_33', b: 'Que pergunta você aceitaria como teste justo — da sua crença e da minha?', likes: 41, rep: 27, k: 'c' },
      { h: '@perfil_21', b: 'Discordo, mas me mostra onde exatamente você acha que eu errei.', likes: 12, rep: 19, k: 'c' },
      { h: '@perfil_58', b: 'Print e expõe', likes: 860, rep: 1, k: 'd' }
    ];
    const list = $('#cmtList');
    this.cmts.forEach(c => {
      c.el = html('<div class="cmt"><div class="av">' + c.h.slice(-2) + '</div> <div><div class="h"><span>' + c.h + '</span><span class="tag ' + (c.k === 'd' ? 'red' : 'blue') + '">' + (c.k === 'd' ? 'lacração' : 'investigação') + '</span> </div><div class="b"></div><div class="m"><span class="lk">♥ ' + c.likes.toLocaleString('pt-BR') + '</span><span class="rp">' + plural(c.rep, 'resposta', 'respostas') + '</span></div></div></div>');
      c.el.querySelector('.b').textContent = c.b;
      list.appendChild(c.el);
    });
    this.rank('likes', true);
    $$('[data-rank]').forEach(b => b.addEventListener('click', () => this.rank(b.dataset.rank)));
  },
  rank(mode, silent) {
    $$('[data-rank]').forEach(x => x.setAttribute('aria-selected', String(x.dataset.rank === mode)));
    const list = $('#cmtList');
    const first = new Map(this.cmts.map(c => [c, c.el.getBoundingClientRect().top]));
    const sorted = this.cmts.slice().sort((a, b) => (mode === 'likes' ? b.likes - a.likes : b.rep - a.rep));
    sorted.forEach((c, i) => {
      list.appendChild(c.el);
      c.el.classList.toggle('top-red', mode === 'likes' && i < 2);
      c.el.classList.toggle('top-blue', mode === 'replies' && i < 2);
      c.el.querySelector('.lk').classList.toggle('hot', mode === 'likes');
      c.el.querySelector('.rp').classList.toggle('hot', mode === 'replies');
    });
    if (!silent && !REDUCED) {
      sorted.forEach(c => {
        const dy = first.get(c) - c.el.getBoundingClientRect().top;
        if (!dy) return;
        c.el.style.transform = 'translateY(' + dy + 'px)'; c.el.style.transition = 'none';
        requestAnimationFrame(() => { c.el.style.transition = 'transform .5s cubic-bezier(.2,.7,.2,1)'; c.el.style.transform = ''; });
      });
    }
    if (!silent) {
      Sound.play(mode === 'likes' ? 'cheat' : 'coop', { x: -0.6, x2: 1.0 });
      if (mode === 'replies' && $('#q3Text').hidden) $('#q3Text').hidden = false;
    }
  }
};
/* ===================== 10 · REAÇÕES E ESPELHO ===================== */
const PROV = {
  exploit: [
    'Você apagou a lanterna para ganhar aplauso rápido. Até o cético vira sofista quando o jogo premia o ego.',
    '+3 no placar. Repare no que você trocou por ele.',
    'Ele abriu uma dúvida honesta e você usou contra ele. Era assim que Trasímaco ganhava a plateia.',
    'Ninguém aprendeu nada nesta rodada. Mas teve aplauso.'
  ],
  mutual: [
    'Lacre contra lacre: 0 a 0. Ninguém perdeu — e ninguém aprendeu nada.',
    'Os dois de lanterna apagada. Barulho, nenhuma ideia testada.'
  ],
  retaliate: [
    'Revidar protege o seu placar. A pergunta é quando você volta a investigar.',
    'Revide registrado. Agora quem decide se a próxima rodada é conversa ou guerra é você.'
  ]
};
const provIdx = { exploit: 0, mutual: 0, retaliate: 0 };
function nextProv(kind) { const l = PROV[kind], s = l[provIdx[kind] % l.length]; provIdx[kind]++; return s; }
function showProv(el, text) {
  if (!text) { el.hidden = true; return; }
  el.querySelector('p').textContent = text;
  el.hidden = false;
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
}
function myChoiceLook(me, m) {
  me.lantern(m === C);
  me.sophist(m === D);
  me.face.set(m === C ? 'cooperando' : 'cinico', 260);
  me.setBadge(m === C ? 'Sócrates · A pergunta' : 'Sócrates · O aplauso', m === C ? 'blue' : 'red');
}
function choiceSound(me, opp, m) {
  Sound.play(m === C ? 'coop' : 'cheat', { x: Sound.xOf(me.svg), x2: Sound.xOf(opp.svg) });
}
function react(me, opp, m, o) {
  const xm = Sound.xOf(me.svg), xo = Sound.xOf(opp.svg);
  if (m === C && o === C) { me.face.set('cooperando'); opp.face.set('cooperando'); Sound.play('gain'); }
  else if (m === C && o === D) { me.face.set('traido'); opp.face.set('triunfante'); Sound.play('betray', { x: xm, x2: xo }); }
  else if (m === D && o === C) { me.face.set('cinico'); opp.face.set('traido'); }
  else { me.face.set('desconfiado'); opp.face.set('desconfiado'); Sound.play('flat'); }
}
const MOVE_TXT = { 0: 'investigou', 1: 'lacrou' };
/* ===================== 11 · ETAPA 1 · UMA RODADA ===================== */
const S1 = {
  ROUNDS: [
    { opp: 'thrasy', move: D, suggest: C, k: 'Rodada 1 de 3 · contra Trasímaco', q: 'Trasímaco já decidiu: vai lacrar. Experimente investigar mesmo assim.' },
    { opp: 'listener', move: C, suggest: D, k: 'Rodada 2 de 3 · contra um ouvinte de boa-fé', q: 'Agora o outro vai investigar de boa-fé. Experimente lacrar.' },
    { opp: 'listener', move: C, suggest: null, k: 'Rodada 3 de 3 · o mesmo ouvinte', q: 'Ele investiga de novo. Sua vez.' }
  ],
  init() {
    this.me = makeActor($('#s1Me'), 'socrates', { expr: 'curioso', badge: 'Sócrates · A pergunta', badgeCls: 'blue' });
    this.mx = buildMatrix($('#s1Matrix'), PAY0);
    this.btns = $$('[data-stage="1"] .btn-c');
    this.btns.forEach(b => b.addEventListener('click', () => this.choose(+b.dataset.move)));
    this.reset();
  },
  reset() { this.r = 0; this.sMe = 0; this.oppKind = null; this.me.setScore(0); this.load(); },
  load() {
    const R = this.ROUNDS[this.r];
    if (this.oppKind !== R.opp) {
      this.oppKind = R.opp; this.sOp = 0;
      this.opp = makeActor($('#s1Opp'), R.opp, R.opp === 'thrasy'
        ? { expr: 'cinico', badge: 'Trasímaco · A retórica', badgeCls: 'red' }
        : { expr: 'curioso', badge: 'Ouvinte · Boa-fé' });
    } else this.opp.face.set(R.opp === 'thrasy' ? 'cinico' : 'curioso');
    this.opp.setScore(this.sOp);
    $('#s1Prompt').innerHTML = '<span class="k">' + R.k + '</span>' + R.q;
    this.btns.forEach(b => { b.disabled = false; b.classList.toggle('suggest', R.suggest !== null && +b.dataset.move === R.suggest); });
    $('#s1Result').innerHTML = ''; $('#s1Actions').innerHTML = '';
    showProv($('#s1Provoke'), null);
    this.mx.clear();
    this.lock = false;
  },
  async choose(m) {
    if (this.lock) return;
    this.lock = true;
    const R = this.ROUNDS[this.r], o = R.move;
    this.btns.forEach(b => { b.disabled = true; b.classList.remove('suggest'); });
    choiceSound(this.me, this.opp, m);
    myChoiceLook(this.me, m);
    await sleep(480);
    const pts = payoff(m, o, PAY0);
    react(this.me, this.opp, m, o);
    this.mx.hit(m, o);
    this.sMe += pts[0]; this.sOp += pts[1];
    this.me.pop(pts[0]); this.opp.pop(pts[1]);
    this.me.setScore(this.sMe); this.opp.setScore(this.sOp);
    this.last = { m, pts };
    const line = '<span class="line">Você ' + MOVE_TXT[m] + ' · ele ' + MOVE_TXT[o] + ' → ' + sgn(pts[0]) + ' / ' + sgn(pts[1]) + '</span>';
    let txt = '', cf = '';
    if (this.r === 0) {
      if (m === C) { txt = '<b class="red">' + MINUS + '1 para você.</b> Sua dúvida honesta foi usada contra você, e ele levou +3 de aplauso.'; cf = 'Se você tivesse lacrado de volta: 0 a 0.'; }
      else { txt = '<b>0 a 0.</b> Você se protegeu — e ninguém aprendeu nada.'; cf = 'Se tivesse investigado, levaria ' + MINUS + '1.'; showProv($('#s1Provoke'), nextProv('mutual')); }
    } else if (this.r === 1) {
      if (m === D) { txt = '<b class="blue">+3 para você.</b> ' + MINUS + '1 para quem abriu a dúvida. Repare: você não mudou de opinião, mudou de jogo.'; cf = 'Se tivesse investigado: +2 para cada.'; showProv($('#s1Provoke'), PROV.exploit[0]); provIdx.exploit = Math.max(provIdx.exploit, 1); }
      else { txt = '<b class="blue">+2 para cada.</b> Investigação mútua.'; cf = 'Mas, se tivesse lacrado, levaria +3.'; }
    } else {
      if (m === C) { txt = '<b class="blue">+2 / +2.</b> Os dois testaram premissas e saíram enxergando mais.'; cf = 'Lacrando, você levaria +3 — e ele, ' + MINUS + '1.'; }
      else { txt = '<b class="blue">+3 para você</b>, de novo. E ' + MINUS + '1 para ele.'; cf = 'Investigando junto, seriam +2 para cada.'; showProv($('#s1Provoke'), nextProv('exploit')); }
    }
    $('#s1Result').innerHTML = line + '<p>' + txt + '</p><p class="cf">' + cf + '</p>';
    const act = $('#s1Actions');
    act.innerHTML = '';
    if (this.r === 1 && m === C) {
      const retry = html('<button class="btn btn-red btn-sm" type="button">Testar o lacre nesta rodada</button>');
      retry.addEventListener('click', () => { this.sMe -= this.last.pts[0]; this.sOp -= this.last.pts[1]; this.me.setScore(this.sMe); myChoiceLook(this.me, C); this.me.face.set('curioso'); this.load(); scrollToEl($('[data-stage="1"] .board')); });
      act.appendChild(retry);
    }
    if (this.r < 2) {
      const nx = html('<button class="btn btn-primary btn-sm" type="button">Próxima rodada <span class="arr">→</span></button>');
      nx.addEventListener('click', () => { Sound.play('tick'); this.r++; this.load(); scrollToEl($('[data-stage="1"] .board')); });
      act.appendChild(nx);
    } else {
      const again = html('<button class="link-btn" type="button">Repetir as 3 rodadas</button>');
      again.addEventListener('click', () => { $('#s1Lesson').hidden = true; myChoiceLook(this.me, C); this.me.face.set('curioso'); this.reset(); scrollToEl($('[data-stage="1"] .board')); });
      act.appendChild(again);
      if ($('#s1Lesson').hidden) {
        $('#s1Lesson').hidden = false;
        setTimeout(() => scrollToEl($('#s1Lesson'), 20), 700);
      }
    }
  }
};
/* ===================== 12 · ETAPA 2 · JOGO REPETIDO ===================== */ const OPPS = [
  { type: 'cc', span: [3, 7] },
  { type: 'ad', span: [3, 7] },
  { type: 'ac', span: [3, 5] },
  { type: 'gr', span: [4, 7] },
  { type: 'dt', span: [5, 7] }
];
const UNMASK_NAME = { cc: 'O Socrático Recíproco', ad: 'Trasímaco · o Dogmático Rígido', ac: 'O Ingênuo', gr: 'O Tribunal Rancoroso', dt: 'O Calculista' };
const S2 = {
  init() {
    this.stage = $('[data-stage="2"]');
    this.stage._onFrame = i => this.stage.classList.toggle('playing', i === 1);
    this.me = makeActor($('#s2Me'), 'socrates', { expr: 'curioso', badge: 'Sócrates · A pergunta', badgeCls: 'blue' });
    this.mx = buildMatrix($('#s2Matrix'), PAY0, { mini: true });
    this.btns = $$('#s2Choices .btn-c');
    this.btns.forEach(b => b.addEventListener('click', () => this.choose(+b.dataset.move)));
    $('#s2Start').addEventListener('click', () => { Sound.play('tick'); this.start(); });
    $('#s2Replay').addEventListener('click', () => { Sound.play('tick'); this.start(); });
    $('#umRevealAll').addEventListener('click', () => { $$('.mcard').forEach((c, i) => setTimeout(() => this.reveal(c), i * 150)); });
    const saved = store.get('s2', null);
    if (saved && saved.log) this.render(saved);
  },
  start() {
    this.plan = OPPS.map(o => randInt(o.span[0], o.span[1]));
    this.oi = 0; this.total = 0; this.on = 0; this.off = 0; this.log = [];
    myChoiceLook(this.me, C); this.me.face.set('curioso'); this.me.setScore(0);
    Frames.show(this.stage, 1);
    this.loadOpp();
  },
  loadOpp() {
    const i = this.oi;
    this.opp = makeActor($('#s2Opp'), 'mask', { mask: i, expr: 'neutro', badge: 'Interlocutor ' + ROMAN[i] });
    this.opp.lift(0);
    this.my = []; this.op = []; this.sMe = 0; this.sOp = 0; this.r = 0;
    $('#s2HMe').innerHTML = ''; $('#s2HOp').innerHTML = '';
    $('#s2Result').innerHTML = ''; $('#s2Actions').innerHTML = '';
    showProv($('#s2Provoke'), null);
    this.mx.clear();
    this.hud();
    $('#s2Prompt').innerHTML = '<span class="k">Nova conversa</span>Você ainda não sabe nada sobre o Interlocutor ' + ROMAN[i] + '. Como começa?';
    this.btns.forEach(b => { b.disabled = false; });
    this.lock = false;
  },
  hud() {
    $('#s2Who').textContent = ROMAN[this.oi] + ' de V';
    $('#s2Round').textContent = String(this.r + 1);
    $('#s2Match').textContent = nfmt(this.sMe) + ' × ' + nfmt(this.sOp);
    $('#s2Total').textContent = nfmt(this.total);
  },
  async choose(m) {
    if (this.lock) return;
    this.lock = true;
    const O = OPPS[this.oi];
    const o = STRAT[O.type](this.my, this.r, rnd); // ele decide antes de ver a sua jogada
    const prevOp = this.r > 0 ? this.op[this.r - 1] : null;
    this.btns.forEach(b => { b.disabled = true; });
    choiceSound(this.me, this.opp, m);
    myChoiceLook(this.me, m);
    if (m === C) this.on++; else this.off++;
    await sleep(440);
    this.my.push(m); this.op.push(o);
    const pts = payoff(m, o, PAY0);
    react(this.me, this.opp, m, o);
    this.mx.hit(m, o);
    this.sMe += pts[0]; this.sOp += pts[1]; this.total += pts[0];
    this.me.pop(pts[0]); this.opp.pop(pts[1]);
    this.me.setScore(this.total); this.opp.setScore(this.sOp);
    $('#s2HMe').appendChild(chip(m)); $('#s2HOp').appendChild(chip(o));
    if (m === D) showProv($('#s2Provoke'), nextProv(prevOp === D ? 'retaliate' : o === C ? 'exploit' : 'mutual'));
    else showProv($('#s2Provoke'), null);
    $('#s2Result').innerHTML = '<span class="line">Rodada ' + (this.r + 1) + ': você ' + MOVE_TXT[m] + ' · ele ' + MOVE_TXT[o] + ' → ' + sgn(pts[0]) + ' / ' + sgn(pts[1]) + '</span>';
    this.r++;
    this.opp.lift(this.r / 7); // a máscara se solta um pouco a cada rodada de convívio
    if (this.r >= this.plan[this.oi]) { this.hud(); $('#s2Round').textContent = String(this.r); this.endMatch(); return; }
    this.hud();
    $('#s2Prompt').innerHTML = '<span class="k">Rodada ' + (this.r + 1) + ' · Interlocutor ' + ROMAN[this.oi] + '</span>Investigar ou lacrar?';
    await sleep(520);
    this.me.face.set(m === C ? 'curioso' : 'cinico');
    this.opp.face.set(m === D ? 'desconfiado' : 'neutro');
    this.btns.forEach(b => { b.disabled = false; });
    this.lock = false;
  },
  endMatch() {
    const O = OPPS[this.oi];
    this.log.push({ type: O.type, my: this.my.slice(), op: this.op.slice(), sMe: this.sMe, sOp: this.sOp, n: this.my.length });
    $('#s2Prompt').innerHTML = '<span class="k">Fim da conversa</span>A conversa com o Interlocutor ' + ROMAN[this.oi] + ' acabou depois de ' + plural(this.my.length, 'rodada', 'rodadas') + '. Você fez ' + nfmt(this.sMe) + '; ele fez ' + nfmt(this.sOp) + '.';
    const act = $('#s2Actions');
    act.innerHTML = '';
    const last = this.oi >= OPPS.length - 1;
    const b = html('<button class="btn btn-primary" type="button">' + (last ? 'Tirar as máscaras' : 'Próximo interlocutor') + ' <span class="arr">→</span> </button>');
    b.addEventListener('click', () => {
      Sound.play('tick');
      if (last) this.finish();
      else { this.oi++; this.loadOpp(); scrollModuleTop(); }
    });
    act.appendChild(b);
  },
  styleOf(log) {
    let best = null;
    ['cc', 'ck', 'gr', 'ac', 'dt', 'ad'].forEach(t => {
      let ok = 0, tot = 0;
      log.forEach(L => { for (let r = 0; r < L.my.length; r++) { if (STRAT[t] (L.op.slice(0, r), r, rnd) === L.my[r]) ok++; tot++; } });
      const p = tot ? ok / tot : 0;
      if (!best || p > best.p + 1e-9) best = { t, p };
    });
    return best;
  },
  compare(log) {
    const out = {};
    ['cc', 'ad', 'ac'].forEach(t => { out[t] = log.reduce((s, L) => s + playMatch(t, L.type, L.n, 0, PAY0, rnd).sa, 0); });
    return out;
  },
  finish() {
    const st = this.styleOf(this.log), cmp = this.compare(this.log);
    const rounds = this.log.reduce((s, L) => s + L.n, 0);
    const data = { log: this.log, total: this.total, on: this.on, off: this.off, rounds, style: st.t, styleP: st.p, cmp };
    store.set('s2', data);
    this.render(data);
    Frames.show(this.stage, 2);
    Sound.play('gain');
  },
  render(d) {
    const pOn = pctOf(d.on, d.on + d.off);
    $('#umScore').textContent = nfmt(d.total);
    $('#umScoreSub').textContent = 'em ' + d.rounds + ' rodadas, contra 5 interlocutores';
    $('#umOn').textContent = d.on; $('#umOff').textContent = d.off;
    $('#umBarOn').style.width = pOn + '%'; $('#umBarOff').style.width = (100 - pOn) + '%';
    $('#umPct').textContent = 'Lanterna acesa em ' + pOn + '% das jogadas; máscara de Trasímaco em ' + (100 - pOn) + '%.';
    $('#umStyle').textContent = TYPES[d.style].name;
    $('#umStyleSub').textContent = Math.round(d.styleP * 100) + '% das suas jogadas coincidem com as dele, rodada a rodada.';
    const c = d.cmp;
    $('#umCompare').innerHTML = '<span class="k">Mesmas conversas, mesmo número de rodadas</span><p>O Socrático Recíproco faria <b class="num">' + nfmt(c.cc) + '</b> · Trasímaco faria <b class="num">' + nfmt(c.ad) + '</b> · o Ingênuo faria <b class="num">' + nfmt(c.ac) + '</b>. Você fez <b class="num">' + nfmt(d.total) + '</b>.</p>';
    const host = $('#umMasks');
    host.innerHTML = '';
    d.log.forEach((L, i) => {
      const stat = 'Vocês: <b>' + nfmt(L.sMe) + ' × ' + nfmt(L.sOp) + '</b> em ' + plural(L.n, 'rodada', 'rodadas');
      const card = html('<div class="mcard t-' + L.type + '"><div class="tw"><div class="flip">' +
        '<div class="face front"><div class="mhead"><div class="mfig"></div><div> <div class="mname">Interlocutor ' + ROMAN[i] + '</div><div class="mtitle">?</div> </div></div><p class="mdesc">Quem estava por trás desta máscara?</p><div class="mstat">' + stat + '</div><div class="mini-chips"><div class="chips mc-me"> </div><div class="chips mc-op" style="margin-top:3px"></div></div><button class="btn btn-sm" type="button">Tirar a máscara</button></div>' +
        '<div class="face back" aria-hidden="true"><div class="mname"><span class="swatch"></span>Interlocutor ' + ROMAN[i] + ' · <span style="text-transform:none;letter-spacing:0">no jogo original, ' + TYPES[L.type].orig + '</span></div><h5 class="mtitle" tabindex="-1">' + UNMASK_NAME[L.type] + '</h5><p class="mdesc">' + DESC[L.type] + '</p><div class="mstat">' + stat + '</div><div class="mini-chips"><div class="chips mc-me"></div><div class="chips mc-op" style="margin-top:3px"></div></div></div>' +
        '</div></div></div>');
      card.querySelector('.mfig').innerHTML = maskLayered({ mask: i, expr: 'neutro' });
      card.querySelectorAll('.mc-me').forEach(h => L.my.forEach(m => h.appendChild(chip(m))));
      card.querySelectorAll('.mc-op').forEach(h => L.op.forEach(m => h.appendChild(chip(m))));
      card.querySelector('.back').inert = true;
      card.querySelector('.front button').addEventListener('click', () => this.reveal(card, true));
      host.appendChild(card);
      new Tilt(card, card.querySelector('.tw'), { max: 9 });
    });
    const wins = c.cc >= c.ad;
    const ac = d.log.find(L => L.type === 'ac');
    $('#umLesson').innerHTML = wins
      ? '<p>Repare: Trasímaco nunca faz menos pontos que o adversário em rodada nenhuma — e mesmo assim, nestas mesmas conversas, fica atrás do Recíproco (<span class="num">' + nfmt(c.ad) + '</span> contra <span class="num">' + nfmt(c.cc) + '</span>). Vencer cada rodada não é vencer a conversa.</p>'
      : '<p>Desta vez Trasímaco faria mais que o Recíproco (<span class="num">' + nfmt(c.ad) + '</span> contra <span class="num">' + nfmt(c.cc) + '</span>): a conversa com o Ingênuo durou ' + plural(ac ? ac.n : 0, 'rodada', 'rodadas') + ', e explorar quem nunca revida rende muito enquanto existirem ingênuos. A próxima etapa mostra o que acontece quando eles acabam.</p>';
  },
  reveal(card, fromClick) {
    if (card.classList.contains('revealed')) return;
    const front = card.querySelector('.front'), back = card.querySelector('.back');
    const hadFocus = fromClick && front.contains(ROOT.activeElement);
    card.classList.add('revealed');
    front.setAttribute('aria-hidden', 'true'); front.inert = true;
    back.removeAttribute('aria-hidden'); back.inert = false;
    Sound.play('reveal', { x: Sound.xOf(card) });
    if (hadFocus) { const t = back.querySelector('.mtitle'); if (t) t.focus({ preventScroll: true }); }
  }
};
/* ===================== 13 · ETAPA 3 · TORNEIO EVOLUTIVO ===================== */
const S3 = {
  init() {
    this.arena = new Arena($('#a3Arena'), {});
    this.chart = new PopChart($('#a3Chart'));
    this.platoShown = false;
    $$('[data-sc]').forEach(b => b.addEventListener('click', () => { Sound.play('tick'); this.setSc(+b.dataset.sc); }));
    $('#a3Step').addEventListener('click', () => this.step(false));
    $('#a3Auto').addEventListener('click', () => this.toggleAuto());
    $('#a3Reset').addEventListener('click', () => { Sound.play('tick'); this.setSc(this.sc); });
    this.setSc(1);
  },
  spec(sc) { return sc === 1 ? { ac: 15, ad: 5, cc: 5 } : { ad: 20, cc: 5 }; },
  setSc(sc) {
    this.stopAuto();
    if (this.arena.busy) { setTimeout(() => this.setSc(sc), 80); return; }
    this.sc = sc;
    $$('[data-sc]').forEach(b => b.setAttribute('aria-selected', String(+b.dataset.sc === sc)));
    this.arena.setPopulation(expand(this.spec(sc)));
    this.hist = [this.arena.counts()];
    this.chart.update(this.hist);
    renderLegend($('#a3Legend'), this.hist[0], ['cc', 'ac', 'ad']);
    $('#a3Avgs').innerHTML = '<p class="muted" style="font-size:14px;margin:0">Avance uma geração para ver quem pontua mais.</p>';
    $('#a3Gen').textContent = '0'; $('#a3Phase').textContent = 'pronto'; $('#a3ChartEnd').textContent = 'agora';
    this.setDone(false);
    this.say(sc === 1 ? 'Geração 0 · arena montada' : 'Geração 0 · ambiente hostil',
      sc === 1 ? '15 Ingênuos, 5 Trasímacos, 5 Recíprocos. Antes de avançar, aposte: quem domina a arena daqui a dez gerações?'
               : '20 Trasímacos contra um núcleo de 5 Recíprocos. Parece causa perdida. Avance e confira.');
  },
  say(k, t) { $('#a3Narr').innerHTML = '<span class="k">' + k + '</span><p>' + t + '</p>'; },
  setDone(done) {
    $('#a3Step').disabled = done; $('#a3Auto').disabled = done;
    if (done) $('#a3Phase').textContent = 'arena estável';
  },
  async step(fromAuto) {
    if (this.arena.busy) return null;
    $('#a3Step').disabled = true;
    $('#a3Phase').textContent = fromAuto ? 'automático' : '';
    const prev = this.hist[this.hist.length - 1];
    const r = await this.arena.step({ rounds: 10, noise: 0, pay: PAY0, k: 5, fast: !!fromAuto });
    if (!r) { $('#a3Step').disabled = false; return null; }
    this.hist.push(r.counts);
    this.chart.update(this.hist);
    renderLegend($('#a3Legend'), r.counts, ['cc', 'ac', 'ad']);
    renderAvgs($('#a3Avgs'), r.avg);
    $('#a3Gen').textContent = String(this.arena.gen);
    $('#a3ChartEnd').textContent = 'geração ' + this.arena.gen;
    $('#a3Phase').textContent = this.auto ? 'automático' : 'pronto';
    this.narrate(prev, r.counts, this.arena.gen);
    const done = Object.keys(r.counts).length === 1;
    if (done) { this.stopAuto(); this.setDone(true); Sound.play('gain'); }
    else { if (!this.auto) $('#a3Step').disabled = false; if (!fromAuto) Sound.play('gain'); }
    return r;
  },
  narrate(p, c, g) {
    const d = t => (c[t] || 0) - (p[t] || 0);
    const types = Object.keys(c);
    if (!c.ad && p.ad && !this.platoShown) { this.platoShown = true; $('#a3Plato').hidden = false; }
    if (types.length === 1) {
      const t = types[0];
      this.say('Geração ' + g + ' · arena estável', t === 'cc'
        ? 'A arena inteira joga como o Socrático Recíproco: investiga, e só lacra contra quem lacrou. Não sobrou nenhum sofista — nem ninguém para ele explorar.' + (this.sc === 2 ? ' Cinco bastaram.' : '')
        : t === 'ad' ? 'A arena inteira lacra. Todo encontro termina 0 a 0. Ninguém perde, ninguém aprende.' : 'Só restou o ' + TYPES[t].name + '.');
      return;
    }
    if ((c.ac || 0) > 0 && d('ad') > 0) {
      this.say('Geração ' + g + ' · os sofistas explodem', 'Os Trasímacos crescem. Cada Ingênuo rende +3 por rodada a quem lacra — e o Ingênuo nunca revida. Os Recíprocos resistem: contra um Trasímaco, perdem só 1 ponto e depois lacram de volta.');
      return;
    }
    if ((p.ac || 0) > 0 && !c.ac) {
      this.say('Geração ' + g + ' · o último Ingênuo saiu', 'Sem gente para explorar, Trasímaco passa a enfrentar Trasímaco: 0 a 0, rodada após rodada. Enquanto isso, cada conversa entre dois Recíprocos rende +20 para cada um.');
      return;
    }
    if (d('cc') > 0 && (c.ad || 0) > 0) {
      this.say('Geração ' + g + ' · os Recíprocos crescem', this.sc === 2
        ? 'Um núcleo pequeno que coopera entre si vira o jogo. Cada conversa entre dois Recíprocos rende +20 para cada um. Trasímaco tira só +3 de cada Recíproco, uma vez — e 0 de outro Trasímaco.'
        : 'Os Recíprocos crescem. Entre si, fazem +2 por rodada. Os Trasímacos só tiram +3 de cada Recíproco, uma vez, e 0 uns dos outros.');
      return;
    }
    const up = ORDER.filter(t => d(t) > 0).map(t => TYPES[t].short);
    this.say('Geração ' + g, up.length ? 'Crescem: ' + up.join(', ') + '.' : 'Composição estável nesta geração.');
  },
  toggleAuto() { if (this.auto) this.stopAuto(); else this.startAuto(); },
  async startAuto() {
    if (this.auto) return;
    this.auto = true;
    const b = $('#a3Auto'); b.textContent = 'Pausar'; b.setAttribute('aria-pressed', 'true');
    Sound.play('tick');
    $('#a3Step').disabled = true;
    let guard = 0;
    while (this.auto && Nav.cur === 3 && guard < 400) {
      guard++;
      if (!Visible.on) { await sleep(300); continue; } // fora da tela: espera
      if (this.arena.busy) { await sleep(60); continue; }
      const r = await this.step(true);
      if (!r) { await sleep(60); continue; }
      if (Object.keys(r.counts).length === 1) break;
      await sleep(280);
    }
    this.stopAuto();
  },
  stopAuto() {
    const was = this.auto;
    this.auto = false;
    const b = $('#a3Auto'); b.textContent = 'Rodar automático'; b.setAttribute('aria-pressed', 'false');
    if (!was) return;
    const settle = () => { if ($('#a3Auto').disabled) { $('#a3Phase').textContent = 'arena estável'; return; } $('#a3Step').disabled = false; $('#a3Phase').textContent = 'pronto'; };
    if (!this.arena.busy) settle();
    else { const t = setInterval(() => { if (!this.arena.busy) { clearInterval(t); settle(); } }, 60); }
  }
};
/* ===================== 14 · ETAPA 4 · OS 3 PILARES ===================== */ class MiniLab {
  constructor(o) {
    this.o = o;
    this.arena = new Arena(o.arena, { size: 300, radius: 116, tokenR: 10.5, lines: false, scores: false, mini: true, label: 'Mini-arena com 25 interlocutores' });
    this.chart = new PopChart(o.chart, { height: 84 });
    this.token = 0; this.ran = false;
  }
  async run() {
    const token = ++this.token;
    this.ran = true;
    while (this.arena.busy) await sleep(30);
    if (token !== this.token) return;
    const P = this.o.params();
    this.arena.setPopulation(expand(this.o.spec));
    this.hist = [this.arena.counts()];
    this.chart.update(this.hist);
    renderLegend(this.o.legend, this.hist[0], Object.keys(this.o.spec));
    this.o.gen.textContent = '0';
    const v = this.o.verdictEl;
    v.className = 'verdict running';
    v.innerHTML = '<span class="k">Rodando…</span><p>A arena está evoluindo com essa regra.</p>';
    await sleep(160);
    for (let g = 0; g < (this.o.maxGen || 18); g++) {
      if (token !== this.token) return;
      const r = await this.arena.step(Object.assign({}, P, { fast: true }));
      if (token !== this.token || !r) return;
      this.hist.push(r.counts);
      this.chart.update(this.hist);
      renderLegend(this.o.legend, r.counts, Object.keys(this.o.spec));
      this.o.gen.textContent = String(this.arena.gen);
      if (Object.keys(r.counts).length === 1 || (P.noise === 0 && r.tied)) break;
    }
    if (token !== this.token) return;
    const res = this.o.verdict(this.arena.counts(), P, this.hist);
    v.className = 'verdict ' + res.cls;
    v.innerHTML = '<span class="k">' + res.k + '</span><p>' + res.t + '</p>';
    Sound.play(res.cls === 'win-ad' ? 'betray' : 'gain', { x: Sound.xOf(this.o.arena), x2: Sound.xOf(this.o.arena) });
  }
}
function bindRange(input, out, fmtv, onChange) {
  let t = 0;
  const upd = () => { setRange(input); out.textContent = fmtv(+input.value); };
  input.addEventListener('input', () => { upd(); clearTimeout(t); t = setTimeout(() => onChange(+input.value), 260); });
  upd();
}
const S4 = {
  init() {
    this.stage = $('[data-stage="4"]');
    const spec = { ac: 15, ad: 5, cc: 5 };
    this.labs = [
      new MiniLab({
        arena: $('#p1Arena'), chart: $('#p1Chart'), gen: $('#p1Gen'), legend: $('#p1Legend'), verdictEl: $('#p1Verdict'), spec,
        params: () => ({ rounds: +$('#p1Range').value, noise: 0, pay: PAY0, k: 5 }),
        verdict: (c, P) => {
          const n = P.rounds, w = winnerOf(c);
          if (w === 'ad') return { cls: 'win-ad', k: plural(n, 'rodada', 'rodadas') + ' · Trasímaco vence', t: n === 1 ? 'Com uma rodada só, ninguém tem como revidar: lacrar é sempre a melhor jogada. Trasímaco toma a arena.' : 'Contra o Recíproco, Trasímaco só ganha na primeira rodada (+3). Em conversas de ' + n + ' rodadas, essa primeira rodada ainda pesa mais do que tudo o que os Recíprocos constroem juntos.' };
          if (w === 'cc') return { cls: 'win-cc', k: n + ' rodadas · o Socrático Recíproco vence', t: 'Com ' + n + ' rodadas, cada encontro entre dois Recíprocos rende ' + 2 * n + ' pontos para cada um. Trasímaco continua tirando só +3 de cada Recíproco — e 0 dos outros Trasímacos.' };
          return { cls: 'win-mix', k: plural(n, 'rodada', 'rodadas') + ' · arena dividida', t: 'Nenhum arquétipo dominou dentro do tempo da simulação.' };
        }
      }),
      new MiniLab({
        arena: $('#p2Arena'), chart: $('#p2Chart'), gen: $('#p2Gen'), legend: $('#p2Legend'), verdictEl: $('#p2Verdict'), spec,
        params: () => ({ rounds: 5, noise: 0, pay: { R: +$('#p2Range').value, T: 3, S: -1, P: 0 }, k: 5 }),
        verdict: (c, P) => {
          const R = P.pay.R, w = winnerOf(c);
          const both = (c.ac || 0) > 0 && (c.cc || 0) > 0;
          const tail = both ? ' Sem sofistas na arena, Ingênuos e Recíprocos jogam igual: investigam sempre.' : '';
          if (w === 'ad') return { cls: 'win-ad', k: 'Prêmio +' + R + ' · Trasímaco vence', t: R === 1 ? 'Com +1, investigar junto rende, somando os dois, o mesmo que um explorar o outro: 1 + 1 = 3 ' + MINUS + ' 1. Cooperar deixa de criar valor a mais — e o sofisma vence.' : 'Com esse prêmio, explorar ainda compensa mais do que investigar junto.' };
          if (!c.ad) {
            if (R === 2) return { cls: 'win-cc', k: 'Prêmio +2 · a investigação vence, por pouco', t: 'Com +2, investigar junto gera mais do que explorar: 2 + 2 > 3 ' + MINUS + ' 1. Mas a vantagem só aparece quando os Ingênuos acabam e Trasímaco fica sem quem explorar.' + tail };
            if (R === 3) return { cls: 'win-cc', k: 'Prêmio +3 · a investigação vence', t: 'Com +3, investigar junto paga tanto quanto lacrar contra quem não revida. Trasímaco sai da arena já na primeira geração.' + tail };
            return { cls: 'win-cc', k: 'Prêmio +' + R + ' · a investigação vence', t: 'Com +' + R + ', descobrir junto vale mais do que humilhar (+' + R + ' contra +3). Já nem é dilema: lacrar deixa de compensar até contra quem só investiga.' + tail };
          }
          return { cls: 'win-mix', k: 'Prêmio +' + R + ' · arena dividida', t: 'Nenhum arquétipo dominou dentro do tempo da simulação.' };
        }
      }),
      new MiniLab({
        arena: $('#p3Arena'), chart: $('#p3Chart'), gen: $('#p3Gen'), legend: $('#p3Legend'), verdictEl: $('#p3Verdict'), spec: { cc: 10, ck: 10, ad: 5 }, maxGen: 18,
        params: () => ({ rounds: 10, noise: +$('#p3Range').value / 100, pay: PAY0, k: 5 }),
        verdict: (c, P) => {
          const e = Math.round(P.noise * 100), w = winnerOf(c);
          if (e === 0) return { cls: 'win-cc', k: '0% de ruído · ninguém erra', t: 'Sem ruído, ninguém erra e ninguém precisa perdoar. Recíprocos e os de Margem de Perdão convivem; o Recíproco puro vai até um pouco melhor, porque perde só 1 ponto para cada Trasímaco — o que perdoa perde 2.' };
          if (w === 'ck') return { cls: 'win-ck', k: e + '% de ruído · a margem de perdão vence', t: 'Com ' + e + '% das investigações chegando como ataque, os Recíprocos entram em espiral de revide entre si. O Socrático com Margem de Perdão só revida depois de dois ataques seguidos: um erro de leitura não vira guerra.' };
          if (w === 'cc') return { cls: 'win-cc', k: e + '% de ruído · o Recíproco resistiu nesta rodada', t: 'Com ruído tão baixo, poucos erros aconteceram e o Recíproco ainda levou a maioria. Rode de novo: o resultado varia, porque o ruído é sorteado.' };
          if (w === 'ad') return { cls: 'win-ad', k: e + '% de ruído · Trasímaco vence', t: 'Com tanto ruído, a confiança não se sustenta e quem lacra sempre leva a arena.' };
          return { cls: 'win-mix', k: e + '% de ruído', t: 'Arena dividida.' };
        }
      })
    ];
    bindRange($('#p1Range'), $('#p1Val'), v => String(v), () => this.labs[0].run());
    bindRange($('#p2Range'), $('#p2Val'), v => '+' + v, v => { this.p2mx.update({ R: v, T: 3, S: -1, P: 0 }); this.labs[1].run(); });
    bindRange($('#p3Range'), $('#p3Val'), v => v + '%', () => { this.duel(true); this.labs[2].run(); });
    this.p2mx = buildMatrix($('#p2Matrix'), { R: 2, T: 3, S: -1, P: 0 }, { mini: true });
    this.seed = 7; this.duelToken = 0;
    $('#p3Reroll').addEventListener('click', () => { this.seed = (this.seed * 48271 + 11) % 2147483647; this.duel(true); });
    this.stage._onFrame = i => { if (Nav.cur === 4) this.runLab(i); };
    this.duel(false);
  },
  runLab(i) { const L = this.labs[i]; if (L && !L.ran) L.run(); },
  enter() { this.runLab(this.stage._fi || 0); },
  // Duelo de 20 rodadas: o mesmo sorteio de ruído para as duas duplas.
  // Revela rodada a rodada; onde a leitura falha, o som 3D se desloca e perde o brilho.
  duel(userAction) {
    const e = +$('#p3Range').value / 100, n = 20, rng = mulberry32(this.seed * 7919 + 1);
    const mask = Array.from({ length: n }, () => [rng() < e, rng() < e]);
    const play = t => {
      const a = [], b = [], fa = [], fb = [];
      let sum = 0;
      for (let r = 0; r < n; r++) {
        let x = STRAT[t](b, r), y = STRAT[t](a, r), nx = false, ny = false;
        if (x === C && mask[r][0]) { x = D; nx = true; }
        if (y === C && mask[r][1]) { y = D; ny = true; }
        a.push(x); b.push(y); fa.push(nx); fb.push(ny);
        const p = payoff(x, y, PAY0); sum += p[0] + p[1];
      }
      return { a, b, fa, fb, sum };
    };
    const cc = play('cc'), ck = play('ck');
    const rows = (res, title, cls) => {
      const box = html('<div class="duel-pair ' + cls + '"><div class="ttl"> <span>' + title + '</span><span>soma da dupla <b>' + nfmt(res.sum) + '</b></span> </div><div class="hist-row"><span class="who">A</span><div class="chips"></div> </div><div class="hist-row"><span class="who">B</span><div class="chips"></div> </div></div>');
      const [ra, rb] = box.querySelectorAll('.chips');
      res.a.forEach((m, i) => ra.appendChild(chip(m, (res.fa[i] ? 'noise ' : '') + (userAction && !REDUCED ? 'pre' : ''))));
      res.b.forEach((m, i) => rb.appendChild(chip(m, (res.fb[i] ? 'noise ' : '') + (userAction && !REDUCED ? 'pre' : ''))));
      return box;
    };
    const host = $('#p3Duel');
    host.innerHTML = '';
    host.appendChild(rows(cc, 'Dois Recíprocos', 't-cc'));
    host.appendChild(rows(ck, 'Dois com Margem de Perdão', 't-ck'));
    if (userAction && !REDUCED) {
      const token = ++this.duelToken, cols = $$('.duel-pair .chips', host);
      let sounds = 0;
      for (let r = 0; r < n; r++) {
        setTimeout(() => {
          if (token !== this.duelToken) return;
          cols.forEach(cl => { const c = cl.children[r]; if (c) c.classList.remove('pre'); });
          const flip = cc.fa[r] || cc.fb[r] || ck.fa[r] || ck.fb[r];
          if (flip && sounds < 3) { sounds++; Sound.play('noise'); }
        }, r * 60);
      }
    }
    const errs = cc.fa.filter(Boolean).length + cc.fb.filter(Boolean).length;
    let note;
    if (!errs) note = e === 0 ? 'Sem ruído, as duas duplas investigam as 20 rodadas e fazem 80 pontos cada.' : 'Nenhum erro de leitura caiu nesta conversa. Sorteie outra.';
    else {
      let k = -1;
      for (let r = n - 1; r >= 0; r--) { if (cc.a[r] === D && cc.b[r] === D) k = r; else break; }
      const ccTxt = k >= 0 && k < n - 1 ? 'Entre os Recíprocos, os erros viraram espiral: da rodada ' + (k + 1) + ' em diante, só ataque dos dois lados.' : 'Entre os Recíprocos, cada erro virou revide, e o revide virou outro revide.';
      note = 'Os quadrados com contorno âmbar são investigações que chegaram como ataque (' + plural(errs, 'erro', 'erros') + '). ' + ccTxt + ' Os de Margem de Perdão absorveram os erros isolados: ' + nfmt(ck.sum) + ' pontos somados, contra ' + nfmt(cc.sum) + ' dos Recíprocos.';
    }
    $('#p3DuelNote').textContent = note;
  }
};
/* ===================== 15 · ETAPA 5 · LABORATÓRIO LIVRE ===================== */
const PRESETS = [
  { name: 'Arena da Etapa 3', pop: { ac: 15, ad: 5, cc: 5 } },
  { name: 'Núcleo hostil', pop: { ad: 20, cc: 5 } },
  { name: 'Todos os arquétipos', pop: { cc: 4, ck: 4, gr: 3, dt: 3, ac: 4, rd: 3, ad: 4 } },
  { name: 'Ruído e perdão', pop: { cc: 10, ck: 10, ad: 5 }, noise: 10 }
];
const SB = {
  init() {
    this.pop = Object.assign({}, PRESETS[2].pop);
    this.pay = Object.assign({}, PAY0);
    const popHost = $('#sbPop');
    ORDER.forEach(t => {
      const row = html('<div class="pop-row t-' + t + '"><span class="nm"><i> </i>' + TYPES[t].name + '</span><div class="stepper"><button type="button" data-d="-1" aria-label="Menos um ' + TYPES[t].name + '">' + MINUS + '</button> <output>0</output><button type="button" data-d="1" aria-label="Mais um ' + TYPES[t].name + '">+</button></div></div>');
      row.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
        this.pop[t] = clamp((this.pop[t] || 0) + (+b.dataset.d), 0, 25);
        Sound.play('tick'); this.paintPop(); if (this.total() === 25) this.reset();
      }));
      row._t = t;
      popHost.appendChild(row);
    });
    PRESETS.forEach(p => {
      const b = html('<button class="btn btn-sm" type="button"></button>'); b.textContent = p.name;
      b.addEventListener('click', () => {
        Sound.play('tick');
        this.pop = {}; ORDER.forEach(t => { this.pop[t] = p.pop[t] || 0; });
        if (p.noise != null) { $('#sbNoise').value = p.noise; $('#sbNoise').dispatchEvent(new Event('input')); }
        this.paintPop(); this.reset();
      });
      $('#sbPresets').appendChild(b);
    });
    [['R', 'cc', 'Os dois investigam (cada um)'], ['T', 'dc', 'Você lacra, ele investiga (você)'], ['S', 'cd', 'Você investiga, ele lacra (você)'], ['P', 'dd', 'Os dois lacram (cada um)']].forEach(([k, cls, label]) => {
      const c = html('<div class="pay-cell ' + cls + '"><small>' + label + '</small><div class="stepper"><button type="button" data-d="-1" aria-label="Diminuir">' + MINUS + '</button><output></output><button type="button" data-d="1" aria-label="Aumentar">+</button></div></div>');
      const out = c.querySelector('output');
      const paint = () => { out.textContent = sgn(this.pay[k]); };
      c.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { this.pay[k] = clamp(this.pay[k] + (+b.dataset.d), -5, 5); paint(); Sound.play('tick'); }));
      paint();
      $('#sbPay').appendChild(c);
    });
    $('#sbPay').insertAdjacentHTML('afterend', '<p class="muted" style="font-size:13px;margin:10px 0 0">Valem a partir da próxima geração.</p>');
    bindRange($('#sbRounds'), $('#sbRoundsV'), v => String(v), () => {});
    bindRange($('#sbNoise'), $('#sbNoiseV'), v => v + '%', () => {});
    bindRange($('#sbK'), $('#sbKV'), v => String(v), () => {});
    this.arena = new Arena($('#sbArena'), {});
    this.chart = new PopChart($('#sbChart'));
    $('#sbStep').addEventListener('click', () => this.step(false));
    $('#sbAuto').addEventListener('click', () => (this.auto ? this.stopAuto() : this.startAuto()));
    $('#sbReset').addEventListener('click', () => { Sound.play('tick'); this.reset(); });
    this.paintPop();
    this.reset();
  },
  total() { return ORDER.reduce((s, t) => s + (this.pop[t] || 0), 0); },
  paintPop() {
    const tot = this.total();
    $$('#sbPop .pop-row').forEach(r => {
      const t = r._t;
      r.querySelector('output').textContent = this.pop[t] || 0;
      r.querySelector('[data-d="-1"]').disabled = !(this.pop[t] > 0);
      r.querySelector('[data-d="1"]').disabled = tot >= 25;
    });
    const el = $('#sbTotal');
    el.className = 'pop-total' + (tot !== 25 ? ' bad' : '');
    el.innerHTML = '<span>Total</span><span>' + tot + ' / 25' + (tot < 25 ? ' · faltam ' + (25 - tot) : '') + '</span>';
    const w = $('#sbWarn');
    if (tot !== 25) { w.hidden = false; w.textContent = 'Complete 25 agentes para rodar (agora: ' + tot + ').'; }
    else w.hidden = true;
    ['#sbStep', '#sbAuto', '#sbReset'].forEach(s => { $(s).disabled = tot !== 25; });
  },
  params() { return { rounds: +$('#sbRounds').value, noise: +$('#sbNoise').value / 100, pay: Object.assign({}, this.pay), k: +$('#sbK').value }; },
  reset() {
    if (this.total() !== 25) return;
    this.stopAuto();
    if (this.arena.busy) { setTimeout(() => this.reset(), 80); return; }
    this.arena.setPopulation(expand(this.pop));
    this.hist = [this.arena.counts()];
    this.chart.update(this.hist);
    renderLegend($('#sbLegend'), this.hist[0]);
    $('#sbAvgs').innerHTML = '<p class="muted" style="font-size:14px;margin:0">Avance uma geração para ver as médias.</p>';
    $('#sbGen').textContent = '0'; $('#sbPhase').textContent = 'pronto';
    $('#sbStep').disabled = false; $('#sbAuto').disabled = false;
  },
  async step(fromAuto) {
    if (this.arena.busy || this.total() !== 25) return null;
    $('#sbStep').disabled = true;
    $('#sbPhase').textContent = fromAuto ? 'automático' : '';
    const r = await this.arena.step(Object.assign(this.params(), { fast: !!fromAuto }));
    if (!r) { $('#sbStep').disabled = false; return null; }
    this.hist.push(r.counts);
    this.chart.update(this.hist);
    renderLegend($('#sbLegend'), r.counts);
    renderAvgs($('#sbAvgs'), r.avg);
    $('#sbGen').textContent = String(this.arena.gen);
    const one = Object.keys(r.counts).length === 1;
    $('#sbPhase').textContent = one ? 'arena estável · ' + TYPES[Object.keys(r.counts)[0]].short : (this.auto ? 'automático' : 'pronto');
    if (one) { this.stopAuto(); $('#sbStep').disabled = true; $('#sbAuto').disabled = true; Sound.play('gain'); }
    else { if (!this.auto) $('#sbStep').disabled = false; if (!fromAuto) Sound.play('gain'); }
    return r;
  },
  async startAuto() {
    if (this.auto) return;
    this.auto = true;
    const b = $('#sbAuto'); b.textContent = 'Pausar'; b.setAttribute('aria-pressed', 'true');
    $('#sbStep').disabled = true;
    let guard = 0;
    while (this.auto && Nav.cur === 5 && guard < 600) {
      guard++;
      if (this.total() !== 25) break;
      if (!Visible.on) { await sleep(300); continue; }
      if (this.arena.busy) { await sleep(60); continue; }
      const r = await this.step(true);
      if (!r) { await sleep(60); continue; }
      if (Object.keys(r.counts).length === 1) break;
      await sleep(260);
    }
    this.stopAuto();
  },
  stopAuto() {
    const was = this.auto;
    this.auto = false;
    const b = $('#sbAuto'); b.textContent = 'Rodar automático'; b.setAttribute('aria-pressed', 'false');
    if (!was) return;
    const settle = () => { if ($('#sbAuto').disabled || this.total() !== 25) return; $('#sbStep').disabled = false; $('#sbPhase').textContent = 'pronto'; };
    if (!this.arena.busy) settle();
    else { const t = setInterval(() => { if (!this.arena.busy) { clearInterval(t); settle(); } }, 60); }
  }
};
/* ===================== 16 · CARD PARA STORIES (na identidade do site) ===================== */
const PHRASES = [
  'Ser refutado não é perder. É sair da conversa com um erro a menos.',
  'Em encontro único, lacrar compensa. Em convívio, quem lacra fica para trás.',
  'Revidar protege. Perdoar um erro de leitura evita a guerra.',
  'Minha régua também pode estar errada. Por isso eu pergunto.',
  'O problema não é discordar. É jogar para a plateia.'
];
function svgImage(str) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(str);
  });
}
function loadImg(src) {
  return new Promise((res, rej) => {
    if (!src) { rej(new Error('sem logo')); return; }
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}
async function fontsReady() {
  if (!document.fonts || !document.fonts.load) return;
  const fonts = ['700 88px "Bodoni Moda"', 'italic 400 56px "Bodoni Moda"', '400 30px Inter', '500 30px Inter', '600 30px Inter', '600 50px "Grenze Gotisch"'];
  try { await Promise.race([Promise.all(fonts.map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]); } catch (e) { /* segue com as fontes de reserva */ }
}
function wrapText(x, text, maxW) {
  const words = text.split(' '), lines = [];
  let line = '';
  words.forEach(w => { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; });
  if (line) lines.push(line);
  return lines;
}
function rrect(x, a, b, w, h, r) {
  x.beginPath();
  x.moveTo(a + r, b); x.lineTo(a + w - r, b); x.arcTo(a + w, b, a + w, b + r, r);
  x.lineTo(a + w, b + h - r); x.arcTo(a + w, b + h, a + w - r, b + h, r);
  x.lineTo(a + r, b + h); x.arcTo(a, b + h, a, b + h - r, r);
  x.lineTo(a, b + r); x.arcTo(a, b, a + r, b, r);
  x.closePath();
}
let GRAIN = null;
function grain(x, W, H, alpha) {
  if (!GRAIN) {
    GRAIN = document.createElement('canvas'); GRAIN.width = GRAIN.height = 160;
    const g = GRAIN.getContext('2d'), im = g.createImageData(160, 160);
    for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    g.putImageData(im, 0, 0);
  }
  x.save(); x.globalAlpha = alpha; x.fillStyle = x.createPattern(GRAIN, 'repeat'); x.fillRect(0, 0, W, H); x.restore();
}
const Card = {
  phrase: 0, noLogo: false,
  init() {
    const host = $('#cardPhrases');
    PHRASES.forEach((p, i) => {
      const l = html('<label class="phrase"><input type="radio" name="cardPhrase" value="' + i + '"' + (i === 0 ? ' checked' : '') + '><span></span></label>');
      l.querySelector('span').textContent = '“' + p + '”';
      l.querySelector('input').addEventListener('change', () => { this.phrase = i; this.draw(); });
      host.appendChild(l);
    });
    $('#cardDownload').addEventListener('click', () => this.download());
    $('#cardShare').addEventListener('click', () => this.share());
    $('#cardGoS2').addEventListener('click', () => { Nav.unlock(2); Nav.go(2); });
  },
  enter() {
    this.d = store.get('s2', null);
    $('#cardEmpty').hidden = !!this.d;
    $('#cardDownload').disabled = !this.d;
    $('#cardShare').hidden = !(navigator.canShare && window.File);
    $('#cardShare').disabled = !this.d;
    this.draw();
  },
  async draw() {
    const id = (this.drawId = (this.drawId || 0) + 1);
    const cv = $('#cardCanvas'), x = cv.getContext('2d'), W = 1080, H = 1920, d = this.d;
    await fontsReady();
    if (id !== this.drawId) return;
    const pOn = d ? pctOf(d.on, d.on + d.off) : 50;
    let img = null, logo = null;
    try { img = await svgImage(buildBust('socrates', { explicit: true, noHalo: true, lantern: pOn >= 50, sophist: pOn < 50, expr: pOn >= 50 ? 'cooperando' : 'cinico', w: 430, h: 507 })); } catch (e) { img = null; }
    if (!this.noLogo) { try { logo = await loadImg(BRAND.logo); } catch (e) { logo = null; } }
    if (id !== this.drawId) return;
    const LS = v => { if ('letterSpacing' in x) x.letterSpacing = v; };
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.textBaseline = 'alphabetic'; x.textAlign = 'left';
    // fundo preto com o brilho vermelho da capa do site e um grão leve
    x.fillStyle = '#0B0B0B'; x.fillRect(0, 0, W, H);
    const glow = x.createRadialGradient(540, 360, 0, 540, 360, 860);
    glow.addColorStop(0, 'rgba(148,0,8,.42)'); glow.addColorStop(1, 'rgba(148,0,8,0)');
    x.fillStyle = glow; x.fillRect(0, 0, W, H);
    grain(x, W, H, 0.07);
    rrect(x, 54, 54, W - 108, H - 108, 34); x.strokeStyle = '#2B2B2B'; x.lineWidth = 2; x.stroke();
    // marca
    let bx = 100;
    if (logo) { try { x.drawImage(logo, 100, 112, 76, 76); bx = 192; } catch (e) { /* sem logo */ } }
    LS('0px'); x.fillStyle = '#F3F1EF'; x.font = '600 52px "Grenze Gotisch", "Bodoni Moda", Georgia, serif';
    x.fillText('Convertendo Crente', bx, 168);
    LS('3px'); x.fillStyle = '#F4515C'; x.font = '600 23px Inter, Arial, sans-serif';
    x.fillText('ENSAIO JOGÁVEL · SÓCRATES × TRASÍMACO', 100, 262);
    LS('-1px'); x.fillStyle = '#F3F1EF'; x.font = '700 88px "Bodoni Moda", "Bodoni 72", Didot, Georgia, serif';
    x.fillText('Meu diagnóstico', 100, 362); x.fillText('na ágora', 100, 458);
    // busto com o brilho azul da lanterna (só com a lanterna acesa)
    if (pOn >= 50) {
      const gx = 60 + 186 * 430 / 224, gy = 500 + 210 * 507 / 264, gr = x.createRadialGradient(gx, gy, 0, gx, gy, 170);
      gr.addColorStop(0, 'rgba(96,165,250,.55)'); gr.addColorStop(0.45, 'rgba(96,165,250,.16)'); gr.addColorStop(1, 'rgba(96,165,250,0)');
      x.fillStyle = gr; x.fillRect(gx - 170, gy - 170, 340, 340);
    }
    if (img) x.drawImage(img, 60, 500, 430, 507);
    // placar
    LS('3px'); x.fillStyle = '#B3AEAA'; x.font = '600 23px Inter, Arial, sans-serif';
    x.fillText('PLACAR FINAL', 560, 620);
    LS('-2px'); x.fillStyle = '#F3F1EF'; x.font = '700 190px "Bodoni Moda", "Bodoni 72", Didot, Georgia, serif';
    x.fillText(d ? nfmt(d.total) : '—', 548, 806);
    LS('0px'); x.fillStyle = '#F3F1EF'; x.font = '500 32px Inter, Arial, sans-serif';
    x.fillText('pontos de clareza', 560, 864);
    x.fillStyle = '#B3AEAA'; x.font = '400 27px Inter, Arial, sans-serif';
    x.fillText(d ? d.rounds + ' rodadas · 5 interlocutores' : 'jogue a Etapa 2', 560, 910);
    x.fillStyle = '#2B2B2B'; x.fillRect(100, 1040, 880, 2);
    // lanterna × máscara
    LS('3px'); x.font = '600 23px Inter, Arial, sans-serif';
    x.fillStyle = '#60A5FA'; x.fillText('LANTERNA ACESA', 100, 1100);
    x.textAlign = 'right'; x.fillStyle = '#F4515C'; x.fillText('MÁSCARA DE TRASÍMACO', 980, 1100);
    LS('0px'); x.font = '700 72px "Bodoni Moda", "Bodoni 72", Didot, Georgia, serif';
    x.textAlign = 'left'; x.fillStyle = '#60A5FA'; x.fillText(d ? pOn + '%' : '—', 100, 1180);
    x.textAlign = 'right'; x.fillStyle = '#F4515C'; x.fillText(d ? (100 - pOn) + '%' : '—', 980, 1180);
    x.textAlign = 'left';
    rrect(x, 100, 1206, 880, 26, 13); x.fillStyle = '#1D1D1D'; x.fill();
    if (d) {
      x.save(); rrect(x, 100, 1206, 880, 26, 13); x.clip();
      x.fillStyle = '#60A5FA'; x.fillRect(100, 1206, 880 * pOn / 100, 26);
      x.fillStyle = '#F4515C'; x.fillRect(100 + 880 * pOn / 100, 1206, 880 * (100 - pOn) / 100, 26);
      x.restore();
    }
    // estilo
    LS('3px'); x.fillStyle = '#B3AEAA'; x.font = '600 23px Inter, Arial, sans-serif';
    x.fillText('MEU JOGO MAIS PARECIDO COM', 100, 1318);
    LS('-0.5px'); x.fillStyle = '#F3F1EF'; x.font = '700 56px "Bodoni Moda", "Bodoni 72", Didot, Georgia, serif';
    x.fillText(d ? TYPES[d.style].name : '—', 100, 1386);
    // frase
    LS('0px');
    const quote = '“' + PHRASES[this.phrase] + '”';
    let fs = 56, lh = 68;
    x.font = 'italic 400 ' + fs + 'px "Bodoni Moda", "Bodoni 72", Didot, Georgia, serif';
    let lines = wrapText(x, quote, 840);
    if (lines.length > 3) { fs = 47; lh = 58; x.font = 'italic 400 ' + fs + 'px "Bodoni Moda", "Bodoni 72", Didot, Georgia, serif'; lines = wrapText(x, quote, 840); }
    lines = lines.slice(0, 4);
    x.fillStyle = '#60A5FA'; x.fillRect(100, 1440, 4, lines.length * lh + 18);
    x.fillStyle = '#F3F1EF';
    lines.forEach((l, i) => x.fillText(l, 132, 1440 + fs + i * lh));
    // assinatura
    x.fillStyle = '#2B2B2B'; x.fillRect(100, 1676, 880, 2);
    x.fillStyle = '#F3F1EF'; x.font = '600 32px Inter, Arial, sans-serif';
    x.fillText(BRAND.handle + ' · ' + BRAND.community, 100, 1734);
    x.fillStyle = '#B3AEAA'; x.font = '400 23px Inter, Arial, sans-serif';
    x.fillText('Gerado no próprio aparelho, sem nome e sem dados pessoais.', 100, 1776);
  },
  async blob() {
    const get = () => new Promise((res, rej) => { try { $('#cardCanvas').toBlob(b => (b ? res(b) : rej(new Error('vazio'))), 'image/png'); } catch (e) { rej(e); } });
    try { return await get(); }
    catch (e) { this.noLogo = true; await this.draw(); return get(); } // logo de outro domínio: refaz sem ele
  },
  async download() {
    if (!this.d) return;
    await this.draw();
    let b = null;
    try { b = await this.blob(); } catch (e) { b = null; }
    if (!b) return;
    const url = URL.createObjectURL(b), a = document.createElement('a');
    a.href = url; a.download = 'card-socrates-x-trasimaco.png';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    Sound.play('gain');
  },
  async share() {
    if (!this.d) return;
    await this.draw();
    try {
      const b = await this.blob();
      const file = new File([b], 'card-socrates-x-trasimaco.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: 'Sócrates × Trasímaco' });
      else this.download();
    } catch (e) { /* compartilhamento cancelado */ }
  }
};
/* ===================== 17 · INÍCIO ===================== */
function initTabs() {
  const stage = $('[data-stage="5"]');
  const tabs = $$('.tabs [data-tab]', stage);
  tabs.forEach(t => t.addEventListener('click', () => { Sound.play('tick'); Frames.show(stage, +t.dataset.tab); }));
  stage._onFrame = i => {
    tabs.forEach(t => t.setAttribute('aria-selected', String(+t.dataset.tab === i)));
    if (i !== 0) SB.stopAuto();
    if (i === 2) Card.enter();
  };
}
function boot() {
  const at = (k, d) => (HOST.getAttribute(k) || '').trim() || d;
  BRAND.handle = at('perfil', BRAND.handle);
  BRAND.community = at('comunidade', BRAND.community);
  BRAND.communityShort = BRAND.community.replace(/^comunidade\s+/i, '') || BRAND.community;
  BRAND.initiative = 'Iniciativa ' + BRAND.handle;
  BRAND.logo = at('logo', BRAND.logo);
  BRAND.link = at('link-comunidade', BRAND.link);
  $$('[data-community-link]').forEach(a => { a.href = BRAND.link; });
  $$('[data-community]').forEach(e => { e.textContent = BRAND.community; });
  $$('[data-community-short]').forEach(e => { e.textContent = BRAND.communityShort; });
  $$('[data-handle]').forEach(e => { e.textContent = BRAND.handle; });
  $$('[data-initiative]').forEach(e => { e.textContent = BRAND.initiative; });
  const ld = $('#loading'); if (ld) ld.remove();
  Visible.init();
  Motion.init();
  Sound.init();
  Nav.init();
  S0.init(); S1.init(); S2.init(); S3.init(); S4.init(); SB.init(); Card.init();
  initTabs();
  Nav.hooks = {
    0: { enter: () => NET.kick() },
    3: { leave: () => S3.stopAuto() },
    4: { enter: () => S4.enter() },
    5: { enter: () => { if ($('[data-stage="5"]')._fi === 2) Card.enter(); }, leave: () => SB.stopAuto() }
  };
  $('#resetAll').addEventListener('click', () => { store.clear(); location.reload(); });
  Nav.go(0, true);
}
/* ===================== 18 · O ELEMENTO <jogo-socrates> ===================== */ class JogoSocrates extends HTMLElement {
  connectedCallback() {
    if (this._mounted) return;
    this._mounted = true;
    if (HOST && HOST !== this) { this.textContent = 'O jogo Sócrates × Trasímaco só pode aparecer uma vez por página.'; return; }
    HOST = this;
    const sr = this.attachShadow({ mode: 'open' });
    sr.innerHTML = '<style>' + CSS + '</style>' + MARKUP;
    ROOT = sr;
    SCROLLER = sr.querySelector('#scroller');
    let booted = false;
    const go = () => { if (booted) return; booted = true; try { boot(); } catch (e) { console.error('[jogo-socrates]', e); } };
    // Só monta o jogo quando o visitante chega perto dele: a home não paga o custo antes disso.
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin: '900px 0px' });
      io.observe(this);
    } else go();
  }
}
if (window.customElements && !customElements.get('jogo-socrates')) customElements.define('jogo-socrates', JogoSocrates);
})();
