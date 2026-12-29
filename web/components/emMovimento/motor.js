// O programa que corre à parte da página: horários oficiais, itinerário mais rápido, ruas com nome e veículos encostados ao seu
// percurso. Tudo se calcula neste aparelho; os sítios escolhidos não são enviados para lado nenhum.
// web/scripts/mapa-base.mjs copia este ficheiro para public/em-movimento/gerado, de onde a página o abre.
const PASSO = 1.25,
  FOLGA = [90, 90, 120, 120, 60, 60, 60, 60, 60, 60, 180, 60, 60, 60, 60],
  INF = 1e9,
  RONDAS = 12,
  ANDAR = 1200;
let R = null;
const BASE = "/em-movimento/",
  GRELHAS = {},
  N = 192;
const abre = async (u) => {
  const r = await fetch(u);
  if (!r.ok) throw new Error(u + " " + r.status);
  return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
};

/* ---------- horários: o ficheiro traz vários dias; cada dia monta-se à parte ---------- */
let W = null,
  abrindo = null;
const DIAS_FEITOS = new Map(),
  dia_ = (d) => Math.round((Date.parse(d + "T00:00:00Z") - Date.parse(W.de + "T00:00:00Z")) / 864e5);
const carrega = () =>
  (abrindo ??= abreHorarios().catch((e) => {
    abrindo = null;
    throw e;
  }));
