// Modelos dos veículos, desenhados por secções. Tipos de superfície: 0 pintura, 1 vidro lateral, 2 farol, 3 farolim, 4 cor da linha ou da empresa, 5 preto, 6 vidro da frente, 7 indicador.
import * as T from "three";
const COR = {
  branco: [0.93, 0.935, 0.94],
  prata: [0.79, 0.81, 0.835],
  preto: [0.1, 0.11, 0.125],
  cinza: [0.36, 0.38, 0.41],
  creme: [0.955, 0.925, 0.85],
  vidro: [0.12, 0.15, 0.19],
};
/** Corpo feito de secções ao longo do comprimento. est: [x, meia largura, topo, inclina] ; perfil: níveis de z com a largura relativa. */
function corpo(est, perfil, pinta) {
  const P = [],
    C = [],
    S = [],
    I = [],
    anel = est.map((e) => {
      const r = [];
      for (const [f, w] of perfil) r.push([e[0] + (e[3] || 0) * f, -e[1] * w, e[2] * f + (1 - f) * 0.28]);
      for (let i = perfil.length - 1; i >= 0; i--) {
        const [f, w] = perfil[i];
        r.push([e[0] + (e[3] || 0) * f, e[1] * w, e[2] * f + (1 - f) * 0.28]);
      }
      return r;
    });
  const q = (a, b, c, d, [cor, tipo]) => {
    const o = P.length / 3;
    for (const v of [a, b, c, d]) {
      P.push(...v);
      C.push(...cor);
      S.push(tipo);
    }
    I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  const n = anel[0].length,
    m = perfil.length;
  for (let i = 1; i < est.length; i++)
    for (let k = 0; k < n; k++) {
      const l = (k + 1) % n,
        faixa = k < m - 1 ? k : k === m - 1 ? "t" : k < n - 1 ? n - 2 - k : "b";
      q(anel[i - 1][k], anel[i][k], anel[i][l], anel[i - 1][l], pinta(i - 1, faixa, k < m ? -1 : 1));
    }
  for (const [s, i] of [
    [-1, 0],
    [1, est.length - 1],
  ]) {
    const a = anel[i];
    for (let k = 0; k < m - 1; k++) q(a[k], a[n - 1 - k], a[n - 2 - k], a[k + 1], pinta(s < 0 ? "tras" : "frente", k, 0));
  }
  return { P, C, S, I };
}
const caixa = (x0, x1, y, z0, z1, cor, tipo = 0) => {
  const P = [],
    C = [],
    S = [],
    I = [],
    f = (a, b, c, d) => {
      const o = P.length / 3;
      for (const v of [a, b, c, d]) {
        P.push(...v);
        C.push(...cor);
        S.push(tipo);
      }
      I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
  const [a, b] = Array.isArray(y) ? y : [-y, y];
  f([x0, a, z1], [x1, a, z1], [x1, b, z1], [x0, b, z1]);
  f([x0, a, z0], [x1, a, z0], [x1, a, z1], [x0, a, z1]);
  f([x0, b, z0], [x1, b, z0], [x1, b, z1], [x0, b, z1]);
  f([x0, a, z0], [x0, b, z0], [x0, b, z1], [x0, a, z1]);
  f([x1, a, z0], [x1, b, z0], [x1, b, z1], [x1, a, z1]);
  return { P, C, S, I };
};
const roda = (x, r, y) => {
  const P = [],
    C = [],
    S = [],
    I = [];
  for (const s of [-1, 1]) {
    const o = P.length / 3;
    P.push(x, y * s, r);
    C.push(0.55, 0.56, 0.58);
    S.push(0);
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * 6.2832;
      P.push(x + Math.cos(a) * r, y * s, r + Math.sin(a) * r);
      C.push(0.07, 0.07, 0.08);
      S.push(5);
      if (i) I.push(o, o + i, o + i + 1);
    }
  }
  return { P, C, S, I };
};
function junta(ps) {
  const P = [],
    C = [],
    S = [],
    I = [];
  for (const p of ps) {
    const o = P.length / 3;
    P.push(...p.P);
    C.push(...p.C);
    S.push(...p.S);
    for (const i of p.I) I.push(i + o);
  }
  const g = new T.InstancedBufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(P, 3));
  g.setAttribute("cor", new T.Float32BufferAttribute(C, 3));
  g.setAttribute("tipo", new T.Float32BufferAttribute(S, 1));
  g.setIndex(I);
  return g;
}
const lugares = (x0, x1, n, g) => {
  const r = [],
    d = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    r.push([x0 + d * i + g / 2, 1], [x0 + d * (i + 1) - g / 2, 0]);
  }
  return r;
};

