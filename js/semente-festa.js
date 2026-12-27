// Festa da Semente: animação 3D curta, com som, cada vez que o membro ganha Sementes.
// A semente cai, quica, brota e solta brilho. É um desenho em WebGL (sem biblioteca e sem arquivo para baixar).
// Não trava a tela: a pessoa continua lendo por baixo. Com "Reduzir movimento" ligado, vira um cartão parado.
// Quem chama: js/telemetria.js, quando o banco confirma o crédito.
//
// A fila fica em sessionStorage: se a página mudar antes da hora (ex.: ir para a Anamnese), a festa aparece na próxima.

import { somSemente } from "./ui-sons.js";
import { icone3d } from "./icones-3d.js";

const CHAVE = "cc-membros-festa"; // prefixo cc-membros: some no "Sair" e fica à parte no modo membro novo
const FRASES = {
  boas_vindas: "Boas-vindas! Ela vale um voto no próximo debate temático.",
  bloco_1: "Bloco 1 do debate concluído.",
  bloco_2: "Bloco 2 do debate concluído.",
  espelho_protocolo: "Espelho e Protocolo concluídos.",
  exercicio_transferencia: "Exercício do debate concluído.",
  micro: "Microcalibração feita.",
  guia: "Guia concluído.",
  expedicao: "Expedição concluída.",
  semente_recebida: "Um colega semeou uma contribuição sua no Mural.",
};
const FRASE_VARIAS = "Sua jornada rendeu. Elas valem votos no próximo debate temático.";

function ler() {
  try {
    const v = JSON.parse(sessionStorage.getItem(CHAVE) || "[]");
    return Array.isArray(v) ? v.filter((x) => FRASES[x?.motivo] && x.n > 0) : [];
  } catch (_) {
    return [];
  }
}
function gravar(fila) {
  try {
    if (fila.length) sessionStorage.setItem(CHAVE, JSON.stringify(fila));
    else sessionStorage.removeItem(CHAVE);
  } catch (_) {}
}

/** Junta Sementes ganhas à fila; várias seguidas viram uma festa só. */
export function festejarSemente(motivo, n = 1) {
  if (!FRASES[motivo] || !(n > 0)) return;
  gravar([...ler(), { motivo, n }]);
  agendar(700);
}

// Pode aparecer sobre o leitor, mas espera o tour, o vídeo da Lente e qualquer outra janela.
const telaLivre = () =>
  !document.hidden &&
  !document.querySelector("dialog[open]:not(.leitor-dialog),.nz-revela,.pf-chegando") &&
  !document.activeElement?.matches("input,textarea,select");

let timer = 0;
let naTela = false;
function agendar(ms) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (naTela || !telaLivre()) return agendar(400);
    const fila = ler();
    if (!fila.length) return;
    // Só sai da fila depois de vista: se a página mudar no meio, ela aparece na próxima.
    setTimeout(() => gravar(ler().slice(fila.length)), 1600);
    mostrar(fila);
  }, ms);
}
if (ler().length) agendar(1500);