async function abreHorarios() {
  const b = await abre("/fonte/horarios.bin"),
    dv = new DataView(b.buffer),
    n0 = dv.getUint32(0, true),
    C = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n0))),
    n1 = dv.getUint32(4 + n0, true);
  if (C.v !== 2) throw new Error("versão do ficheiro");
  let i = 8 + n0;
  const u = () => {
      let r = 0,
        s = 1,
        c;
      do {
        c = b[i++];
        r += (c & 127) * s;
        s *= 128;
      } while (c > 127);
      return r;
    },
    z = () => {
      const v = u();
      return v & 1 ? -(v + 1) / 2 : v / 2;
    };
  const { ns, np } = C,
    nome = new Uint32Array(ns),
    lon = new Float64Array(ns),
    lat = new Float64Array(ns);
  let x = 0,
    y = 0;
  for (let k = 0; k < ns; k++) {
    nome[k] = u();
    lon[k] = (x += z()) / 1e5;
    lat[k] = (y += z()) / 1e5;
  }
  const pl = new Uint16Array(np),
    pd = new Uint32Array(np),
    ps = new Uint8Array(np),
    so = new Uint32Array(np + 1),
    S = [],
    to = new Uint32Array(np + 1),
    tt = [],
    tp = [],
    tm = [],
    A = [],
    D = [];
  for (let p = 0; p < np; p++) {
    pl[p] = u();
    pd[p] = u();
    ps[p] = u();
    const n = u();
    let c = 0;
    so[p] = S.length;
    for (let k = 0; k < n; k++) S.push((c += z()));
    const q = u(),
      base = [];
    for (let f = 0; f < q; f++) {
      base.push(A.length);
      A.push(0);
      D.push(0);
      let t = 0;
      for (let k = 1; k < n; k++) {
        t += u();
        A.push(t);
        t += u();
        D.push(t);
      }
    }
    const m = u();
    to[p] = tt.length;
    c = 0;
    for (let k = 0; k < m; k++) {
      tt.push((c += u()));
      tp.push(base[u()]);
      tm.push(C.masc[u()]);
    }
  }
  so[np] = S.length;
  to[np] = tt.length;
  const xo = new Uint32Array(ns + 1),
    xs = [],
    xd = [];
  for (let k = 0; k < ns; k++) {
    xo[k] = xs.length;
    for (let n = u(); n; n--) {
      xs.push(k + z());
      xd.push(u());
    }
  }
  xo[ns] = xs.length;
  const geo = new Map();
  for (let g = 0; g < C.ng; g++) {
    const a = u(),
      d = a + z();
    geo.set(a * 65536 + d, i);
    const n = u() >> 1;
    for (let k = 0; k < 2 * n; k++) u();
  }
  // código da viagem → percurso, para as posições em direto
  i = 8 + n0 + n1;
  const cod = new Map(),
    tem = new Set(C.codigo);
  for (let p = 0; p < np; p++) {
    const e = C.linhas[pl[p]][0];
    if (!tem.has(e)) continue;
    for (let k = to[p]; k < to[p + 1]; k++) {
      const c = b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);
      i += 3;
      const ch = e * 16777216 + c;
      if (!cod.has(ch)) cod.set(ch, p);
    }
  }
  const daLinha = new Map();
  for (let p = 0; p < np; p++) {
    const [e, l] = C.linhas[pl[p]],
      k = C.emp[e] + "|" + l;
    (daLinha.get(k) ?? daLinha.set(k, []).get(k)).push(p);
  }
  W = {
    ...C,
    nome,
    lon,
    lat,
    pl,
    pd,
    ps,
    so,
    S: Uint16Array.from(S),
    to,
    tt,
    tp,
    tm,
    A: Int32Array.from(A),
    D: Int32Array.from(D),
    xo,
    xs: Uint16Array.from(xs),
    xd: Uint16Array.from(xd),
    geo,
    b,
    cod,
    daLinha,
  };
  return resumo();
}
const resumo = () => ({ de: W.de, dias: W.dias, gerado: W.gerado, conta: W.conta });
/** As viagens de um dia, com as da véspera que passam da meia-noite e as da madrugada seguinte. Em cada fila ninguém ultrapassa ninguém. */
function doDia(d) {
  if (DIAS_FEITOS.has(d)) return DIAS_FEITOS.get(d);
  const k = dia_(d);
  if (!(k >= 0 && k < W.dias)) throw new Error("semdia");
  const { np, ns, so, to, S, A, D } = W,
    filas = [],
    bit = (m, i) => i >= 0 && i < W.dias && (m >> i) & 1;
  for (let p = 0; p < np; p++) {
    const n = so[p + 1] - so[p],
      L = [];
    for (let t = to[p]; t < to[p + 1]; t++) {
      const m = W.tm[t],
        s = W.tt[t],
        q = W.tp[t];
      if (bit(m, k)) L.push([s, q]);
      if (bit(m, k - 1) && s + A[q + n - 1] > 86400) L.push([s - 86400, q]);
      if (bit(m, k + 1) && s < 21600) L.push([s + 86400, q]);
    }
    if (!L.length) continue;
    L.sort((a, b) => a[0] - b[0] || A[a[1] + n - 1] - A[b[1] + n - 1]);
    const F = [];
    for (const v of L) {
      let ok = false;
      for (const f of F) {
        const [s0, q0] = f.at(-1);
        ok = true;
        if (v[1] !== q0)
          for (let i = 0; i < n; i++)
            if (v[0] + A[v[1] + i] < s0 + A[q0 + i] || v[0] + D[v[1] + i] < s0 + D[q0 + i]) {
              ok = false;
              break;
            }
        if (ok) {
          f.push(v);
          break;
        }
      }
      if (!ok) F.push([v]);
    }
    for (const f of F) filas.push([p, f]);
  }
  const nf = filas.length,
    r = { ...W, np: nf, orig: new Uint32Array(nf), pl: new Uint16Array(nf), pd: new Uint32Array(nf), so: new Uint32Array(nf + 1), to: new Uint32Array(nf + 1) };
  let q = 0,
    v = 0;
  filas.forEach(([p, f], i) => {
    r.orig[i] = p;
    r.pl[i] = W.pl[p];
    r.pd[i] = W.pd[p];
    r.so[i] = q;
    q += so[p + 1] - so[p];
    r.to[i] = v;
    v += f.length;
  });
  r.so[nf] = q;
  r.to[nf] = v;
  r.S = new Uint16Array(q);
  r.tt = new Int32Array(v);
  r.tp = new Uint32Array(v);
  filas.forEach(([p, f], i) => {
    r.S.set(S.subarray(so[p], so[p + 1]), r.so[i]);
    f.forEach(([s, a], j) => {
      r.tt[r.to[i] + j] = s;
      r.tp[r.to[i] + j] = a;
    });
  });
  // em cada paragem, que percursos passam e em que posição
  const cnt = new Uint32Array(ns + 1);
  for (const s of r.S) cnt[s + 1]++;
  for (let i = 0; i < ns; i++) cnt[i + 1] += cnt[i];
  r.vo = cnt.slice();
  r.vp = new Uint32Array(q);
  r.vi = new Uint16Array(q);
  const w = cnt.slice();
  for (let p = 0; p < nf; p++)
    for (let i = r.so[p]; i < r.so[p + 1]; i++) {
      const e = w[r.S[i]]++;
      r.vp[e] = p;
      r.vi[e] = i - r.so[p];
    }
  r.emp_ = Uint8Array.from(r.pl, (l) => W.linhas[l][0]);
  r.eletrico = Uint8Array.from(r.pl, (l) => (W.linhas[l][0] === 4 && /^\d+E$/.test(W.linhas[l][1]) ? 1 : 0));
  if (DIAS_FEITOS.size > 1) DIAS_FEITOS.delete(DIAS_FEITOS.keys().next().value);
  DIAS_FEITOS.set(d, r);
  return r;
}
const modoDe = (p) => {
  const e = R.emp_[p];
  return R.eletrico[p] ? "eletrico" : e < 2 ? "metro" : e < 4 ? "comboio" : R.emp[e] === "TT" ? "barco" : "bus";
};
/** Estações e cais, para a pesquisa. */
function estacoes() {
  const v = new Map(),
    o = [];
  for (let s = 0; s < R.ns; s++) {
    let m = null;
    for (let e = R.vo[s]; e < R.vo[s + 1]; e++) {
      const k = modoDe(R.vp[e]);
      if (k === "metro" || k === "comboio" || k === "barco") {
        m = k;
        break;
      }
    }
    if (!m) continue;
    const n = R.nomes[R.nome[s]],
      ch = n + m + R.lon[s].toFixed(2) + R.lat[s].toFixed(1);
    if (v.has(ch)) continue;
    v.set(ch, 1);
    o.push([n, m, R.lon[s], R.lat[s]]);
  }
  return o;
}
/** O desenho entre duas paragens seguidas, em graus. */
function troco(a, d) {
  const A = [W.lon[a], W.lat[a]],
    B = [W.lon[d], W.lat[d]],
    g = W.geo.get(a * 65536 + d);
  if (g === undefined) return [A, B];
  let i = g;
  const b = W.b,
    u = () => {
      let r = 0,
        s = 1,
        c;
      do {
        c = b[i++];
        r += (c & 127) * s;
        s *= 128;
      } while (c > 127);
      return r;
    },
    z = () => {
      const v = u();
      return v & 1 ? -(v + 1) / 2 : v / 2;
    };
  const q = u(),
    k = q & 1 ? 1e6 : 1e5;
  if (q < 4) return [A, B];
  let x = Math.round(A[0] * 1e5) * (k / 1e5),
    y = Math.round(A[1] * 1e5) * (k / 1e5);
  const o = [];
  for (let n = q >> 1; n; n--) o.push([(x += z()) / k, (y += z()) / k]);
  return o;
}
/* ---------- a pé, pelas ruas ---------- */
const REG = { lx: [-9.55, 38.4, -8.6, 39.08], po: [-8.88, 40.93, -8.28, 41.46], ma: [-17.27, 32.62, -16.68, 32.88], at: [-7.95, 41.27, -7.2, 41.86] };
const reg = (lo, la) =>
  Object.keys(REG).find((r) => {
    const b = REG[r];
    return lo >= b[0] && lo <= b[2] && la >= b[1] && la <= b[3];
  });
