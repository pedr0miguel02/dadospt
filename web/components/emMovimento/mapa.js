// O mapa de fundo: mosaicos do próprio site, letras do próprio site e um estilo neutro, claro ou escuro.
import { BASE } from "./ligacao.js";
import { LETRA } from "./dom.js";
const Z2 = 2;
/* ---------- mosaicos: em blocos de vizinhos, cada um comprimido (web/scripts/mapa-base.mjs) ---------- */
let indice = null;
const BLOCOS = new Map(),
  ABERTOS = 24;
async function descarrega(nome) {
  const r = await fetch(`${BASE}gerado/${indice.mosaicos}/${nome}.bin`);
  if (!r.ok) throw new Error(`bloco ${nome}: ${r.status}`);
  const b = await r.arrayBuffer(),
    n = new DataView(b).getUint32(0, true),
    onde = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  return new Map(Object.entries(onde).map(([chave, [inicio, tamanho]]) => [chave, new Uint8Array(b, 4 + n + inicio, tamanho)]));
}
/** Um bloco serve vários mosaicos: só se pede uma vez e ficam à mão os últimos usados. Se falhar, tenta-se mais uma vez. */
function bloco(nome) {
  const p = BLOCOS.get(nome) ?? descarrega(nome).catch(() => new Promise((k) => setTimeout(k, 1500)).then(() => descarrega(nome)));
  BLOCOS.delete(nome);
  BLOCOS.set(nome, p);
  p.catch(() => BLOCOS.delete(nome));
  if (BLOCOS.size > ABERTOS) BLOCOS.delete(BLOCOS.keys().next().value);
  return p;
}
async function mosaico({ url }) {
  const chave = url.slice("mosaico://".length),
    nome = indice.blocos.get(chave);
  if (!nome) return { data: new Uint8Array(0) };
  const dados = (await bloco(nome)).get(chave);
  return { data: new Uint8Array(await new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()) };
}
/* ---------- letras: cada bloco de 256 letras é desenhado aqui, com a letra do site ---------- */
const vi = (o, n) => {
    while (n > 127) {
      o.push((n & 127) | 128);
      n >>>= 7;
    }
    o.push(n);
  },
  campo = (o, n, b) => {
    vi(o, (n << 3) | 2);
    vi(o, b.length);
    for (const x of b) o.push(x);
  },
  num = (o, n, v) => {
    vi(o, n << 3);
    vi(o, v);
  },
  zz = (n) => (n << 1) ^ (n >> 31);