function mostrar(fila) {
  naTela = true;
  const total = fila.reduce((s, x) => s + x.n, 0);
  const motivos = new Set(fila.map((x) => x.motivo));
  const boasVindas = motivos.has("boas_vindas");
  const parado = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const caixa = document.createElement("div");
  caixa.className = `sf-festa${parado ? " parada" : ""}`;
  caixa.innerHTML =
    '<div class="sf-luz" aria-hidden="true"></div><div class="sf-palco" aria-hidden="true"></div>' +
    `<div class="sf-texto" role="status"><strong></strong><p></p></div>`;
  caixa.querySelector("strong").textContent = `+${total} ${total === 1 ? "Semente" : "Sementes"}`;
  caixa.querySelector("p").textContent = motivos.size === 1 ? FRASES[fila[0].motivo] : FRASE_VARIAS;
  const palco = caixa.querySelector(".sf-palco");
  const parar = (!parado && desenhar(palco)) || (palco.insertAdjacentHTML("beforeend", icone3d("semente")), () => {});
  if (!parado) {
    for (let i = 0; i < 14; i++) {
      const f = document.createElement("i");
      const a = (i / 14) * Math.PI * 2 + 0.2;
      const r = 92 + ((i * 37) % 56);
      f.style.cssText = `--x:${(Math.cos(a) * r).toFixed(0)}px;--y:${(Math.sin(a) * r * 0.86).toFixed(0)}px;--d:${((i * 53) % 220) + 1050}ms;--g:${(i * 97) % 360}deg;--t:${7 + ((i * 5) % 7)}px`;
      palco.append(f);
    }
  }
  // Dentro do leitor (janela modal) o aviso precisa morar nela para aparecer por cima.
  (document.querySelector(".leitor-dialog[open]") || document.body).append(caixa);
  if (navigator.userActivation?.hasBeenActive ?? true) somSemente(parado);

  let saiu = false;
  const sair = () => {
    if (saiu) return;
    saiu = true;
    // Primeiro garante a saída; o voo é enfeite e nunca pode deixar o aviso preso na tela.
    caixa.classList.add("sai");
    setTimeout(() => {
      parar();
      caixa.remove();
      naTela = false;
      if (ler().length) agendar(300);
    }, 620);
    // A semente voa até "Perfil", onde fica o saldo. Com o leitor aberto a barra fica escondida: só some.
    const aba = document.querySelector("dialog[open]") ? null : document.querySelector('.app-tabs a[data-destino="perfil"]');
    const alvo = aba?.getBoundingClientRect();
    if (alvo?.width && !parado) {
      const p = palco.getBoundingClientRect();
      palco.style.setProperty("--vx", `${(alvo.left + alvo.width / 2 - p.left - p.width / 2).toFixed(0)}px`);
      palco.style.setProperty("--vy", `${(alvo.top + alvo.height / 2 - p.top - p.height / 2).toFixed(0)}px`);
      caixa.classList.add("voa");
      setTimeout(() => {
        aba.classList.add("sf-chegou");
        setTimeout(() => aba.classList.remove("sf-chegou"), 700);
      }, 520);
    }
  };
  caixa.addEventListener("click", sair);
  setTimeout(sair, boasVindas ? 5600 : 3600);
}