async function grelha(r) {
  return (GRELHAS[r] ??= (async () => {
    const b = await abre(`${BASE}ape-${r}.bin`),
      n = new DataView(b.buffer).getUint32(0, true),
      C = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))),
      m = new Map();
    C.q.forEach(([x, y], i) => m.set(x * 16384 + y, 4 + n + (i * N * N) / 8));
    return { b, m };
  })());
}
const K14 = 2 ** 14 * N,
  cx = (lo) => ((lo + 180) / 360) * K14,
  cy = (la) => ((1 - Math.asinh(Math.tan((la * Math.PI) / 180)) / Math.PI) / 2) * K14,
  lo_ = (x) => (x / K14) * 360 - 180,
  la_ = (y) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / K14))) * 180) / Math.PI;
const metro_ = (la) => (40075016.7 * Math.cos((la * Math.PI) / 180)) / K14,
  reta = (a, b, c, d) => {
    const k = Math.cos((((b + d) / 2) * Math.PI) / 180);
    return Math.hypot((a - c) * k, b - d) * 111195;
  };
/** Distâncias a pé a partir de um ponto, até `raio` metros. Devolve a função que dá os metros até outro ponto e o caminho. */
async function anda(lo, la, raio) {
  const r = reg(lo, la);
  if (!r) return null;
  const G = await grelha(r),
    m = metro_(la),
    Q = Math.ceil(raio / m),
    L = 2 * Q + 1,
    X0 = Math.floor(cx(lo)) - Q,
    Y0 = Math.floor(cy(la)) - Q,
    livre = new Uint8Array(L * L);
  for (let ty = Math.floor(Y0 / N); ty <= Math.floor((Y0 + L - 1) / N); ty++)
    for (let tx = Math.floor(X0 / N); tx <= Math.floor((X0 + L - 1) / N); tx++) {
      const o = G.m.get(tx * 16384 + ty);
      if (o === undefined) continue;
      const x0 = Math.max(X0, tx * N),
        x1 = Math.min(X0 + L, tx * N + N),
        y0 = Math.max(Y0, ty * N),
        y1 = Math.min(Y0 + L, ty * N + N);
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const j = (y - ty * N) * N + x - tx * N;
          if ((G.b[o + (j >> 3)] >> (7 - (j & 7))) & 1) livre[(y - Y0) * L + x - X0] = 1;
        }
    }
  const perto = (x, y, max) => {
    let b = null,
      bd = max;
    const a = Math.floor(x),
      c = Math.floor(y),
      q = Math.ceil(max);
    for (let j = Math.max(0, c - q); j <= Math.min(L - 1, c + q); j++)
      for (let i = Math.max(0, a - q); i <= Math.min(L - 1, a + q); i++)
        if (livre[j * L + i]) {
          const d = Math.hypot(i + 0.5 - x, j + 0.5 - y);
          if (d < bd) {
            bd = d;
            b = [i, j];
          }
        }
    return b && [b[0], b[1], bd];
  };
  const p0 = perto(cx(lo) - X0, cy(la) - Y0, 35);
  if (!p0) return null;
  const D = new Uint16Array(L * L).fill(65535),
    M = Q * 10,
    cab = new Int32Array(M + 20).fill(-1),
    px = [],
    va = [];
  const poe = (p, c) => {
    D[p] = c;
    va.push(p);
    px.push(cab[c]);
    cab[c] = va.length - 1;
  };
  poe(p0[1] * L + p0[0], 0);
  for (let c = 0; c <= M; c++)
    while (cab[c] >= 0) {
      const e = cab[c];
      cab[c] = px[e];
      const p = va[e];
      if (D[p] !== c) continue;
      const x = p % L,
        y = (p - x) / L;
      for (let dy = -1; dy < 2; dy++)
        for (let dx = -1; dx < 2; dx++) {
          const X = x + dx,
            Y = y + dy;
          if ((!dx && !dy) || X < 0 || Y < 0 || X >= L || Y >= L) continue;
          const q = Y * L + X,
            k = c + (dx && dy ? 14 : 10);
          if (livre[q] && k < D[q] && k <= M) poe(q, k);
        }
    }
  const fim = (a, b) => {
    const q = perto(cx(a) - X0, cy(b) - Y0, 14);
    return q && D[q[1] * L + q[0]] < 65535 ? q : null;
  };
  return {
    ate(a, b) {
      const q = fim(a, b);
      return q ? ((D[q[1] * L + q[0]] / 10) * 0.965 + q[2] + p0[2]) * m : Infinity;
    },
    caminho(a, b) {
      const q = fim(a, b);
      if (!q)
        return [
          [lo, la],
          [a, b],
        ];
      let [x, y] = q,
        c = D[y * L + x];
      const P = [[x, y]];
      while (c > 0) {
        let bx = x,
          by = y,
          bc = c;
        for (let dy = -1; dy < 2; dy++)
          for (let dx = -1; dx < 2; dx++) {
            const X = x + dx,
              Y = y + dy;
            if (X < 0 || Y < 0 || X >= L || Y >= L) continue;
            const d = D[Y * L + X];
            if (d + (dx && dy ? 14 : 10) === c && d < bc) {
              bc = d;
              bx = X;
              by = Y;
            }
          }
        if (bc === c) break;
        x = bx;
        y = by;
        c = bc;
        P.push([x, y]);
      }
      P.reverse();
      return [[lo, la], ...alisa(P).map(([i, j]) => [lo_(X0 + i + 0.5), la_(Y0 + j + 0.5)]), [a, b]];
    },
  };
}
/** Tira os degraus das quadrículas: fica só o que se afasta mais de uma quadrícula da linha. */
function alisa(P, tol = 1.1) {
  if (P.length < 3) return P;
  const f = new Uint8Array(P.length);
  f[0] = f[P.length - 1] = 1;
  const s = [[0, P.length - 1]];
  while (s.length) {
    const [a, b] = s.pop();
    let m = 0,
      mi = -1;
    const [ax, ay] = P[a],
      dx = P[b][0] - ax,
      dy = P[b][1] - ay,
      l = Math.hypot(dx, dy) || 1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((P[i][0] - ax) * dy - (P[i][1] - ay) * dx) / l;
      if (d > m) {
        m = d;
        mi = i;
      }
    }
    if (m > tol) {
      f[mi] = 1;
      s.push([a, mi], [mi, b]);
    }
  }
  return P.filter((_, i) => f[i]);
}
/** Paragens a que se chega a pé: [paragem, metros]. */
function aoPe(W, lo, la, max) {
  const L = [];
  for (let s = 0; s < R.ns; s++) {
    if (Math.abs(R.lat[s] - la) > max / 111000 || Math.abs(R.lon[s] - lo) > max / 78000 || R.vo[s] === R.vo[s + 1]) continue;
    const d0 = reta(lo, la, R.lon[s], R.lat[s]);
    if (d0 > max) continue;
    let d = W ? W.ate(R.lon[s], R.lat[s]) : d0 * 1.35;
    if (d === Infinity && d0 < 60) d = d0 * 1.4;
    if (d <= max) L.push([s, d]);
  }
  return L;
}

