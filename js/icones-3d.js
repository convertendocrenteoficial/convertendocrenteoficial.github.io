// Ícones 3D suaves do Meu Perfil (PR D): SVG próprio, com gradiente radial e brilho especular.
// Usados só em 4 pontos: Palco do Hero (lente), Trilha de Maturação, Faixa Bento (4 métricas) e emblemas de selos conquistados.
// O Selo de Verificado (PR F) fica ao lado do nome no Meu Perfil e na prévia do tour (js/tour-onboarding.js).
// Cada chamada gera ids únicos: o mesmo ícone pode aparecer várias vezes na página.

let n = 0;

// Tons fixos por pilar de dado: [luz, base, sombra].
const TONS = {
  semente: ["#BBF7D0", "#22C55E", "#0F5C2E"],
  ciclo: ["#FDE9B8", "#F59E0B", "#7C4A03"],
  selo: ["#F3E8FF", "#A855F7", "#581C87"],
  protocolo: ["#CFFAFE", "#06B6D4", "#0E5468"],
  // Trilha de Maturação: cor própria por estágio, e o Fruto em rubi
  grao: ["#FFF1D2", "#CFA263", "#5E3A16"],
  raiz: ["#FDE3B0", "#D9822B", "#6B3206"],
  broto: ["#D1FAE5", "#34D399", "#0B6B4B"],
  tronco: ["#F6D7B0", "#B4743A", "#54290D"],
  fruto: ["#FFD0A8", "#EF3340", "#7A0A1C"],
  lente: ["var(--pf-accent-soft)", "var(--pf-accent)", "var(--pf-accent-forte)"],
};

function defs(id, [luz, base, sombra]) {
  const s = (o, c, a) => `<stop offset="${o}" style="stop-color:${c}"${a === undefined ? "" : ` stop-opacity="${a}"`}/>`;
  return (
    "<defs>" +
    `<radialGradient id="${id}c" cx=".34" cy=".26" r=".85">${s(0, luz)}${s(0.42, base)}${s(1, sombra)}</radialGradient>` +
    `<radialGradient id="${id}f" cx=".5" cy=".9" r=".9">${s(0, base)}${s(1, sombra)}</radialGradient>` +
    // Em coordenadas do desenho: um traço reto não tem largura de caixa, e o gradiente normal sumiria.
    `<linearGradient id="${id}u" gradientUnits="userSpaceOnUse" x1="10" y1="10" x2="36" y2="46">${s(0, luz)}${s(0.35, base)}${s(1, sombra)}</linearGradient>` +
    `<linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1">${s(0, "#fff", 0.75)}${s(1, "#fff", 0)}</linearGradient>` +
    "</defs>"
  );
}