/* ---------- a semente em WebGL ---------- */
const VERTICE = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const PIXEL = `precision highp float;
uniform vec2 r;uniform float t;
mat2 R(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float ease(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
float mola(float a,float x){x=max(0.,x-a);return 1.-exp(-5.*x)*cos(11.*x);}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float gY,gS,gC,gA,gG;
float semente(vec3 p){
  p.y-=gY;p.y/=gS;p.xz*=sqrt(gS);
  p.xy*=R(gG);
  float b=1.-.30*smoothstep(-.1,.5,p.y);
  vec3 e=vec3(.36*b,.36,.33*b);
  float k0=length(p/e),k1=length(p/(e*e));
  float d=k0*(k0-1.)/k1;
  return d+.012*smoothstep(.05,.0,abs(p.x))*smoothstep(-.1,.3,p.y);
}
float folha(vec3 p,float lado,float esc){
  p-=vec3(0.,gY+.26+.52*gC,0.);
  p.x*=lado;p/=max(esc,.02);
  p.xz*=R(.28);
  p.yz*=R(-.42);
  p.xy*=R(-(1.4-gA*.86));
  p.x-=.5;
  p.y+=.30*p.x*p.x-.07;
  p.y-=.55*p.z*p.z;
  float w=.29*pow(max(0.,1.-pow(abs(p.x)/.52,1.7)),.95)*(1.-.45*p.x);
  vec2 q=vec2(max(abs(p.x)-.51,0.),max(abs(p.z)-w,0.));
  float d=length(vec3(q.x,max(abs(p.y)-.022,0.),q.y))-.02;
  return d*.55*max(esc,.02);
}
float caule(vec3 p){
  p.y-=gY+.18;float h=.12+.50*gC;
  p.x+=.05*sin(p.y*5.);
  p.y-=clamp(p.y,0.,h);
  return length(p)-.05*smoothstep(0.,.2,gC);
}
vec2 cena(vec3 p){
  p.xz*=R(.42*sin(t*1.5-1.9)+5.6*(1.-ease(0.,1.7,t)));
  float s=semente(p);
  if(gC<.01)return vec2(s,0.);
  float f=min(folha(p,1.,gA),folha(p,-1.,gA*.88));
  f=smin(f,caule(p),.06);
  return s<f?vec2(s,0.):vec2(f,1.);
}
void main(){
  vec2 u=(2.*gl_FragCoord.xy-r)/r.y;
  float q=clamp(t/.45,0.,1.);
  float pulo=t<.45?2.6*(1.-q*q):.34*abs(sin((t-.45)*8.))*exp(-(t-.45)*5.);
  gY=-.60+pulo;
  gS=1.-.24*exp(-pow((t-.49)*16.,2.))+.06*exp(-pow((t-.9)*9.,2.));
  gG=.0+.9*(1.-ease(.0,.6,t));
  gC=ease(.8,1.35,t)*mola(.8,t);
  gA=clamp(mola(1.02,t),0.,1.15)*ease(1.,1.2,t);
  vec3 o=vec3(0.,.55,4.2),d=normalize(vec3(u*.31,-1.));
  d.yz*=R(-.14);
  float z=2.4;vec2 h;bool achou=false;
  for(int i=0;i<72;i++){h=cena(o+d*z);if(h.x<.002){achou=true;break;}z+=h.x*.85;if(z>6.5)break;}
  float chao=(-1.0-o.y)/d.y;vec3 g=o+d*chao;
  float sombra=chao>0.?.55*exp(-dot(g.xz,g.xz)*(3.4-1.6*clamp(pulo,0.,1.)))*(1.-.6*clamp(pulo,0.,1.)):0.;
  if(!achou){
    gl_FragColor=vec4(0.,0.,0.,sombra);return;
  }
  vec3 p=o+d*z;vec2 e=vec2(.004,0.);
  vec3 n=normalize(vec3(cena(p+e.xyy).x-cena(p-e.xyy).x,cena(p+e.yxy).x-cena(p-e.yxy).x,cena(p+e.yyx).x-cena(p-e.yyx).x));
  vec3 l=normalize(vec3(-.55,.9,.7)),v=-d,m=normalize(l+v);
  float dif=clamp(dot(n,l)*.6+.4,0.,1.),esp=pow(max(dot(n,m),0.),h.y<.5?60.:38.),fr=pow(1.-max(dot(n,v),0.),3.);
  vec3 base=h.y<.5?mix(vec3(.24,.09,.03),vec3(.80,.43,.15),dif):mix(vec3(.02,.24,.10),vec3(.42,.93,.36),dif);
  vec3 c=base*(.35+.8*dif);
  c+=esp*(h.y<.5?vec3(1.,.9,.7)*.95:vec3(.85,1.,.85)*.6);
  c+=fr*(h.y<.5?vec3(1.,.72,.35)*.6:vec3(.6,1.,.6)*.45);
  c+=.12*vec3(.3,.6,1.)*max(-n.x,0.)*fr;
  c=c/(1.+.18*c);
  gl_FragColor=vec4(pow(c,vec3(.92)),1.);
}`;

/** Desenha no palco e devolve a função que para; null se o aparelho não tiver WebGL. */
function desenhar(palco) {
  const tela = document.createElement("canvas");
  const lado = Math.round(260 * Math.min(devicePixelRatio || 1, 1.75));
  tela.width = tela.height = lado;
  const gl = tela.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const prog = gl.createProgram();
  for (const [tipo, fonte] of [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, PIXEL]]) {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, fonte);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aP = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(aP);
  gl.vertexAttribPointer(aP, 2, gl.FLOAT, false, 0, 0);
  gl.uniform2f(gl.getUniformLocation(prog, "r"), lado, lado);
  const uT = gl.getUniformLocation(prog, "t");
  palco.append(tela);
  let quadro = 0;
  let inicio = 0;
  const passo = (agora) => {
    inicio ||= agora;
    gl.uniform1f(uT, (agora - inicio) / 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    quadro = requestAnimationFrame(passo);
  };
  quadro = requestAnimationFrame(passo);
  return () => {
    cancelAnimationFrame(quadro);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
}