/* ---------- procura por rondas: em cada ronda entra-se em mais um veículo ---------- */
const parte = (t, i) => R.tt[t] + R.D[R.tp[t] + i],
  chega = (t, i) => R.tt[t] + R.A[R.tp[t] + i];
function primeira(p, i, t) {
  let a = R.to[p],
    b = R.to[p + 1];
  const f = b;
  while (a < b) {
    const m = (a + b) >> 1;
    if (parte(m, i) >= t) b = m;
    else a = m + 1;
  }
  return a < f ? a : -1;
}
function procura(ini, fim, t0, usa) {
  const ns = R.ns,
    V = [],
    A = [];
  const melhor = new Int32Array(ns).fill(INF),
    deVeiculo = new Int32Array(ns).fill(INF),
    alvo = new Map(fim),
    op = [];
  let topo = INF;
  const pr = new Int32Array(ns).fill(INF);
  let marca = new Set();
  for (const [s, d] of ini) {
    const t = t0 + Math.round(d / PASSO);
    if (t < pr[s]) {
      pr[s] = t;
      melhor[s] = t;
      marca.add(s);
    }
  }
  V.push(null);
  A.push(null);
  let ant = pr;
  for (let k = 1; k <= RONDAS && marca.size; k++) {
    const Q = new Map();
    for (const s of marca)
      for (let e = R.vo[s]; e < R.vo[s + 1]; e++) {
        const p = R.vp[e];
        if (!usa[p]) continue;
        const i = R.vi[e],
          q = Q.get(p);
        if (q === undefined || i < q) Q.set(p, i);
      }
    marca = new Set();
    const tv = new Int32Array(ns).fill(INF),
      ve = new Map(),
      an = new Map(),
      novos = new Set();
    for (const [p, i0] of Q) {
      const o = R.so[p],
        n = R.so[p + 1] - o,
        fo = FOLGA[R.emp_[p]];
      let t = -1,
        ei = 0;
      for (let i = i0; i < n; i++) {
        const s = R.S[o + i];
        if (t >= 0) {
          const c = chega(t, i);
          if (c < deVeiculo[s] && c < topo) {
            deVeiculo[s] = c;
            tv[s] = c;
            ve.set(s, [p, t, ei, i]);
            novos.add(s);
            if (c < melhor[s]) {
              melhor[s] = c;
              marca.add(s);
            }
          }
        }
        const r = ant[s] + fo;
        if (ant[s] < INF && i < n - 1 && (t < 0 || r <= parte(t, i))) {
          const x = primeira(p, i, r);
          if (x >= 0 && (t < 0 || x < t)) {
            t = x;
            ei = i;
          }
        }
      }
    }
    const prox = new Int32Array(ns).fill(INF);
    for (const s of marca) prox[s] = tv[s];
    for (const s of novos)
      if (alvo.has(s)) {
        const c = tv[s] + Math.round(alvo.get(s) / PASSO);
        if (c < topo) {
          topo = c;
          op[k] = [c, s];
        }
      }
    for (const s of novos)
      for (let e = R.xo[s]; e < R.xo[s + 1]; e++) {
        const d = R.xs[e],
          c = tv[s] + Math.round(R.xd[e] / PASSO);
        if (c < melhor[d] && c < topo) {
          melhor[d] = c;
          prox[d] = c;
          an.set(d, [s, R.xd[e]]);
          marca.add(d);
        }
      }
    V.push(ve);
    A.push(an);
    ant = prox;
  }
  // do destino para trás
  const I = [];
  op.forEach((x, k) => {
    if (!x) return;
    const L = [];
    let s = x[1];
    for (let j = k; j > 0; j--) {
      const [p, t, a, b] = V[j].get(s);
      const o = R.so[p];
      L.unshift({ p, t, a, b });
      s = R.S[o + a];
      if (j > 1) {
        const v = V[j - 1].get(s),
          w = A[j - 1].get(s);
        if (w) {
          L[0].de = w;
          s = w[0];
        }
      }
    }
    I.push({ L, sai: s, entra: x[1] });
  });
  return I;
}
/** Sai o mais tarde possível sem chegar mais tarde, para não se ficar à espera na primeira paragem. */
function aperta(I, dIni, dFim) {
  const L = I.L;
  for (let j = L.length - 2; j >= 0; j--) {
    const q = L[j],
      n = L[j + 1],
      lim = parte(n.t, n.a) - FOLGA[R.emp_[n.p]] - (n.de ? Math.round(n.de[1] / PASSO) : 0);
    let t = q.t;
    while (t + 1 < R.to[q.p + 1] && chega(t + 1, q.b) <= lim) t++;
    q.t = t;
  }
  const a = L[0],
    z = L.at(-1);
  I.ini = parte(a.t, a.a) - FOLGA[R.emp_[a.p]] - Math.round(dIni / PASSO);
  I.fim = chega(z.t, z.b) + Math.round(dFim / PASSO);
  I.ape = dIni + dFim + L.reduce((s, l) => s + (l.de ? l.de[1] : 0), 0);
  return I;
}
async function planeia({ de, para, t, dia, chegar, sem }) {
  await carrega();
  R = doDia(dia);
  const dr = reta(...de, ...para);
  if (dr < 40) return { erro: "perto" };
  const raio = Math.max(ANDAR, Math.min(2600, dr * 1.7)),
    [WA, WB] = await Promise.all([anda(...de, raio), anda(...para, ANDAR)]);
  const usa = new Uint8Array(R.np);
  for (let p = 0; p < R.np; p++) usa[p] = sem.includes(modoDe(p)) ? 0 : 1;
  let ini = aoPe(WA, ...de, ANDAR),
    fim = aoPe(WB, ...para, ANDAR);
  if (!ini.length) ini = aoPe(null, ...de, 3000);
  if (!fim.length) fim = aoPe(null, ...para, 3000);
  const dI = new Map(ini),
    dF = new Map(fim),
    corre = (x) => procura(ini, fim, x, usa).map((I) => aperta(I, dI.get(I.sai), dF.get(I.entra)));
  let O = [],
    dir = null;
  const dp = WA ? WA.ate(...para) : dr * 1.35;
  if (dp < 2600) dir = Math.round(dp / PASSO);
  if (chegar) {
    let a = t - 5 * 3600,
      b = t;
    const da = (x) => Math.min(INF, ...corre(x).map((o) => o.fim));
    if (da(a) <= t) {
      while (b - a > 45) {
        const m = (a + b) >> 1;
        if (da(m) <= t) a = m;
        else b = m;
      }
      let x = a;
      for (let k = 0; k < 4; k++) {
        const o = corre(x).filter((q) => q.fim <= t);
        O.push(...o);
        x = Math.min(x, ...o.map((q) => q.ini)) - 480;
      }
    }
  } else {
    // As partidas seguintes, até haver quatro horas de chegada diferentes
    const chegadas = new Set();
    let x = t;
    for (let k = 0; k < 10 && chegadas.size < 4; k++) {
      const o = corre(x);
      if (!o.length) break;
      O.push(...o);
      const r = o.reduce((p, q) => (q.fim < p.fim ? q : p));
      chegadas.add(r.fim);
      x = r.ini + 60;
    }
  }
  // fica só o que não perde para outra opção em nada
  const vis = new Map();
  for (const o of O) vis.set(o.L.map((l) => l.t + "." + l.a + "." + l.b).join("|"), o);
  O = [...vis.values()];
  O = O.filter(
    (o) =>
      !O.some(
        (q) =>
          q !== o &&
          q.ini >= o.ini &&
          q.fim <= o.fim &&
          q.L.length <= o.L.length &&
          (q.ini > o.ini || q.fim < o.fim || q.L.length < o.L.length || q.ape < o.ape - 1),
      ),
  );
  if (dir !== null) O = O.filter((o) => o.fim - o.ini < dir - 90 || (chegar ? o.ini > t - dir : o.fim < t + dir - 90));
  O.sort((a, b) => (chegar ? b.ini - a.ini || a.fim - b.fim : a.fim - b.fim || b.ini - a.ini));
  if (!chegar && O.length) O = O.filter((o) => o.ini < O[0].ini + 10800);
  O = O.slice(0, 5); // sem as da manhã seguinte, quando ainda há como ir hoje
  const saida = [];
  for (const o of O) saida.push(await conta(o, de, para, WA, WB, dI, dF));
  if (dir !== null) {
    const c = WA ? WA.caminho(...para) : [de, para],
      i = chegar ? t - dir : t;
    saida.push({ ini: i, fim: i + dir, ape: dp, pernas: [{ m: "pe", ini: i, fim: i + dir, metros: dp, g: c }] });
    saida.sort((a, b) => (chegar ? b.ini - a.ini : a.fim - b.fim));
  }
  return { opcoes: saida };
}
async function conta(o, de, para, WA, WB, dI, dF) {
  const P = [],
    L = o.L,
    c0 = [R.lon[o.sai], R.lat[o.sai]],
    c1 = [R.lon[o.entra], R.lat[o.entra]],
    a0 = o.ini;
  P.push({ m: "pe", ini: a0, fim: a0 + Math.round(dI.get(o.sai) / PASSO), metros: dI.get(o.sai), g: WA ? WA.caminho(...c0) : [de, c0] });
  for (let j = 0; j < L.length; j++) {
    const { p, t, a, b, de: w } = L[j],
      so = R.so[p];
    if (w) {
      const s = R.S[so + a],
        q = w[0],
        i = P.at(-1).fim,
        A = [R.lon[q], R.lat[q]],
        B = [R.lon[s], R.lat[s]],
        W = w[1] > 25 ? await anda(...A, 800) : null;
      P.push({ m: "pe", ini: i, fim: i + Math.round(w[1] / PASSO), metros: w[1], g: W ? W.caminho(...B) : [A, B], muda: true });
    }
    const g = [],
      par = [];
    for (let i = a; i <= b; i++) {
      const s = R.S[so + i];
      par.push([R.nomes[R.nome[s]], i === a ? parte(t, i) : chega(t, i), R.lon[s], R.lat[s]]);
      if (i < b) {
        const q = troco(s, R.S[so + i + 1]);
        for (const c of q) {
          const u = g.at(-1);
          if (!u || u[0] !== c[0] || u[1] !== c[1]) g.push(c);
        }
      }
    }
    const l = R.linhas[R.pl[p]],
      f = R.to[p + 1];
    const seg = [];
    for (let q = t + 1; q < f && seg.length < 2; q++) seg.push(parte(q, a));
    P.push({ m: modoDe(p), emp: R.emp[l[0]], linha: l[1], dest: R.nomes[R.pd[p]], ini: parte(t, a), fim: chega(t, b), par, g, seg });
  }
  const z = P.at(-1).fim;
  P.push({ m: "pe", ini: z, fim: o.fim, metros: dF.get(o.entra), g: WB ? WB.caminho(...c1).reverse() : [c1, para] });
  return { ini: o.ini, fim: o.fim, ape: o.ape, pernas: P.filter((q) => q.m !== "pe" || q.metros > 8) };
}
/* ---------- ruas e sítios com nome ---------- */
let Z = null;
const nc = (s) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim(),
  ABR = {
    r: "rua",
    av: "avenida",
    pc: "praca",
    pca: "praca",
    lg: "largo",
    tv: "travessa",
    est: "estacao",
    sta: "santa",
    sto: "santo",
    hosp: "hospital",
    dr: "doutor",
    prof: "professor",
  };