function edt(g, w, h) {
  const INF = 1e20,
    n = Math.max(w, h),
    f = new Float64Array(n),
    v = new Uint16Array(n),
    z = new Float64Array(n + 1);
  const um = (o, p, c) => {
    for (let q = 0; q < c; q++) f[q] = g[o + q * p];
    v[0] = 0;
    z[0] = -INF;
    z[1] = INF;
    for (let q = 1, k = 0; q < c; q++) {
      let s;
      do {
        const r = v[k];
        s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2;
      } while (s <= z[k] && --k > -1);
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = INF;
    }
    for (let q = 0, k = 0; q < c; q++) {
      while (z[k + 1] < q) k++;
      const r = v[k];
      g[o + q * p] = f[r] + (q - r) ** 2;
    }
  };
  for (let x = 0; x < w; x++) um(x, w, h);
  for (let y = 0; y < h; y++) um(y * w, 1, w);
}
async function letras({ url }) {
  const [, pilha, a, b] = url.match(/^letras:\/\/([^/]+)\/(\d+)-(\d+)$/),
    peso = decodeURIComponent(pilha).includes("Forte") ? 640 : 520;
  await document.fonts.load(`${peso} 24px ${LETRA}`, a === "0" ? "aã,." : String.fromCodePoint(+a + 1, +a + 25, +a + 97));
  const T = 48,
    M = 3,
    c = document.createElement("canvas");
  c.width = c.height = T * 2;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.font = `${peso} ${24}px ${LETRA}, sans-serif`;
  x.textBaseline = "alphabetic";
  x.fillStyle = "#000";
  const st = [];
  campo(st, 1, new TextEncoder().encode(decodeURIComponent(pilha)));
  campo(st, 2, new TextEncoder().encode(`${a}-${b}`));
  for (let i = +a; i <= +b; i++) {
    const s = String.fromCodePoint(i);
    if (i < 32 || (i > 126 && i < 160)) continue;
    const m = x.measureText(s),
      g = [];
    num(g, 1, i);
    const w = Math.ceil(m.actualBoundingBoxRight + Math.max(0, m.actualBoundingBoxLeft)),
      h = Math.ceil(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
    if (w > 0 && h > 0) {
      const es = Math.ceil(Math.max(0, m.actualBoundingBoxLeft)),
        tp = Math.ceil(m.actualBoundingBoxAscent),
        W = w + 2 * M,
        H = h + 2 * M;
      x.clearRect(0, 0, T * 2, T * 2);
      x.fillText(s, M + es, M + tp);
      const im = x.getImageData(0, 0, W, H).data,
        f = new Float64Array(W * H).fill(1e20),
        d = new Float64Array(W * H);
      for (let k = 0; k < W * H; k++) {
        const al = im[k * 4 + 3] / 255;
        if (al === 0) continue;
        if (al === 1) {
          f[k] = 0;
          d[k] = 1e20;
        } else {
          const e = 0.5 - al;
          f[k] = e > 0 ? e * e : 0;
          d[k] = e < 0 ? e * e : 0;
        }
      }
      edt(f, W, H);
      edt(d, W, H);
      const bm = new Uint8Array(W * H);
      for (let k = 0; k < W * H; k++) bm[k] = Math.max(0, Math.min(255, Math.round(255 - 255 * ((Math.sqrt(f[k]) - Math.sqrt(d[k])) / 8 + 0.25))));
      campo(g, 2, bm);
      num(g, 3, w);
      num(g, 4, h);
      num(g, 5, zz(-es));
      num(g, 6, zz(tp - 26 + 8));
    } else {
      num(g, 3, 0);
      num(g, 4, 0);
      num(g, 5, 0);
      num(g, 6, 0);
    }
    num(g, 7, Math.round(m.width));
    campo(st, 3, g);
  }
  const o = [];
  campo(o, 1, st);
  return { data: new Uint8Array(o).buffer };
}
export function protocolos(ml, i) {
  indice = i;
  ml.addProtocol("mosaico", mosaico);
  ml.addProtocol("letras", letras);
}

/* ---------- cores ---------- */
export const TONS = {
  dia: {
    terra: "#eff2f6",
    agua: "#c9dcef",
    verde: "#e2ecdf",
    mata: "#d7e5d5",
    rua: "#ffffff",
    ruaB: "#dde3eb",
    via: "#ffffff",
    viaB: "#cfd7e2",
    ferro: "#aeb9c7",
    predio: "#e9edf2",
    predio2: "#f1f4f7",
    texto: "#33445a",
    texto2: "#6b7a8f",
    halo: "#f7f9fb",
    nomeagua: "#6d90b4",
    fronteira: "#a9b5c5",
    caso: "#ffffff",
    estF: "#ffffff",
    estB: "#0a1626",
  },
  noite: {
    terra: "#0f1826",
    agua: "#0a2440",
    verde: "#132620",
    mata: "#12241f",
    rua: "#223046",
    ruaB: "#0d1522",
    via: "#2f405b",
    viaB: "#0d1522",
    ferro: "#465771",
    predio: "#1c2a3f",
    predio2: "#26364f",
    texto: "#d6dfec",
    texto2: "#8c9bb2",
    halo: "#0b1320",
    nomeagua: "#5f86b0",
    fronteira: "#41526b",
    caso: "#0d1522",
    estF: "#0d1522",
    estB: "#f1f5fa",
  },
};
export const metros = (m, minimo = 0) => {
  const k = 78271.517 * Math.cos((39.9 * Math.PI) / 180),
    r = ["interpolate", ["exponential", Z2], ["zoom"]];
  for (const z of [10, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21]) r.push(z, Math.max(minimo, m / (k / 2 ** z)));
  return r;
};
const PT = [-9.9, 36.8, -6.1, 42.2];
const caixa = (b) => ({
  type: "Feature",
  properties: {},
  geometry: {
    type: "Polygon",
    coordinates: [
      [
        [b[0], b[1]],
        [b[2], b[1]],
        [b[2], b[3]],
        [b[0], b[3]],
        [b[0], b[1]],
      ],
    ],
  },
});
const alinha = (b, z) => {
  const n = 2 ** z,
    x = (l) => ((l + 180) / 360) * n,
    y = (l) => ((1 - Math.asinh(Math.tan((l * Math.PI) / 180)) / Math.PI) / 2) * n,
    lo = (q) => (q / n) * 360 - 180,
    la = (q) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * q) / n))) * 180) / Math.PI;
  return [lo(Math.floor(x(b[0]))), la(Math.floor(y(b[1])) + 1), lo(Math.floor(x(b[2])) + 1), la(Math.floor(y(b[3])))];
};
const MA = [-17.35, 32.6, -16.65, 32.9],
  AML = [-9.55, 38.4, -8.6, 39.08],
  AMP = [-8.88, 40.93, -8.28, 41.46],
  LX = [-9.295, 38.642, -9.025, 38.818],
  PO = [-8.715, 41.085, -8.535, 41.238],
  FU = [-16.975, 32.628, -16.85, 32.69],
  CH = [-7.512, 41.708, -7.43, 41.775],
  AT = [-7.95, 41.27, -7.2, 41.86];