const FORMAS = {
  // Moeda Sementes: semente com o broto de duas folhas (o estágio Semente usa "grao")
  semente: (id) =>
    `<path d="M24 25C23 16 17 10 7.5 9.5 8 18.5 14 24.5 24 25z" fill="url(#${id}c)"/>` +
    `<path d="M24.5 22C25 12.5 31 6 41 5c0 10-6.5 16.5-16.5 17z" fill="url(#${id}c)"/>` +
    `<path d="M24.2 20v10" stroke="url(#${id}f)" stroke-width="3" stroke-linecap="round"/>` +
    `<ellipse cx="24" cy="35" rx="12" ry="9" fill="url(#${id}c)"/>` +
    `<ellipse cx="20.5" cy="31" rx="5" ry="2.6" fill="url(#${id}b)" transform="rotate(-18 20.5 31)"/>` +
    `<path d="M28.5 15.5c2-3.5 5-6 8.5-7.3" stroke="#fff" stroke-opacity=".55" stroke-width="1.4" stroke-linecap="round" fill="none"/>`,
  // Anel do ciclo com ponteiro
  ciclo: (id) =>
    `<circle cx="24" cy="24" r="19" fill="url(#${id}c)"/>` +
    `<circle cx="24" cy="24" r="12.5" fill="#0B101C"/>` +
    `<circle cx="24" cy="24" r="12.5" fill="url(#${id}f)" opacity=".38"/>` +
    `<path d="M24 16.5V24l5 3.2" stroke="#FFF3D6" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>` +
    `<path d="M10.5 19A14.5 14.5 0 0 1 22 9.2" stroke="#fff" stroke-opacity=".7" stroke-width="2.6" stroke-linecap="round" fill="none"/>`,
  // Medalha com fita
  selo: (id) =>
    `<path d="M15 27l-4.5 16 7-3 4.5 5 3.5-15zM33 27l4.5 16-7-3-4.5 5-3.5-15z" fill="url(#${id}f)"/>` +
    `<circle cx="24" cy="19" r="15" fill="url(#${id}c)"/>` +
    `<circle cx="24" cy="19" r="10.5" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width="1.4"/>` +
    `<path d="M24 12l2.2 4.5 4.9.7-3.5 3.5.8 4.9-4.4-2.3-4.4 2.3.8-4.9-3.5-3.5 4.9-.7z" fill="#fff" fill-opacity=".92"/>` +
    `<ellipse cx="18.5" cy="9.8" rx="6" ry="2.8" fill="url(#${id}b)" transform="rotate(-28 18.5 9.8)"/>`,
  // Escudo do protocolo
  protocolo: (id) =>
    `<path d="M24 4l16 5.5v12.3C40 32.5 33.5 40 24 44 14.5 40 8 32.5 8 21.8V9.5z" fill="url(#${id}c)"/>` +
    `<path d="M24 8.5l12 4.2v9.4c0 8-4.7 13.7-12 17z" fill="#06283B" fill-opacity=".2"/>` +
    `<path d="M16.5 24l5.3 5.3L32 18.5" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>` +
    `<path d="M12 12.3L23 8.5" stroke="#fff" stroke-opacity=".7" stroke-width="2.2" stroke-linecap="round"/>`,
  // Estágio Semente: grão fechado, ainda sem folha
  grao: (id) =>
    `<path d="M33.500 5.500C22 6.500 10 16.500 9.500 29.500 9.200 38 15 43 22.500 42.500 34.500 41.500 42 28 38.500 13.500 37.700 9.500 36.500 6.500 33.500 5.500z" fill="url(#${id}c)"/>` +
    `<path d="M33 8.500C31 20 25 32 14.500 39.500" stroke="#5E3A16" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/>` +
    `<ellipse cx="19.5" cy="19" rx="7" ry="3.2" fill="url(#${id}b)" transform="rotate(-48 19.5 19)"/>`,
  // Raízes abertas embaixo da terra, saindo do grão. O verde só nasce no Broto.
  raiz: (id) =>
    `<path d="M24 5c5.500 3 7.500 8 6.500 14h-13C16.500 13 18.500 8 24 5z" fill="url(#${id}c)"/>` +
    `<path d="M24 9v9" stroke="#6B3206" stroke-opacity=".5" stroke-width="1.6" stroke-linecap="round"/>` +
    `<path d="M24 20v24M24 24C20 31 13 29 8 37M24 24c4 7 11 5 16 13M24 31c-2 6-7 6-9 12M24 31c2 6 7 6 9 12" stroke="url(#${id}u)" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<ellipse cx="24" cy="20" rx="15" ry="5.5" fill="url(#${id}c)"/>` +
    `<ellipse cx="20" cy="18" rx="8" ry="2" fill="url(#${id}b)"/>`,
  // Broto: duas folhas num talo
  broto: (id) =>
    `<path d="M24 45V23" stroke="url(#${id}u)" stroke-width="4.6" stroke-linecap="round"/>` +
    `<path d="M23.5 29C22 17 14.5 10 3.5 9.5 4 21.5 11.5 29 23.5 29z" fill="url(#${id}c)"/>` +
    `<path d="M24.5 24C25 12.5 32.5 4.5 44.5 3.500c0 12.5-7.5 20.5-20 20.500z" fill="url(#${id}c)"/>` +
    `<path d="M8.5 13c5 2 9 6 11.5 11M39.5 8.500c-5 2-9 6-11.5 11" stroke="#fff" stroke-opacity=".55" stroke-width="1.6" stroke-linecap="round"/>`,
  // Tronco cortado, com os anéis e um ramo novo
  tronco: (id) =>
    `<path d="M12 15h24l1.5 19c.4 4.5 3 6.5 6.5 9.500H4c3.5-3 6.1-5 6.5-9.500z" fill="url(#${id}u)"/>` +
    `<path d="M18 23l-1 14M24.5 25v15M31 23l1 13" stroke="#2B1204" stroke-opacity=".45" stroke-width="1.8" stroke-linecap="round"/>` +
    `<ellipse cx="24" cy="14.5" rx="12.5" ry="6" fill="url(#${id}c)"/>` +
    `<ellipse cx="24" cy="14.5" rx="7.5" ry="3.4" stroke="#54290D" stroke-opacity=".55" stroke-width="1.5"/>` +
    `<ellipse cx="24" cy="14.5" rx="3" ry="1.3" fill="#54290D" fill-opacity=".55"/>` +
    `<path d="M36 25c.5-5.5 4-8.5 10-8.5 0 6-3.7 9-10 8.500z" fill="#4ADE80"/>`,
  // Fruto: a maçã madura da marca
  fruto: (id) =>
    `<path d="M24 13.500c-5-4.5-18-3.5-18 10.5 0 10 6.5 20.5 12.5 20.5 2.5 0 3.5-1.2 5.5-1.200s3 1.2 5.5 1.200C35.5 44.5 42 34 42 24c0-14-13-15-18-10.500z" fill="url(#${id}c)"/>` +
    `<path d="M24 14c0-4 .8-7 3.5-9.8" stroke="#7C4A1E" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M27.5 9.500C29.5 4.5 34 2.5 40 3.5 38.5 9 34 11.5 27.5 9.500z" fill="#4ADE80"/>` +
    `<ellipse cx="14.8" cy="20" rx="3.6" ry="6.2" fill="url(#${id}b)" transform="rotate(20 14.8 20)"/>`,
  // Lente de vidro (na cor da lente do ciclo)
  lente: (id) =>
    `<path d="M33 33l9 9" stroke="url(#${id}f)" stroke-width="7" stroke-linecap="round"/>` +
    `<circle cx="21" cy="21" r="17" fill="url(#${id}c)"/>` +
    `<circle cx="21" cy="21" r="11.5" fill="#0B101C" fill-opacity=".55"/>` +
    `<ellipse cx="17" cy="15.5" rx="6" ry="3.4" fill="url(#${id}b)" transform="rotate(-32 17 15.5)"/>`,
};