const PESO = { metro: 9, comboio: 7, barco: 5, a: 9, z: 5, h: 4, c: 4, p: 4, b: 3, d: 3, l: 2, e: 2, s: 2, j: 2, r: 1.5, i: 1, t: 1, f: 0.5 };
const sitios = () =>
  (Z ??= (async () => {
    await carrega();
    R ??= doDia(HOJE);
    const [d] = await Promise.all([abre(BASE + "sitios.bin").then((b) => JSON.parse(new TextDecoder().decode(b)))]),
      n = d.n.split("\n"),
      L = [];
    for (const [nome, t, lo, la] of estacoes()) L.push({ n: nome, t, l: null, c: [lo, la], r: 0 });
    let x = 0,
      y = 0;
    for (let i = 0; i < n.length; i++) L.push({ n: n[i], t: d.t[i], l: d.f[d.l[i]], c: [(x += d.x[i]) / 1e5, (y += d.y[i]) / 1e5], r: +d.r[i] });
    const g = new Map();
    for (const s of L) {
      s.k = " " + nc(s.n);
      if (s.l) {
        const h = Math.round(s.c[0] * 100) * 1e5 + Math.round(s.c[1] * 100);
        (g.get(h) ?? g.set(h, []).get(h)).push(s);
      }
    }
    for (const s of L)
      if (!s.l) {
        let m = 1e9;
        for (let a = -1; a < 2; a++)
          for (let b = -1; b < 2; b++)
            for (const q of g.get((Math.round(s.c[0] * 100) + a) * 1e5 + Math.round(s.c[1] * 100) + b) ?? []) {
              const e = reta(...s.c, ...q.c);
              if (e < m) {
                m = e;
                s.l = q.l;
              }
            }
      }
    return { L, g };
  })());