function carruagemMetro(cab) {
  // 16,2 m
  const L = 8.05,
    w = 1.4,
    h = 3.55,
    xs = [[-L, 0], [-L + 0.5, 0], ...lugares(-L + 0.55, L - (cab ? 1.9 : 0.55), 8, 0.32)],
    est = xs.map(([x]) => [x, w, h, 0]),
    jan = xs.map(([, j]) => j);
  if (cab) {
    est.push([L - 1.75, w, h, 0], [L - 1.6, w, h, 0], [L - 0.75, w * 0.97, h * 0.985, -0.15], [L - 0.1, w * 0.9, h * 0.93, -0.75]);
    jan.push(0, 0, 0, 0);
  } else {
    est.push([L - 0.5, w, h, 0], [L, w, h, 0]);
    jan.push(0, 0);
  }
  const perfil = [
    [0, 0.93],
    [0.1, 1],
    [0.34, 1],
    [0.4, 1],
    [0.75, 1],
    [0.86, 0.975],
    [0.96, 0.8],
    [1, 0.52],
  ];
  const porta = (i) => {
    const x = (est[i][0] + est[i + 1][0]) / 2;
    return jan[i] && [1, 3, 5, 7].includes(Math.round((x + L) / 2.02));
  };
  const ps = [
    corpo(est, perfil, (i, k) => {
      if (i === "frente" && cab)
        return k === 0 ? [COR.preto, 5] : k <= 1 ? [COR.branco, 0] : k === 2 ? [COR.branco, 4] : k === 3 || k === 4 ? [COR.vidro, 6] : [COR.preto, 5];
      if (typeof i === "string") return [COR.cinza, 5];
      if (k === "b") return [COR.preto, 5];
      if (k === "t" || k === 6) return [COR.branco, 0];
      if (k === 5 || k === 4) return [COR.branco, 4];
      if (k === 0) return [COR.cinza, 0];
      if (cab && i >= est.length - 3) return k === 3 ? [COR.vidro, 6] : k === 2 ? [COR.branco, 4] : [COR.branco, 0];
      if (k === 3) return jan[i] ? [COR.vidro, 1] : [COR.branco, 0];
      if (k === 2) return [COR.branco, 4];
      if (k === 1) return porta(i) ? [COR.prata, 0] : [COR.branco, 0];
      if (k === 4) return [COR.branco, 0];
      return [COR.branco, 0];
    }),
  ];
  ps.push(
    caixa(-5.6, -3.4, 1.12, 0.12, 0.55, COR.preto, 5),
    caixa(3.4, 5.6, 1.12, 0.12, 0.55, COR.preto, 5),
    caixa(-3, -0.6, 0.75, h - 0.02, h + 0.16, COR.prata),
    caixa(1.2, 3.6, 0.75, h - 0.02, h + 0.16, COR.prata),
  );
  if (cab) for (const s of [-1, 1]) ps.push(caixa(L - 0.12, L + 0.04, s > 0 ? [0.62, 1.02] : [-1.02, -0.62], 0.92, 1.18, [1, 1, 0.95], 2));
  else ps.push(caixa(L - 0.02, L + 0.42, 1.0, 0.5, 3.0, COR.preto, 5));
  return junta(ps);
}
function moduloLigeiro(cab) {
  // 8,7 m, piso baixo, janelas grandes
  const L = 4.25,
    w = 1.325,
    h = 3.45,
    est = [],
    jan = [];
  for (const [x, j] of [[-L, 0], [-L + 0.3, 0], ...lugares(-L + 0.35, L - (cab ? 2.0 : 0.35), cab ? 3 : 4, 0.2)]) {
    est.push([x, w, h, 0]);
    jan.push(j);
  }
  if (cab) {
    est.push([L - 1.9, w, h, 0], [L - 1.0, w * 0.985, h * 0.985, -0.2], [L - 0.3, w * 0.93, h * 0.95, -0.85], [L + 0.1, w * 0.84, h * 0.88, -1.25]);
    jan.push(0, 0, 0, 0);
  } else {
    est.push([L - 0.3, w, h, 0], [L, w, h, 0]);
    jan.push(0, 0);
  }
  const perfil = [
    [0, 0.95],
    [0.09, 1],
    [0.24, 1],
    [0.29, 1],
    [0.76, 1],
    [0.87, 0.97],
    [0.96, 0.78],
    [1, 0.5],
  ];
  const ps = [
    corpo(est, perfil, (i, k) => {
      if (i === "frente" && cab)
        return k === 0 ? [COR.preto, 5] : k === 1 ? [COR.branco, 4] : k === 2 ? [COR.branco, 0] : k <= 4 ? [COR.vidro, 6] : [COR.preto, 5];
      if (typeof i === "string") return [COR.preto, 5];
      if (k === "b") return [COR.preto, 5];
      if (k === "t" || k === 6) return [COR.branco, 0];
      if (k === 5) return [COR.branco, 4];
      if (k === 0) return [COR.cinza, 0];
      if (cab && i >= est.length - 4) return k === 3 ? [COR.vidro, 6] : k === 1 ? [COR.branco, 4] : [COR.branco, 0];
      if (k === 3) return jan[i] ? [COR.vidro, 1] : [COR.preto, 5];
      if (k === 1) return [COR.branco, 4];
      return [COR.branco, 0];
    }),
  ];
  ps.push(caixa(-2.6, -0.2, 0.85, h - 0.02, h + 0.2, COR.prata), caixa(0.7, 2.1, 0.7, h - 0.02, h + 0.14, COR.prata));
  if (cab) for (const s of [-1, 1]) ps.push(caixa(L + 0.02, L + 0.17, s > 0 ? [0.55, 0.95] : [-0.95, -0.55], 0.72, 0.92, [1, 1, 0.95], 2));
  else ps.push(caixa(L - 0.02, L + 0.36, 0.98, 0.45, 3.0, COR.preto, 5));
  return junta(ps);
}
function autocarro(estilo) {
  // 12 m
  const L = 6.0,
    w = 1.275,
    h = 3.05,
    est = [],
    jan = [],
    X = [[-L, 0], [-L + 0.22, 0], ...lugares(-L + 0.5, L - 1.7, 6, 0.16), [L - 1.6, 1], [L - 0.42, 0], [L - 0.16, 0], [L, 0]];
  X.forEach(([x, j], i) => {
    const f = i >= X.length - 2;
    est.push([x, w * (i === X.length - 1 ? 0.93 : i === 0 ? 0.96 : 1), h * (i === X.length - 1 ? 0.965 : 1), f ? -0.12 : 0]);
    jan.push(j);
  });
  const perfil = [
      [0, 0.97],
      [0.12, 1],
      [0.36, 1],
      [0.42, 1],
      [0.83, 1],
      [0.93, 0.985],
      [0.985, 0.9],
      [1, 0.72],
    ],
    cimaBranco = estilo !== "cm";
  const ps = [
    corpo(est, perfil, (i, k) => {
      if (i === "frente") return k <= 1 ? [COR.branco, 4] : k <= 3 ? [COR.vidro, 6] : k === 4 ? [COR.preto, 7] : [COR.branco, 4];
      if (i === "tras") return k === 3 ? [COR.vidro, 6] : k === 0 ? [COR.cinza, 0] : [COR.branco, 4];
      if (k === "b") return [COR.preto, 5];
      if (k === "t" || k === 6) return cimaBranco ? [COR.branco, 0] : [COR.branco, 4];
      if (k === 0) return estilo === "cm" ? [COR.preto, 5] : [COR.branco, 4];
      if (k === 3) return jan[i] ? [COR.vidro, 1] : [COR.preto, 5];
      if (estilo === "st" && k === 2) return [COR.branco, 0];
      if (estilo === "st" && k === 1) return [COR.branco, 4];
      if (k === 4 || k === 5) return estilo === "st" ? [COR.branco, 0] : [COR.branco, 4];
      return [COR.branco, 4];
    }),
  ];
  ps.push(
    roda(-3.1, 0.5, w + 0.06),
    roda(3.25, 0.5, w + 0.06),
    caixa(-3.9, -1.5, 0.85, h - 0.02, h + 0.26, cimaBranco ? COR.prata : COR.cinza),
    caixa(1.1, 2.9, 0.75, h - 0.02, h + 0.2, cimaBranco ? COR.prata : COR.cinza),
  );
  for (const s of [-1, 1]) {
    ps.push(
      caixa(L - 0.06, L + 0.03, s > 0 ? [0.7, 1.12] : [-1.12, -0.7], 0.62, 0.86, [1, 1, 0.95], 2),
      caixa(-L - 0.03, -L + 0.05, s > 0 ? [0.92, 1.14] : [-1.14, -0.92], 0.75, 1.35, [0.8, 0.06, 0.05], 3),
      caixa(L - 0.1, L + 0.28, s > 0 ? [1.27, 1.46] : [-1.46, -1.27], 1.9, 2.45, COR.preto, 5),
    );
  }
  return junta(ps);
}
function eletricoAntigo() {
  // 8,4 m, dos remodelados
  const L = 4.2,
    w = 1.19,
    h = 3.05,
    est = [],
    jan = [],
    X = [[-L, 0], [-L + 0.35, 1], [-L + 0.95, 0], ...lugares(-L + 1.1, L - 1.1, 6, 0.2), [L - 0.95, 1], [L - 0.35, 0], [L, 0]];
  X.forEach(([x, j], i) => {
    const e = i === 0 || i === X.length - 1;
    est.push([x, w * (e ? 0.7 : i === 1 || i === X.length - 2 ? 0.9 : 1), h, 0]);
    jan.push(j);
  });
  const perfil = [
    [0, 0.86],
    [0.14, 0.95],
    [0.36, 1],
    [0.42, 1],
    [0.8, 1],
    [0.9, 1],
    [0.955, 0.93],
    [1, 0.7],
  ];
  const ps = [
    corpo(est, perfil, (i, k) => {
      if (i === "frente" || i === "tras") return k === 3 ? [COR.vidro, 6] : k <= 1 ? [COR.branco, 4] : [COR.creme, 0];
      if (k === "b") return [COR.preto, 5];
      if (k === "t" || k === 6) return [[0.78, 0.79, 0.78], 0];
      if (k === 3) return jan[i] ? [COR.vidro, 1] : [COR.creme, 0];
      if (k === 0 || k === 1) return [COR.branco, 4];
      return [COR.creme, 0];
    }),
  ];
  ps.push(
    caixa(-3.1, 3.1, 0.62, h - 0.02, h + 0.24, [0.86, 0.86, 0.84]),
    caixa(-1.4, 1.4, 0.95, 0.05, 0.5, COR.preto, 5),
    caixa(L - 0.02, L + 0.09, 0.16, 1.0, 1.28, [1, 0.97, 0.85], 2),
    caixa(-L - 0.06, -L + 0.02, [-0.6, -0.45], 0.9, 1.05, [0.8, 0.05, 0.04], 3),
    caixa(-L - 0.28, L + 0.28, 0.5, 0.42, 0.52, [0.3, 0.2, 0.15], 5),
  );
  for (let i = 0; i < 7; i++) {
    const a = i / 7,
      b = (i + 1) / 7;
    ps.push(caixa(-0.4 - a * 2.6, -0.4 - b * 2.6, 0.035, h + 0.26 + a * 1.25, h + 0.33 + b * 1.25, COR.preto, 5));
  }
  return junta(ps);
}