const svg = (corpo, classe) => `<svg class="${classe}" viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false">${corpo}</svg>`;

export function icone3d(nome) {
  const id = `i3d${++n}`;
  return svg(defs(id, TONS[nome]) + FORMAS[nome](id), "i3d");
}

/** Emblema de selo conquistado: moeda violeta facetada com o desenho do selo em relevo. `traco` = paths 24×24. */
export function emblema3d(traco) {
  const id = `i3d${++n}`;
  const hexagono = "M24 3.5l15.5 8.2a4 4 0 0 1 2.1 3.5v17.6a4 4 0 0 1-2.1 3.5L24 44.5 8.5 36.3a4 4 0 0 1-2.1-3.5V15.2a4 4 0 0 1 2.1-3.5z";
  const relevo = (cor, dy, op) =>
    `<g transform="translate(12 ${12 + dy})" stroke="${cor}" stroke-opacity="${op}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${traco}</g>`;
  return svg(
    defs(id, TONS.selo) +
      `<path d="${hexagono}" fill="url(#${id}c)"/>` +
      `<path d="M24 8l12.8 6.8v18.4L24 40 11.2 33.2V14.8z" fill="url(#${id}f)" fill-opacity=".55" stroke="#fff" stroke-opacity=".28"/>` +
      relevo("#24104F", 1, 0.6) +
      relevo("#fff", 0, 1) +
      `<path d="M10 14l13.5-7.3" stroke="#fff" stroke-opacity=".8" stroke-width="1.8" stroke-linecap="round"/>`,
    "i3d"
  );
}

// Contorno ondulado do Selo de Verificado: 12 gomos arredondados em volta do círculo.
const ONDAS = (() => {
  const GOMOS = 12;
  const ponto = (i) => {
    const a = ((i - 0.5) / GOMOS) * 2 * Math.PI - Math.PI / 2;
    return `${(24 + 19.6 * Math.cos(a)).toFixed(2)} ${(24 + 19.6 * Math.sin(a)).toFixed(2)}`;
  };
  return `M${ponto(0)}${Array.from({ length: GOMOS }, (_, i) => `A5.6 5.6 0 0 1 ${ponto(i + 1)}`).join("")}z`;
})();

/** Selo de Verificado: safira-ciano com brilho no topo e check branco. O tamanho vem do CSS (.selo-v). */
export function seloVerificado() {
  const id = `i3d${++n}`;
  return svg(
    `<defs><radialGradient id="${id}g" cx=".36" cy=".24" r=".86"><stop offset="0" stop-color="#7DD3FC"/><stop offset=".3" stop-color="#38BDF8"/><stop offset="1" stop-color="#2563EB"/></radialGradient>` +
      `<linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".62"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>` +
      `<path d="${ONDAS}" fill="url(#${id}g)"/>` +
      `<ellipse cx="22" cy="11.5" rx="12" ry="5.6" fill="url(#${id}b)"/>` +
      `<path d="M15 24.8l6.4 6.3L33.4 18" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
    "selo-v"
  );
}