async function procuraSitio({ q, c }) {
  const { L } = await sitios(),
    t = nc(q)
      .split(" ")
      .filter(Boolean)
      .map((w, i, a) => (ABR[w] && i < a.length - 1 ? ABR[w] : w));
  if (!t.length) return [];
  const T = t.map((w) => " " + w),
    junto = " " + t.join(" "),
    O = [];
  for (const s of L) {
    let f = 0,
      ok = true;
    for (const w of T)
      if (!s.k.includes(w)) {
        if (
          s.l &&
          nc(s.l[1] + " " + s.l[0])
            .split(" ")
            .some((z) => z.startsWith(w.slice(1)))
        ) {
          f++;
          if (f === T.length) ok = false;
        } else {
          ok = false;
          break;
        }
      }
    if (!ok) continue;
    const d = reta(...c, ...s.c) / 1000;
    O.push([
      (s.k === junto ? 9 : s.k.startsWith(junto) ? 6 : s.k.includes(junto) ? 4 : 1) +
        PESO[s.t] -
        s.r * 0.22 -
        Math.log2(1 + d) * 1.05 -
        Math.min(3, (s.k.length - junto.length) * 0.05),
      s,
    ]);
  }
  O.sort((a, b) => b[0] - a[0]);
  const v = new Set(),
    r = [];
  for (const [, s] of O) {
    const k = s.k + (s.l?.[1] ?? "") + (s.t === "r" ? s.l?.[0] : "");
    if (v.has(k)) continue;
    v.add(k);
    r.push({ n: s.n, t: s.t, l: s.l, c: s.c });
    if (r.length === 9) break;
  }
  return r;
}
/** O nome do que está mais perto de um ponto do mapa. */
async function pertoDe({ c }) {
  const { g } = await sitios();
  let m = 400,
    b = null;
  for (let i = -1; i < 2; i++)
    for (let j = -1; j < 2; j++)
      for (const s of g.get((Math.round(c[0] * 100) + i) * 1e5 + Math.round(c[1] * 100) + j) ?? []) {
        const d = reta(...c, ...s.c) + (s.t === "r" ? 0 : s.t === "z" ? 180 : 60);
        if (d < m) {
          m = d;
          b = s;
        }
      }
  return b && { n: `Perto de ${b.n}`, l: b.l };
}
/* ---------- posições em direto: cada veículo encostado ao seu percurso ---------- */
let HOJE = null;
const CAMINHOS = new Map(),
  VISTOS = new Map(),
  RT = 6371008.8,
  gr = Math.PI / 180;