function comboio(cab, alto) {
  // 24 m
  const L = 12,
    w = 1.46,
    h = alto ? 4.35 : 3.85,
    est = [],
    jan = [];
  for (const [x, j] of [[-L, 0], [-L + 0.5, 0], ...lugares(-L + 0.7, L - (cab ? 3.4 : 0.7), cab ? 8 : 10, 0.3)]) {
    est.push([x, w, h, 0]);
    jan.push(j);
  }
  if (cab) {
    est.push([L - 3.2, w, h, 0], [L - 1.9, w * 0.98, h * 0.985, -0.3], [L - 0.7, w * 0.92, h * 0.93, -1.2], [L, w * 0.8, h * 0.82, -1.7]);
    jan.push(0, 0, 0, 0);
  } else {
    est.push([L - 0.5, w, h, 0], [L, w, h, 0]);
    jan.push(0, 0);
  }
  const perfil = alto
    ? [
        [0, 0.95],
        [0.1, 1],
        [0.19, 1],
        [0.4, 1],
        [0.52, 1],
        [0.76, 1],
        [0.92, 0.86],
        [1, 0.52],
      ]
    : [
        [0, 0.95],
        [0.12, 1],
        [0.3, 1],
        [0.42, 1],
        [0.73, 1],
        [0.86, 0.98],
        [0.96, 0.8],
        [1, 0.5],
      ];
  const ps = [
    corpo(est, perfil, (i, k) => {
      if (i === "frente" && cab) return k === 0 ? [COR.preto, 5] : k <= 2 ? [COR.branco, 4] : k === 3 || k === 4 ? [COR.vidro, 6] : [COR.preto, 5];
      if (typeof i === "string") return [COR.preto, 5];
      if (k === "b") return [COR.preto, 5];
      if (k === "t" || k === 6) return [COR.prata, 0];
      if (k === 0) return [COR.cinza, 0];
      if (cab && i >= est.length - 4) return k === (alto ? 4 : 3) ? [COR.vidro, 6] : [COR.branco, 4];
      if (alto) return k === 2 || k === 4 ? (jan[i] ? [COR.vidro, 1] : [COR.branco, 0]) : k === 3 ? [COR.branco, 4] : [COR.branco, 0];
      return k === 3 ? (jan[i] ? [COR.vidro, 1] : [COR.preto, 5]) : k === 2 || k === 1 ? [COR.branco, 4] : [COR.branco, 0];
    }),
  ];
  ps.push(
    caixa(-9.6, -7, 1.1, 0.1, 0.6, COR.preto, 5),
    caixa(7, 9.6, 1.1, 0.1, 0.6, COR.preto, 5),
    caixa(-6, -2, 0.8, h - 0.03, h + 0.22, COR.cinza),
    caixa(1, 4.5, 0.75, h - 0.03, h + 0.18, COR.cinza),
  );
  if (cab) for (const s of [-1, 1]) ps.push(caixa(L - 0.1, L + 0.06, s > 0 ? [0.6, 1] : [-1, -0.6], 0.95, 1.2, [1, 1, 0.95], 2));
  else ps.push(caixa(L - 0.02, L + 0.5, 1, 0.5, 3.2, COR.preto, 5));
  return junta(ps);
}
function barco() {
  // 48 m, dois conveses
  const casco = [
      [-24, 4.6, 2.6, 0],
      [-22, 5.6, 2.6, 0],
      [10, 5.7, 2.6, 0],
      [17, 4.6, 2.75, 0],
      [22, 2.4, 3.0, 0],
      [24.5, 0.3, 3.2, 0],
    ],
    cab = [[-20, 4.7, 5.4, 0], ...lugares(-19.6, 9, 12, 0.4).map(([x]) => [x, 4.8, 5.4, 0]), [9.5, 4.8, 5.4, 0], [13.5, 3.7, 5.3, -0.6]];
  const p = [
    corpo(
      casco,
      [
        [0, 0.72],
        [0.45, 0.95],
        [0.8, 1],
        [1, 1],
      ],
      (i, k) => (k === 0 || k === "b" ? [COR.preto, 5] : k === "t" ? [COR.prata, 0] : [COR.branco, 4]),
    ),
    corpo(
      cab,
      [
        [0.5, 1],
        [0.62, 1],
        [0.9, 1],
        [1, 0.97],
      ],
      (i, k) =>
        i === "frente"
          ? k === 1
            ? [COR.vidro, 6]
            : [COR.branco, 0]
          : k === 1
            ? typeof i === "number" && i % 2 === 1
              ? [COR.vidro, 1]
              : [COR.branco, 0]
            : [COR.branco, 0],
    ),
  ];
  p.push(
    caixa(2, 8.6, 3.2, 5.4, 7.6, COR.branco),
    caixa(8.5, 8.75, 2.9, 6.1, 7.2, COR.vidro, 6),
    caixa(3, 7, 3.25, 6.2, 7.1, COR.vidro, 1),
    caixa(-12, -9, 1.2, 5.4, 7.4, COR.branco, 4),
  );
  return junta(p);
}
export const MODELOS = {
  metroF: () => carruagemMetro(true),
  metroM: () => carruagemMetro(false),
  ligF: () => moduloLigeiro(true),
  ligM: () => moduloLigeiro(false),
  comF: () => comboio(true),
  comM: () => comboio(false),
  altF: () => comboio(true, true),
  altM: () => comboio(false, true),
  bus: () => autocarro("ca"),
  busC: () => autocarro("cm"),
  busS: () => autocarro("st"),
  eletrico: () => eletricoAntigo(),
  barco: () => barco(),
};