/** Onde há mapa com pormenor de rua. */
export const DETALHE = [alinha(LX, 13), alinha(PO, 13), alinha(FU, 13), alinha(CH, 13)];
export const TRES_D = { nasce: 14.35, cheio: 15.7 };

/** Camadas cujo nome começa por um destes. */
export const quais = (map, ...n) =>
  map
    .getStyle()
    .layers.map((l) => l.id)
    .filter((id) => n.some((p) => id.startsWith(p)));
export function estilo(tom, redes) {
  const c = TONS[tom],
    camadas = [{ id: "terra", type: "background", paint: { "background-color": c.terra } }];
  const zr = (a) => ["interpolate", ["linear"], ["zoom"], ...a],
    larg = (a) => ["interpolate", ["exponential", 1.5], ["zoom"], ...a],
    cl = (...v) => ["in", ["get", "c"], ["literal", v]];
  const fundo = (f, min, max, id) => {
    const B = { source: f, minzoom: min, ...(max ? { maxzoom: max } : {}) },
      L = (n, x) => camadas.push({ id: `${id}-${n}`, ...B, ...x }),
      red = { "line-cap": "round", "line-join": "round" };
    if (id !== "p")
      L("verde", { type: "fill", "source-layer": "verde", paint: { "fill-color": ["match", ["get", "k"], 0, c.mata, c.verde], "fill-antialias": false } });
    L("agua", { type: "fill", "source-layer": "agua", paint: { "fill-color": c.agua } });
    if (id === "p") {
      L("fronteira", { type: "line", "source-layer": "fronteira", paint: { "line-color": c.fronteira, "line-width": 1.1, "line-dasharray": [3, 2] } });
      L("via0", {
        type: "line",
        "source-layer": "via",
        filter: cl(0),
        minzoom: 6.4,
        layout: red,
        paint: { "line-color": tom === "dia" ? "#e3e8ef" : "#1b293d", "line-width": zr([6, 0.5, 9, 1.4, 12, 3]) },
      });
      return;
    }
    if (id === "c") {
      L("caminho", {
        type: "line",
        "source-layer": "via",
        filter: cl(6),
        minzoom: 15.2,
        paint: { "line-color": tom === "dia" ? "#d3dae4" : "#26344a", "line-width": zr([15, 0.8, 18, 2.4]), "line-dasharray": [2.2, 1.4] },
      });
      L("menorB", {
        type: "line",
        "source-layer": "via",
        filter: cl(4, 5),
        minzoom: 14,
        layout: red,
        paint: { "line-color": c.ruaB, "line-width": larg([13, 1.2, 15, 5, 17, 13, 19, 38]), "line-opacity": zr([14, 0, 14.6, 1]) },
      });
    }
    const W = {
      3: [9, 0.3, 12, 1.2, 14, 3.6, 16, 10, 18, 30],
      2: [9, 0.5, 12, 1.8, 14, 4.6, 16, 12, 18, 36],
      1: [9, 0.8, 12, 2.4, 14, 5.6, 16, 14, 18, 42],
      0: [9, 1.2, 12, 3.2, 14, 6.6, 16, 16, 18, 46],
    };
    for (const k of [3, 2, 1, 0])
      L(`b${k}`, {
        type: "line",
        "source-layer": "via",
        filter: ["all", cl(k), ["!", ["has", "t"]]],
        minzoom: Math.max(min, k === 3 ? 12 : 10),
        layout: red,
        paint: { "line-color": k < 2 ? c.viaB : c.ruaB, "line-width": larg(W[k].map((v, i) => (i % 2 ? v * 1.12 + 1.3 : v))) },
      });
    if (id === "c")
      L("menor", {
        type: "line",
        "source-layer": "via",
        filter: cl(4, 5),
        layout: red,
        paint: { "line-color": c.rua, "line-width": larg([13, 0.7, 15, 3.6, 17, 11, 19, 34]) },
      });
    for (const k of [3, 2, 1, 0])
      L(`f${k}`, {
        type: "line",
        "source-layer": "via",
        filter: ["all", cl(k), ["!", ["has", "t"]]],
        layout: red,
        paint: { "line-color": k < 2 ? c.via : c.rua, "line-width": larg(W[k]) },
      });
    if (id === "c") carril("elet", f, { "source-layer": "via", filter: cl(8), minzoom: 15 }, 1);
    else
      L("ferro", { type: "line", "source-layer": "via", filter: cl(7), minzoom: 11, paint: { "line-color": c.ferro, "line-width": zr([10, 0.6, 13, 1.4]) } });
    if (id === "c") {
      L("ferro", {
        type: "line",
        "source-layer": "via",
        filter: cl(7),
        paint: {
          "line-color": c.ferro,
          "line-width": ["interpolate", ["exponential", 2], ["zoom"], 13, 1.4, 15.5, 2, 16, 2.4, 20, 40],
          "line-opacity": zr([15.4, 1, 16.2, 0.35]),
        },
      });
      carril("comb", f, { "source-layer": "via", filter: cl(7), minzoom: 15.4 }, 0);
    }
  };
  /** Travessas e dois carris, à medida verdadeira. */
  const carril = (id, source, extra, embutido, centros = [0], opac = 1) => {
    const op = ["interpolate", ["linear"], ["zoom"], extra.minzoom ?? 15.4, 0, (extra.minzoom ?? 15.4) + 0.7, opac];
    for (const [q, s] of centros.entries()) {
      if (!embutido)
        camadas.push({
          id: `${id}-trav${q}`,
          type: "line",
          source,
          ...extra,
          paint: {
            "line-color": tom === "dia" ? "#8d97a6" : "#54657f",
            "line-width": metros(2.5),
            "line-offset": metros0(s),
            "line-dasharray": [0.1, 0.16],
            "line-opacity": op,
          },
        });
      for (const l of [-1, 1])
        camadas.push({
          id: `${id}-carril${q}${l}`,
          type: "line",
          source,
          ...extra,
          paint: {
            "line-color": tom === "dia" ? (embutido ? "#8995a6" : "#5d6979") : "#a9b7cb",
            "line-width": metros(0.17, 0.55),
            "line-offset": metros0(s + l * 0.72),
            "line-opacity": op,
          },
        });
    }
  };
  const metros0 = (m) => {
    const r = metros(Math.abs(m));
    return m < 0 ? r.map((v, i) => (i > 2 && i % 2 === 0 ? -v : v)) : r;
  };
  camadas.push({ id: "mar", type: "fill", source: "mar", paint: { "fill-color": c.agua, "fill-antialias": false } });
  fundo("pais", 0, 0, "p");
  camadas.push({
    id: "tapa-r",
    type: "fill",
    source: "tapa",
    minzoom: 9,
    filter: ["==", ["get", "k"], "r"],
    paint: { "fill-color": c.terra, "fill-antialias": false },
  });
  fundo("reg", 9, 0, "r");
  camadas.push({
    id: "tapa-c",
    type: "fill",
    source: "tapa",
    minzoom: 13,
    filter: ["==", ["get", "k"], "c"],
    paint: { "fill-color": c.terra, "fill-antialias": false },
  });
  fundo("cid", 13, 0, "c");
  // prédios planos ao longe, por baixo das linhas
  camadas.push({
    id: "predio-plano",
    type: "fill",
    source: "cid",
    "source-layer": "predio",
    minzoom: 13.2,
    maxzoom: 15,
    paint: { "fill-color": c.predio, "fill-opacity": zr([13.2, 0, 13.9, 0.85, 14.5, 0.85, 14.95, 0]) },
  });
  // rede ferroviária do país
  camadas.push({
    id: "cp",
    type: "line",
    source: "cp",
    maxzoom: 15.6,
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": tom === "dia" ? "#7fa594" : "#3f7460",
      "line-width": zr([5, 0.9, 9, 1.7, 12, 2.3, 14, 2.8]),
      "line-opacity": zr([14.4, 0.9, 15.5, 0]),
    },
  });
  // percurso da linha escolhida
  camadas.push(
    {
      id: "perc-b",
      type: "line",
      source: "perc",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": c.caso, "line-width": zr([9, 4, 13, 7, 16, 12]), "line-opacity": 0.9 },
    },
    {
      id: "perc",
      type: "line",
      source: "perc",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": ["get", "cor"], "line-width": zr([9, 2.4, 13, 4.4, 16, 8]) },
    },
  );
  // metros: fita com as cores das linhas; de perto, à medida verdadeira e com carris
  const banda = ["interpolate", ["exponential", 2], ["zoom"], 9, 2.1, 12, 3.6, 14, 5, 15, 6.2, 16, 11, 17, 21, 18, 42, 19, 84, 20, 168],
    div = (e, f) => e.map((v, i) => (i > 2 && i % 2 === 0 ? f(v) : v)),
    porN = (f) => {
      const r = ["interpolate", ["exponential", 2], ["zoom"]];
      for (let i = 3; i < banda.length; i += 2) {
        const z = banda[i],
          v = banda[i + 1];
        r.push(z, f(v));
      }
      return r;
    };
  // uma camada por posição na fita: a largura tem de ser a mesma em todos os mosaicos
  const pos = [...new Map(redes.metro.features.map(({ properties: { n, o } }) => [`${n}_${o}`, [n, o]])).values()],
    esp = (n, v) => (n === 1 ? v : n === 2 ? v * 0.62 : Math.max(v > 3 ? 1.75 : 1.2, (v * 1.5) / n)),
    so = (n, o) => (o === undefined ? ["==", ["get", "n"], n] : ["all", ["==", ["get", "n"], n], ["==", ["get", "o"], o]]);
  const fita = (id, cap, extra, paint) => {
    for (const [n, o] of pos)
      camadas.push({
        id: `${id}-${n}_${o}`,
        type: "line",
        source: "metro",
        ...extra,
        filter: so(n, o),
        layout: { "line-cap": cap, "line-join": "round" },
        paint: { "line-color": ["get", "cor"], "line-width": porN((v) => esp(n, v) + 0.4), "line-offset": porN((v) => o * esp(n, v)), ...paint },
      });
  };
  for (const n of new Set(pos.map((p) => p[0])))
    camadas.push({
      id: `metrob-${n}`,
      type: "line",
      source: "metro",
      filter: so(n),
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": c.caso, "line-width": porN((v) => n * esp(n, v) + Math.min(4, 1.6 + v * 0.06)) },
    });
  fita("metrof", "round", {}, {});
  for (const s of [-1.95, 1.95])
    camadas.push({
      id: `metro-cama${s}`,
      type: "line",
      source: "metro1",
      minzoom: 15.6,
      paint: {
        "line-color": tom === "dia" ? "#1c2838" : "#070c14",
        "line-opacity": ["interpolate", ["linear"], ["zoom"], 15.6, 0, 16.4, 0.34],
        "line-width": metros(2.9),
        "line-offset": metros0(s),
      },
    });
  carril("metro", "metro1", { minzoom: 15.7 }, 0, [-1.95, 1.95], 0.95);
  camadas.push({ id: "sombra-veiculos", type: "background", layout: { visibility: "none" } });
  // prédios: planos ao longe, crescem à medida que o mapa se aproxima
  const { nasce, cheio } = TRES_D;
  camadas.push({
    id: "predio",
    type: "fill-extrusion",
    source: "cid",
    "source-layer": "predio",
    minzoom: nasce,
    paint: {
      "fill-extrusion-color": ["interpolate", ["linear"], ["get", "h"], 0, c.predio2, 40, c.predio, 90, c.predio],
      "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"], nasce, 0, cheio, ["get", "h"]],
      "fill-extrusion-base": 0,
      "fill-extrusion-opacity": zr([nasce, 0, nasce + 0.5, 0.9, 17, 0.88]),
      "fill-extrusion-vertical-gradient": true,
    },
  });
  // a linha do metro volta a ver-se, ao de leve, por cima dos prédios
  fita("metroc", "butt", { minzoom: nasce }, { "line-opacity": zr([nasce, 0, cheio, 0.42]) });
  // nomes
  const nome = (id, source, min, max, filtro, tam, extra = {}, pinta = {}) =>
    camadas.push({
      id,
      type: "symbol",
      source,
      "source-layer": "lugar",
      minzoom: min,
      ...(max ? { maxzoom: max } : {}),
      filter: ["all", filtro, ["!", ["in", "União das Freguesias", ["get", "n"]]]],
      layout: {
        "text-field": ["case", ["==", ["slice", ["get", "n"], 0, 11], "Freguesia d"], ["slice", ["get", "n"], 13], ["get", "n"]],
        "text-font": ["Normal"],
        "text-size": tam,
        "text-max-width": 7,
        "text-padding": 6,
        ...extra,
      },
      paint: { "text-color": c.texto2, "text-halo-color": c.halo, "text-halo-width": 1.6, ...pinta },
    });
  const k = (...v) => ["in", ["get", "k"], ["literal", v]];
  camadas.push({
    id: "n-agua",
    type: "symbol",
    source: "reg",
    "source-layer": "nomeagua",
    minzoom: 9.5,
    layout: { "text-field": ["get", "n"], "text-font": ["Normal"], "text-size": 13, "text-letter-spacing": 0.06, "symbol-placement": "point" },
    paint: { "text-color": c.nomeagua, "text-halo-color": c.agua, "text-halo-width": 1 },
  });
  camadas.push({
    id: "n-via",
    type: "symbol",
    source: "cid",
    "source-layer": "nomevia",
    minzoom: 14.9,
    layout: {
      "text-field": ["get", "n"],
      "text-font": ["Normal"],
      "text-size": zr([15, 10.5, 18, 14]),
      "symbol-placement": "line",
      "symbol-spacing": 420,
      "text-padding": 10,
    },
    paint: { "text-color": c.texto2, "text-halo-color": c.halo, "text-halo-width": 1.8 },
  });
  nome("n-bairro", "cid", 13.4, 16.6, k(3, 4, 5), zr([13, 11.5, 16, 14]), { "text-letter-spacing": 0.02 });
  nome("n-reg", "reg", 9, 13.4, ["all", k(1, 2, 3), ["<=", ["get", "r"], ["step", ["zoom"], 11, 10.5, 13, 11.6, 16]]], zr([9, 11.5, 13, 14]));
  nome("n-cid-r", "reg", 9, 13.2, k(0), zr([9, 17, 12, 21]), { "text-font": ["Forte"], "symbol-sort-key": 0 }, { "text-color": c.texto });
  nome(
    "n-pais",
    "pais",
    5,
    9,
    ["all", k(0, 1), ["<=", ["get", "r"], ["step", ["zoom"], 7, 6.4, 9, 7.6, 11]]],
    zr([5, 11.5, 9, 15]),
    { "text-font": ["match", ["get", "k"], 0, ["literal", ["Forte"]], ["literal", ["Normal"]]], "symbol-sort-key": ["get", "r"] },
    { "text-color": c.texto },
  );
  // estações
  camadas.push({
    id: "est-cp",
    type: "circle",
    source: "est",
    minzoom: 10.6,
    filter: ["==", ["get", "t"], "cp"],
    paint: {
      "circle-radius": zr([10, 1.8, 13, 3.4, 16, 5.5]),
      "circle-color": c.estF,
      "circle-stroke-color": tom === "dia" ? "#00794a" : "#39b27f",
      "circle-stroke-width": zr([10, 1, 14, 2.2]),
      "circle-pitch-alignment": "map",
    },
  });
  camadas.push({
    id: "est-m",
    type: "circle",
    source: "est",
    minzoom: 10.8,
    filter: ["==", ["get", "t"], "m"],
    paint: {
      "circle-radius": zr([10.8, 1.6, 12.5, 3, 14, 4.6, 16, 7.5, 18, 13]),
      "circle-color": c.estF,
      "circle-stroke-color": c.estB,
      "circle-stroke-width": zr([11, 0.9, 13, 1.7, 16, 2.8]),
      "circle-pitch-alignment": "map",
    },
  });
  const est = (id, t, min, tam, cor) =>
    camadas.push({
      id,
      type: "symbol",
      source: "est",
      minzoom: min,
      filter: ["==", ["get", "t"], t],
      layout: {
        "text-field": ["get", "n"],
        "text-font": ["Forte"],
        "text-size": tam,
        "text-variable-anchor": ["left", "right", "top", "bottom"],
        "text-radial-offset": zr([12, 0.55, 16, 0.95]),
        "text-justify": "auto",
        "text-max-width": 9,
        "text-padding": 3,
        "symbol-sort-key": ["-", 0, ["get", "p"]],
      },
      paint: { "text-color": cor, "text-halo-color": c.halo, "text-halo-width": 2 },
    });
  est("n-est-cp", "cp", 12.2, zr([12, 11.5, 16, 14]), tom === "dia" ? "#0b5c3b" : "#7fd6ae");
  est("n-est-m", "m", 12.1, zr([12, 12, 14, 13.5, 17, 17]), c.texto);
  const ext = { type: "vector", attribution: "" };
  return {
    version: 8,
    glyphs: "letras://{fontstack}/{range}",
    light: { anchor: "map", position: [1.3, 215, 38], color: "#ffffff", intensity: tom === "dia" ? 0.17 : 0.2 },
    sky: {
      "sky-color": tom === "dia" ? "#cfe0f1" : "#0a1220",
      "horizon-color": tom === "dia" ? "#eef3f8" : "#152238",
      "fog-color": tom === "dia" ? "#eef2f7" : "#111c2d",
      "fog-ground-blend": 0.72,
      "horizon-fog-blend": 0.7,
      "sky-horizon-blend": 0.8,
      "atmosphere-blend": 0,
    },
    sources: {
      pais: { ...ext, tiles: ["mosaico://pais/{z}/{x}/{y}"], minzoom: 4, maxzoom: 8 },
      reg: { ...ext, tiles: ["mosaico://reg/{z}/{x}/{y}"], minzoom: 9, maxzoom: 12, bounds: [-17.6, 32.3, -7.0, 42.0] },
      cid: { ...ext, tiles: ["mosaico://cid/{z}/{x}/{y}"], minzoom: 13, maxzoom: 14, bounds: [-17.0, 32.6, -7.4, 41.8] },
      mar: {
        type: "geojson",
        data: {
          type: "Feature",
          properties: {},
          geometry: {
            type: "Polygon",
            coordinates: [
              [
                [-34, 25],
                [-5.4, 25],
                [-5.4, 36.6],
                [-9.9, 36.6],
                [-9.9, 47],
                [-34, 47],
                [-34, 25],
              ],
              ...[alinha(PT, 8), alinha(MA, 8)].map((b) => [
                [b[0], b[1]],
                [b[0], b[3]],
                [Math.min(b[2], b[0] < -12 ? b[2] : -9.9), b[3]],
                [Math.min(b[2], b[0] < -12 ? b[2] : -9.9), b[1]],
                [b[0], b[1]],
              ]),
            ],
          },
        },
      },
      tapa: {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: [
            ...[AML, AMP, MA, AT].map((b) => ({ ...caixa(alinha(b, 9)), properties: { k: "r" } })),
            ...DETALHE.map((b) => ({ ...caixa(b), properties: { k: "c" } })),
          ],
        },
      },
      cp: { type: "geojson", data: redes.cp },
      metro: { type: "geojson", data: redes.metro },
      metro1: { type: "geojson", data: redes.metro1 },
      est: { type: "geojson", data: redes.est },
      perc: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
    },
    layers: camadas,
  };
}