/** O percurso inteiro, em metros à volta do seu centro, com a distância a que fica cada paragem. */
function caminho(p) {
  let c = CAMINHOS.get(p);
  if (c) return c;
  const o = W.so[p],
    n = W.so[p + 1] - o,
    g = [],
    est = [];
  for (let i = 0; i < n; i++) {
    est.push(g.length);
    if (i < n - 1)
      for (const q of troco(W.S[o + i], W.S[o + i + 1])) {
        const u = g.at(-1);
        if (!u || u[0] !== q[0] || u[1] !== q[1]) g.push(q);
      }
  }
  if (g.length < 2) g.push([g[0][0] + 1e-5, g[0][1]]);
  const la0 = g[g.length >> 1][1],
    lo0 = g[g.length >> 1][0],
    k = Math.cos(la0 * gr),
    x = new Float64Array(g.length),
    y = new Float64Array(g.length),
    d = new Float64Array(g.length);
  g.forEach(([a, b], i) => {
    x[i] = (a - lo0) * gr * RT * k;
    y[i] = (b - la0) * gr * RT;
    if (i) d[i] = d[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]);
  });
  c = { p, g, x, y, d, lo0, la0, k, L: d[g.length - 1], est: est.map((q, i) => [W.nomes[W.nome[W.S[o + i]]], d[Math.min(q, g.length - 1)]]) };
  if (CAMINHOS.size > 2500) CAMINHOS.clear();
  CAMINHOS.set(p, c);
  return c;
}
/** O ponto do percurso mais próximo. Quando a rua se repete (ida e volta, linhas circulares), decidem o rumo e a distância esperada. */
function encosta(c, lon, lat, rumo, a = 0, b = Infinity, espera = null) {
  const px = (lon - c.lo0) * gr * RT * c.k,
    py = (lat - c.la0) * gr * RT;
  let m = null;
  for (let i = 1; i < c.x.length; i++) {
    if (c.d[i] < a || c.d[i - 1] > b) continue;
    const ux = c.x[i] - c.x[i - 1],
      uy = c.y[i] - c.y[i - 1],
      l2 = ux * ux + uy * uy;
    if (!l2) continue;
    const f = Math.min(1, Math.max(0, ((px - c.x[i - 1]) * ux + (py - c.y[i - 1]) * uy) / l2)),
      e = Math.hypot(c.x[i - 1] + ux * f - px, c.y[i - 1] + uy * f - py),
      s = c.d[i - 1] + f * Math.sqrt(l2);
    let q = e;
    if (rumo != null) q += 26 * (1 - Math.cos(Math.atan2(ux, uy) - rumo * gr));
    if (espera != null) q += Math.min(60, Math.abs(s - espera) / 120);
    if (!m || q < m[2]) m = [s, e, q];
  }
  return m;
}
function situa({ v: L, t }) {
  const novos = {},
    saida = [];
  for (const [id, emp, bruta, cod, sentido, lo, la, rumo, idade] of L) {
    const e = W.emp.indexOf(emp),
      lon = lo / 1e5,
      lat = la / 1e5,
      q = t / 1000 - idade,
      h = VISTOS.get(id) ?? VISTOS.set(id, { p: null, s: 0, t: 0, pts: [] }).get(id);
    if (h.t && q <= h.t + 0.5) continue;
    const dt = h.t ? q - h.t : 0;
    h.t = q;
    h.pts.push([lon, lat, rumo]);
    if (h.pts.length > 4) h.pts.shift();
    let p = cod >= 0 ? (W.cod.get(e * 16777216 + cod) ?? null) : null,
      m = null;
    // O nome da linha é o do horário. A Carris envia nas posições um número interno (199) e não o do autocarro (736): sem
    // correspondência, a linha fica sem número, para nunca aparecer o errado
    const linha = p !== null ? W.linhas[W.pl[p]][1] : emp === "CA" ? (W.rotas?.[bruta] ?? "") : bruta;
    const medida = emp !== "CA" ? rumo : null;
    if (p === null) {
      // sem viagem conhecida: o percurso da linha que melhor explica as últimas posições
      const C = (W.daLinha.get(emp + "|" + linha) ?? []).filter((x) => !sentido || !W.ps[x] || W.ps[x] === sentido);
      let b = null;
      for (const x of C) {
        const c = caminho(x);
        let custo = 0,
          ant = null;
        for (const [a, o, r] of h.pts) {
          const k = encosta(c, a, o, r);
          if (!k) {
            custo = 1e9;
            break;
          }
          custo += Math.min(k[1], 400) ** 2;
          if (ant != null && k[0] < ant - 40) custo += 9e4;
          ant = k[0];
        }
        custo /= h.pts.length;
        if (x === h.p) custo = custo * 0.6 - 200;
        if (!b || custo < b[1]) b = [x, custo];
      }
      if (b && b[1] < 110 ** 2) p = b[0];
    }
    if (p !== null) {
      const c = caminho(p);
      if (h.p === p) {
        m = encosta(c, lon, lat, medida, h.s - 120, h.s + Math.max(350, dt * 34 + 200));
        if (m && m[1] > 90) m = null;
      }
      m ??= encosta(c, lon, lat, medida);
      if (m && m[1] > (emp === "ML" || emp === "FT" ? 420 : 130)) m = null;
    }
    if (!m) {
      h.p = null;
      saida.push([id, emp, linha, null, q, lon, lat, rumo]);
      continue;
    }
    const muda = h.p !== p;
    h.p = p;
    h.s = muda ? m[0] : Math.max(m[0], h.s - 60);
    if (muda || !novos[p]) {
      const c = caminho(p);
      if (!DADOS.has(p)) {
        DADOS.add(p);
        novos[p] = { g: c.g, est: c.est, dest: W.nomes[W.pd[p]] };
      }
    }
    saida.push([id, emp, linha, p, q, m[0]]);
  }
  if (VISTOS.size > 6000) for (const [k, h] of VISTOS) if (t / 1000 - h.t > 900) VISTOS.delete(k);
  return { novos, v: saida };
}
const DADOS = new Set();
/** Os comboios e os metros que circulam pelo horário, para as empresas que não publicam posições. `base` é a meia-noite do dia, em segundos. */
function peloHorario({ emps, t, base }) {
  const r = doDia(HOJE),
    E = new Set(emps.map((e) => W.emp.indexOf(e))),
    novos = {},
    v = [];
  for (let q = 0; q < r.np; q++) {
    if (!E.has(r.emp_[q])) continue;
    const o = r.so[q],
      n = r.so[q + 1] - o,
      p = r.orig[q];
    for (let k = r.to[q]; k < r.to[q + 1]; k++) {
      const a = r.tt[k],
        z = a + r.A[r.tp[k] + n - 1];
      if (t < a - 100 || t > z + 20) continue;
      const c = caminho(p),
        T = [],
        S = [];
      for (let i = 0; i < n; i++) {
        let x = a + r.A[r.tp[k] + i],
          y = a + r.D[r.tp[k] + i];
        if (y - x < 18 && i && i < n - 1) {
          x -= 9;
          y += 9;
        }
        const s = c.est[i][1];
        if (i) {
          T.push(Math.max(base + x, (T.at(-1) ?? 0) + 4));
          S.push(s);
        }
        if (i < n - 1) {
          T.push(Math.max(base + y, (T.at(-1) ?? 0) + 0.1));
          S.push(s);
        }
      }
      if (!DADOS.has(p)) {
        DADOS.add(p);
        novos[p] = { g: c.g, est: c.est, dest: W.nomes[W.pd[p]] };
      }
      v.push([`h${W.emp[r.emp_[q]]}${p}-${a}`, W.emp[r.emp_[q]], W.linhas[r.pl[q]][1], p, T, S]);
    }
  }
  return { novos, v };
}
/** As próximas partidas de uma estação, por linha e destino. */
function partidas({ c, emps, t }) {
  const r = doDia(HOJE),
    E = new Set(emps.map((e) => W.emp.indexOf(e))),
    G = new Map();
  for (let s = 0; s < W.ns; s++) {
    if (Math.abs(W.lat[s] - c[1]) > 0.003 || reta(W.lon[s], W.lat[s], ...c) > 260) continue;
    for (let e = r.vo[s]; e < r.vo[s + 1]; e++) {
      const q = r.vp[e],
        i = r.vi[e];
      if (!E.has(r.emp_[q]) || i === r.so[q + 1] - r.so[q] - 1) continue;
      for (let k = r.to[q]; k < r.to[q + 1]; k++) {
        const h = r.tt[k] + r.D[r.tp[k] + i];
        if (h < t - 15 || h > t + 7200) continue;
        const l = W.linhas[r.pl[q]][1],
          d = W.nomes[W.nome[r.S[r.so[q + 1] - 1]]],
          ch = l + "|" + d;
        (G.get(ch) ?? G.set(ch, { l, d, e: W.emp[r.emp_[q]], h: [] }).get(ch)).h.push(h);
      }
    }
  }
  return [...G.values()]
    .map((g) => ({
      ...g,
      h: g.h
        .sort((a, b) => a - b)
        .filter((x, i, a) => !i || x - a[i - 1] > 20)
        .slice(0, 4),
    }))
    .sort((a, b) => a.h[0] - b.h[0])
    .slice(0, 12);
}
/** Todas as linhas com horário: [empresa, linha]. */
const linhas = () => W.linhas.map(([e, l]) => [W.emp[e], l]);
/** O desenho de uma linha: os percursos mais frequentes que, juntos, passam por todas as suas paragens. */
function tracado({ emp, linha }) {
  const P = [...(W.daLinha.get(`${emp}|${linha}`) ?? [])].sort((a, b) => W.to[b + 1] - W.to[b] - W.to[a + 1] + W.to[a]),
    tem = new Set(),
    g = [];
  for (const p of P) {
    const S = [...W.S.subarray(W.so[p], W.so[p + 1])],
      novas = S.filter((x) => !tem.has(x));
    if (g.length && novas.length < Math.max(2, S.length * 0.12)) continue;
    for (const x of novas) tem.add(x);
    g.push(caminho(p).g);
    if (g.length === 8) break;
  }
  return g;
}
const FAZ = {
  carrega: async (d) => {
    const r = await carrega();
    HOJE = d.dia;
    R = doDia(d.dia);
    return r;
  },
  sitios: procuraSitio,
  perto: pertoDe,
  planeia,
  situa,
  horario: peloHorario,
  partidas,
  linhas,
  tracado,
};
self.onmessage = async ({ data: d }) => {
  try {
    if (d.f !== "carrega" && d.f !== "planeia" && !W) await carrega();
    self.postMessage({ id: d.id, r: await FAZ[d.f](d) });
  } catch (e) {
    self.postMessage({ id: d.id, erro: String(e?.message || e) });
  }
};
