// O programa que corre à parte da página: horários oficiais, itinerário mais rápido, ruas com nome e veículos encostados ao seu
// percurso. Tudo se calcula neste aparelho; os sítios escolhidos não são enviados para lado nenhum.
// web/scripts/mapa-base.mjs copia este ficheiro para public/em-movimento/gerado, de onde a página o abre.
const PASSO = 1.25,
  FOLGA = [90, 90, 120, 120, 60, 60, 60, 60, 60, 60, 180, 60, 60, 60, 60],
  INF = 1e9,
  RONDAS = 12,
  ANDAR = 1200;
let R = null,
  HOJE = null;
const HORARIOS = "/fonte/horarios/",
  N = 192;
const abre = async (u) => {
  const r = await fetch(u);
  if (!r.ok) throw Object.assign(new Error(u + " " + r.status), { estado: r.status });
  return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
};

/* ---------- horários ----------
   Vêm em partes (pipeline/pipeline/viagens.py): a «base», com o metro, os comboios e os barcos de todo o país, e uma por zona, com os
   autocarros e os elétricos. Cada parte tem a rede (paragens, percursos e desenho), as viagens de cada dia e os transbordos a pé. Só se
   descarrega o que faz falta; as partes juntam-se aqui numa só rede, sempre a seguir às que já cá estão. */
let W = null, // a rede, com todas as partes já juntas
  I = null, // o índice (a promessa e, depois de lido, o conteúdo)
  indice = null,
  G = 0; // a edição: sobe quando os horários são publicados de novo e é preciso recomeçar
const PARTES = new Map(),
  DIAS = new Map(),
  DIAS_FEITOS = new Map(),
  FICHEIROS = new Map();
const baixa = (f) => {
  if (!FICHEIROS.has(f)) {
    const p = abre(HORARIOS + f);
    p.catch(() => {}).finally(() => FICHEIROS.delete(f));
    FICHEIROS.set(f, p);
  }
  return FICHEIROS.get(f);
};
async function abreIndice() {
  I ??= fetch(HORARIOS + "indice.json", { cache: G ? "reload" : "default" })
    .then(async (r) => {
      if (!r.ok) throw new Error("índice dos horários " + r.status);
      const i = await r.json();
      if (i.v !== 3) throw new Error("versão do índice");
      return (indice = i);
    })
    .catch((e) => {
      I = null;
      throw e;
    });
  return I;
}
/** Os horários foram publicados de novo e os ficheiros que faltam já não são os desta edição. */
function recomeca() {
  G++;
  I = W = null;
  for (const m of [PARTES, DIAS, DIAS_FEITOS, FICHEIROS, CAMINHOS, VISTOS, DADOS]) m.clear();
}
/** O número de um percurso para fora do motor: noutra edição, o mesmo número é outro percurso. */
const deFora = (p) => G * 1e6 + p;
/** Descarrega e junta as partes que ainda faltam: a base e estas zonas, com as viagens de um dia e, para os itinerários, os transbordos a pé. */
async function garante(zonas, dia, pe = false) {
  try {
    await junta(zonas, dia, pe);
  } catch (e) {
    if (e.estado !== 404) throw e;
    recomeca();
    await junta(zonas, dia, pe);
  }
}
async function junta(zonas, dia, pe) {
  const i = await abreIndice(),
    g = G,
    falta = [];
  if (!i.partes.base.dias[dia]) throw Object.assign(new Error("semdia"), { estado: 404 });
  for (const n of new Set(["base", ...zonas])) {
    const p = i.partes[n];
    if (!p) continue;
    if (!PARTES.has(n)) falta.push([0, n, p.rede]);
    if (pe && !PARTES.get(n)?.pe) falta.push([1, n, p.pe]);
    if (!DIAS.get(dia)?.has(n)) falta.push([2, n, p.dias[dia]]);
  }
  if (!falta.length) return;
  const B = await Promise.all(falta.map((x) => baixa(x[2])));
  if (g !== G) return junta(zonas, dia, pe);
  W ??= {
    emp: i.emp,
    ns: 0,
    np: 0,
    nomes: [],
    linhas: [],
    rotas: {},
    nome: [],
    lon: [],
    lat: [],
    pl: [],
    pd: [],
    ps: [],
    so: [0],
    S: [],
    daLinha: new Map(),
    geo: new Map(),
    bufs: [],
    viz: new Map(),
  };
  falta
    .map((x, k) => [...x, B[k]])
    .sort((a, b) => a[0] - b[0])
    .forEach(([q, n, , b]) => {
      if (q === 0) juntaRede(n, b, i.partes[n].rede);
      else if (q === 1) juntaPe(n, b);
      else juntaDia(n, dia, b);
    });
  DIAS_FEITOS.clear();
  // Ficam o dia de hoje e os dois últimos que foram pedidos
  for (const d of [...DIAS.keys()]) if (DIAS.size > 3 && d !== HOJE && d !== dia) DIAS.delete(d);
}
/** Lê um ficheiro: o cabeçalho e os números de tamanho variável que vêm a seguir. */
function leitor(b) {
  const dv = new DataView(b.buffer, b.byteOffset),
    n = dv.getUint32(0, true),
    C = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n)));
  if (C.v !== 3) throw new Error("versão do ficheiro");
  const L = {
    C,
    b,
    i: 8 + n,
    fim: 8 + n + dv.getUint32(4 + n, true),
    u() {
      let r = 0,
        s = 1,
        c;
      do {
        c = b[L.i++];
        r += (c & 127) * s;
        s *= 128;
      } while (c > 127);
      return r;
    },
    z() {
      const v = L.u();
      return v & 1 ? -(v + 1) / 2 : v / 2;
    },
  };
  return L;
}
/** As paragens da base têm os primeiros números; as da zona vêm a seguir, a partir do sítio onde a zona foi junta. */
const lugar = (nb, s0) => (c) => (c < nb ? c : s0 + c - nb);
function juntaRede(parte, b, ficheiro) {
  if (PARTES.has(parte)) return;
  const L = leitor(b),
    { C, u, z } = L,
    s0 = W.ns,
    p0 = W.np,
    n0 = W.nomes.length,
    l0 = W.linhas.length,
    onde = lugar(C.nb, s0),
    buf = W.bufs.push(b) - 1;
  W.nomes.push(...C.nomes);
  W.linhas.push(...C.linhas);
  Object.assign(W.rotas, C.rotas);
  let x = 0,
    y = 0;
  for (let k = 0; k < C.ns; k++) {
    W.nome.push(n0 + u());
    W.lon.push((x += z()) / 1e5);
    W.lat.push((y += z()) / 1e5);
  }
  for (let k = 0; k < C.np; k++) {
    const l = l0 + u();
    W.pl.push(l);
    W.pd.push(n0 + u());
    W.ps.push(u());
    let c = 0;
    for (let n = u(); n; n--) W.S.push(onde((c += z())));
    W.so.push(W.S.length);
    const [e, nome] = W.linhas[l],
      ch = W.emp[e] + "|" + nome;
    (W.daLinha.get(ch) ?? W.daLinha.set(ch, []).get(ch)).push(p0 + k);
  }
  for (let k = 0; k < C.ng; k++) {
    const a = u(),
      d = a + z();
    W.geo.set(onde(a) * 65536 + onde(d), buf * 2 ** 28 + L.i);
    for (let n = (u() >> 1) * 2; n; n--) u();
  }
  if (L.i !== L.fim) throw new Error("rede cortada: " + parte);
  W.ns += C.ns;
  W.np += C.np;
  PARTES.set(parte, { rede: ficheiro, s0, p0, np: C.np, nb: C.nb, pe: false });
}
function juntaPe(parte, b) {
  const P = PARTES.get(parte);
  if (P.pe) return;
  const { u, z } = leitor(b),
    onde = lugar(P.nb, P.s0);
  let i = 0;
  for (let n = u(); n; n--) {
    i += u();
    const k = onde(i),
      L = W.viz.get(k) ?? W.viz.set(k, []).get(k);
    for (let m = u(); m; m--) {
      const j = i + z();
      L.push([onde(j), u()]);
    }
  }
  P.pe = true;
}
function juntaDia(parte, dia, b) {
  const D = DIAS.get(dia) ?? DIAS.set(dia, new Map()).get(dia);
  if (D.has(parte)) return;
  const L = leitor(b),
    { C, u, z } = L,
    P = PARTES.get(parte),
    r = { viagens: [], A: [], D: [], cod: new Map(), filas: null },
    tem = new Set(C.codigo);
  if (C.rede !== P.rede) throw Object.assign(new Error("dia de outra edição"), { estado: 404 });
  let c = L.fim;
  for (let k = 0; k < P.np; k++) {
    const p = P.p0 + k,
      n = W.so[p + 1] - W.so[p],
      m = u();
    if (!m) continue;
    const base = [];
    for (let q = u(); q; q--) {
      base.push(r.A.length);
      r.A.push(0);
      r.D.push(0);
      let t = 0;
      for (let i = 1; i < n; i++) {
        r.A.push((t += u()));
        r.D.push((t += u()));
      }
    }
    const V = [],
      e = W.linhas[W.pl[p]][0];
    let t = 0;
    for (let i = 0; i < m; i++) {
      t += z();
      const k = base[u()];
      V.push([t, k]);
      // código da viagem → percurso, para as posições em direto
      if (tem.has(e)) {
        const ch = e * 16777216 + (b[c] | (b[c + 1] << 8) | (b[c + 2] << 16));
        c += 3;
        const ja = r.cod.get(ch);
        if (!ja) r.cod.set(ch, [p, t, k]);
        else ja.push(p, t, k);
      }
    }
    r.viagens.push([p, V]);
  }
  D.set(parte, r);
}
/** Separa as viagens de cada percurso em filas: em cada fila ninguém ultrapassa ninguém. */
function separa({ viagens, A, D }) {
  const filas = [];
  for (const [p, L] of viagens) {
    const n = W.so[p + 1] - W.so[p],
      F = [];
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
  return filas;
}
/** As viagens de um dia, de todas as partes já descarregadas: as do dia, as da véspera que passam da meia-noite e as da madrugada seguinte. */
function doDia(d) {
  if (DIAS_FEITOS.has(d)) return DIAS_FEITOS.get(d);
  if (!DIAS.has(d)) throw new Error("semdia");
  const { ns, so, S } = W,
    filas = [],
    A = [],
    D = [];
  for (const x of DIAS.get(d).values()) {
    x.filas ??= separa(x);
    for (const [p, f] of x.filas) filas.push([p, f, A.length]);
    for (const v of x.A) A.push(v);
    for (const v of x.D) D.push(v);
  }
  const nf = filas.length,
    r = {
      ...W,
      A: Int32Array.from(A),
      D: Int32Array.from(D),
      np: nf,
      orig: new Uint32Array(nf),
      pl: new Uint16Array(nf),
      pd: new Uint32Array(nf),
      so: new Uint32Array(nf + 1),
      to: new Uint32Array(nf + 1),
    };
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
  filas.forEach(([p, f, a0], i) => {
    for (let k = so[p], j = r.so[i]; k < so[p + 1]; k++, j++) r.S[j] = S[k];
    f.forEach(([s, a], j) => {
      r.tt[r.to[i] + j] = s;
      r.tp[r.to[i] + j] = a0 + a;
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
  // os transbordos a pé: de cada paragem, para que paragens e a quantos metros
  r.xo = new Uint32Array(ns + 1);
  r.xs = [];
  r.xd = [];
  for (let k = 0; k < ns; k++) {
    r.xo[k] = r.xs.length;
    for (const [j, m] of W.viz.get(k) ?? []) {
      r.xs.push(j);
      r.xd.push(m);
    }
  }
  r.xo[ns] = r.xs.length;
  if (DIAS_FEITOS.size > 1) DIAS_FEITOS.delete(DIAS_FEITOS.keys().next().value);
  DIAS_FEITOS.set(d, r);
  return r;
}
const modoDe = (p, r = R) => {
  const e = r.emp_[p];
  return r.eletrico[p] ? "eletrico" : e < 2 ? "metro" : e < 4 ? "comboio" : r.emp[e] === "TT" ? "barco" : "bus";
};
/** Estações e cais, para a pesquisa. */
function estacoes(R) {
  const v = new Map(),
    o = [];
  for (let s = 0; s < R.ns; s++) {
    let m = null;
    for (let e = R.vo[s]; e < R.vo[s + 1]; e++) {
      const k = modoDe(R.vp[e], R);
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
  const b = W.bufs[Math.floor(g / 2 ** 28)];
  let i = g % 2 ** 28;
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
/** Por onde se anda a pé: quadrados de 4 × 4 quadros de 192 × 192 quadrículas de dez metros (web/scripts/mapa-base.mjs). */
let PASTA = "",
  QUADRADOS = new Set();
const ABERTOS = new Map();
async function quadrado(k) {
  if (!QUADRADOS.has(k)) return null;
  if (!ABERTOS.has(k)) {
    const p = abre(`${PASTA}ape/${k}.bin`).then((b) => {
      const m = new Map();
      let o = 2;
      for (let i = 0; i < 16; i++)
        if (((b[0] | (b[1] << 8)) >> i) & 1) {
          m.set(i, o);
          o += (N * N) / 8;
        }
      return { b, m };
    });
    p.catch(() => ABERTOS.delete(k));
    ABERTOS.set(k, p);
  }
  return ABERTOS.get(k);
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
  const m = metro_(la),
    Q = Math.ceil(raio / m),
    L = 2 * Q + 1,
    X0 = Math.floor(cx(lo)) - Q,
    Y0 = Math.floor(cy(la)) - Q,
    livre = new Uint8Array(L * L);
  const tx0 = Math.floor(X0 / N),
    tx1 = Math.floor((X0 + L - 1) / N),
    ty0 = Math.floor(Y0 / N),
    ty1 = Math.floor((Y0 + L - 1) / N),
    K = [];
  for (let y = ty0 >> 2; y <= ty1 >> 2; y++) for (let x = tx0 >> 2; x <= tx1 >> 2; x++) K.push(`${x}/${y}`);
  const Q4 = new Map(await Promise.all(K.map(async (k) => [k, await quadrado(k)])));
  for (let ty = ty0; ty <= ty1; ty++)
    for (let tx = tx0; tx <= tx1; tx++) {
      const g = Q4.get(`${tx >> 2}/${ty >> 2}`),
        o = g?.m.get((ty & 3) * 4 + (tx & 3));
      if (o === undefined) continue;
      const x0 = Math.max(X0, tx * N),
        x1 = Math.min(X0 + L, tx * N + N),
        y0 = Math.max(Y0, ty * N),
        y1 = Math.min(Y0 + L, ty * N + N);
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const j = (y - ty * N) * N + x - tx * N;
          if ((g.b[o + (j >> 3)] >> (7 - (j & 7))) & 1) livre[(y - Y0) * L + x - X0] = 1;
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
    // Uma estação de metro aqui ao lado: as passagens por baixo do chão e por dentro dos edifícios não estão nas quadrículas
    if (d0 < 120 && R.emp_[R.vp[R.vo[s]]] < 2) d = Math.min(d, d0 * 1.4 + 60);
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
/** De que zonas são precisos os horários: as de cada ponta e, numa viagem comprida, as de Lisboa e do Porto que fiquem a caminho, onde se pode mudar. */
function zonasDoItinerario(P, de, para) {
  const Z = new Set(),
    em = ([lo, la], [a, b, c, d]) => lo > a - 0.04 && lo < c + 0.04 && la > b - 0.03 && la < d + 0.03,
    Q = Object.keys(P).filter((z) => z !== "base");
  for (const z of Q) if (em(de, P[z].area) || em(para, P[z].area)) Z.add(z);
  if (![...Z].some((z) => em(de, P[z].area) && em(para, P[z].area)))
    for (const z of ["lx", "po"]) if (P[z] && Math.min(de[1], para[1]) - 0.4 < P[z].area[3] && Math.max(de[1], para[1]) + 0.4 > P[z].area[1]) Z.add(z);
  return [...Z];
}
let filaDePedidos = Promise.resolve();
/** Um itinerário de cada vez: o cálculo usa a rede do dia pedido. */
const planeia = (d) => {
  const p = filaDePedidos.then(async () => {
    const g = G;
    try {
      return await calcula(d);
    } catch (e) {
      if (g === G) throw e;
      return calcula(d); // a meio do cálculo entraram horários novos
    }
  });
  filaDePedidos = p.catch(() => {});
  return p;
};
async function calcula({ de, para, t, dia, chegar, sem }) {
  await garante(zonasDoItinerario((await abreIndice()).partes, de, para), dia, true);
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
    let a = t,
      b = t;
    const da = (x) => Math.min(INF, ...corre(x).map((o) => o.fim));
    // Onde há poucas viagens, ou numa viagem comprida, a última que serve pode ser muitas horas antes
    const cedo = t > 6 * 3600 ? 4 * 3600 : 0;
    for (const h of [5, 10, 16]) {
      a = Math.max(cedo, t - h * 3600);
      if (a === cedo || da(a) <= t) break;
    }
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
/** Os nomes das ruas e dos sítios: um ficheiro por zona e outro, pequeno, com as localidades, os aeroportos e os cais de todas. */
const NOMES = new Map(),
  quadra = (c) => Math.round(c[0] * 100) * 1e5 + Math.round(c[1] * 100);
/** A porta do terminal. No OpenStreetMap, o ponto de um aeroporto é o meio da pista, a mais de um quilómetro de onde se entra. */
const TERMINAIS = [
  ["aeroporto humberto delgado", [-9.129, 38.7693]],
  ["aeroporto francisco sa carneiro", [-8.6703, 41.2371]],
  ["aeroporto internacional da madeira", [-16.7765, 32.6931]],
];
function nomesDe(z) {
  if (!NOMES.has(z)) {
    const p = abre(`${PASTA}sitios-${z}.bin`).then((b) => {
      const d = JSON.parse(new TextDecoder().decode(b)),
        L = [],
        g = new Map();
      let x = 0,
        y = 0;
      d.n.split("\n").forEach((n, i) => {
        const s = {
            n,
            t: d.t[i],
            l: d.f[d.l[i]],
            c: [(x += d.x[i]) / 1e5, (y += d.y[i]) / 1e5],
            r: +d.r[i],
            k: " " + nc(n),
            z: d.z ? Object.keys(REG)[d.z[i]] : z,
          },
          porta = s.t === "a" && TERMINAIS.find(([k]) => s.k.startsWith(" " + k));
        if (porta) s.c = porta[1];
        const h = quadra(s.c);
        L.push(s);
        (g.get(h) ?? g.set(h, []).get(h)).push(s);
      });
      return { L, g };
    });
    p.catch(() => NOMES.delete(z));
    NOMES.set(z, p);
  }
  return NOMES.get(z);
}
let ESTACOES = null;
async function estacoesDoPais() {
  if (ESTACOES?.G !== G || !ESTACOES)
    try {
      await garante([], HOJE);
      ESTACOES = { G, L: estacoes(doDia(HOJE)).map(([n, t, lo, la]) => ({ n, t, l: null, c: [lo, la], r: 0, k: " " + nc(n) })) };
    } catch {
      return []; // sem horários, a pesquisa continua com as ruas
    }
  return ESTACOES.L;
}
/** Junta as zonas pedidas. Uma estação fica com a localidade da rua mais próxima. */
async function sitios(zonas) {
  const [E, ...Z] = await Promise.all([estacoesDoPais(), ...zonas.map(nomesDe)]);
  for (const s of E) {
    if (s.l) continue;
    let m = 1e9;
    for (const { g } of Z)
      for (let a = -1; a < 2; a++)
        for (let b = -1; b < 2; b++)
          for (const q of g.get(quadra(s.c) + a * 1e5 + b) ?? []) {
            const e = reta(...s.c, ...q.c);
            if (e < m) {
              m = e;
              s.l = q.l;
            }
          }
  }
  return { E, Z };
}
/** Da zona mais próxima para a mais distante. */
const porPerto = ([lo, la]) => {
  const d = (z) => Math.hypot((Math.max(REG[z][0] - lo, 0, lo - REG[z][2]) * 77) / 100, Math.max(REG[z][1] - la, 0, la - REG[z][3]));
  return Object.keys(REG).sort((a, b) => d(a) - d(b));
};
/** A pesquisa de um sítio: na zona do mapa, nas estações e nos destaques das outras zonas. Se nada começar pelo que foi escrito, procura
 *  também nas ruas das outras zonas. Com `outras`, procura só nessas. */
/** Sítios que muita gente procura por outro nome: o que está nos ficheiros e, a seguir, os nomes por que também se procura (sem acentos). */
const TAMBEM = [
  ["aeroporto francisco sa carneiro", "aeroporto do porto", "aeroporto porto", "aeroporto de pedras rubras"],
  ["aeroporto humberto delgado", "aeroporto de lisboa", "aeroporto lisboa", "aeroporto da portela"],
  ["aeroporto internacional da madeira", "aeroporto do funchal", "aeroporto funchal", "aeroporto de santa cruz"],
  ["estadio jose alvalade", "estadio de alvalade", "estadio do sporting", "estadio alvalade"],
  ["estadio da luz", "estadio do benfica"],
  ["estadio do dragao", "estadio do porto"],
  ["pico do arieiro", "pico do areeiro"],
  ["meo arena", "altice arena", "pavilhao atlantico"],
  ["ubbo", "dolce vita tejo"],
  ["almada forum", "forum almada"],
  ["instituto superior tecnico", "ist", "tecnico"],
  ["instituto universitario de lisboa", "iscte"],
];
const ESTACAO = /^(?:(?:estacao|gare|paragem)(?: (?:de|do|da) (?:metro|comboios?|autocarros?))?|metro|comboios?)(?: d[aeo]s?)? (?=.)/;
/** Procura um sítio. Se o nome não aparece tal como foi escrito, tenta o nome por que é conhecido, a estação e a rua sem o número da porta. */
async function procuraSitio(d) {
  const q = nc(d.q),
    outro = TAMBEM.find(([, ...L]) => L.some((n) => q === n || q.startsWith(n + " ") || (n.startsWith(q) && q.length > n.length * 0.6 && q.length > 5))),
    r = await procuraNome(d);
  const frente = async (texto, serve) => {
    const x = await procuraNome({ ...d, q: texto }),
      v = x.v.filter(serve),
      tem = new Set(v.map((s) => s.n + s.c));
    if (v.length) r.v = [...v, ...r.v.filter((s) => !tem.has(s.n + s.c))].slice(0, 9);
  };
  if (outro && !d.outras) await frente(outro[0], (s) => nc(s.n).startsWith(outro[0]));
  else if (ESTACAO.test(q)) await frente(q.replace(ESTACAO, ""), (s) => s.t === "metro" || s.t === "comboio" || s.t === "barco");
  const semPorta = q.replace(/ (?:n |no |numero )?\d{1,4}(?: [a-z])?(?=$| (?!de ))/, "");
  if (!r.v.length && semPorta !== q && semPorta.length > 3) return procuraNome({ ...d, q: semPorta });
  return r;
}
async function procuraNome({ q, c, outras = false }) {
  const Z = porPerto(c),
    diz = (v, mais) => ({ v: v.map(({ n, t, l, c }) => ({ n, t, l, c })), mais, zona: Z[0] });
  if (outras) {
    const r = await sitios(Z.slice(1));
    return diz(escolhe([r.E.filter((s) => reg(...s.c) !== Z[0]), ...r.Z.map((z) => z.L)], q, c), false);
  }
  const [r, D] = await Promise.all([sitios(Z.slice(0, 1)), nomesDe("destaques")]),
    v = escolhe([r.E, r.Z[0].L, D.L.filter((s) => s.z !== Z[0])], q, c),
    k = " " + palavras(q).join(" ");
  if (v.some((s) => s.k.startsWith(k))) return diz(v, true);
  const t = await sitios(Z);
  return diz(escolhe([t.E, ...t.Z.map((z) => z.L)], q, c), false);
}
const palavras = (q) =>
  nc(q)
    .split(" ")
    .filter(Boolean)
    .map((w, i, a) => (ABR[w] && i < a.length - 1 ? ABR[w] : w));
/** Os nove melhores resultados destas listas. */
function escolhe(listas, q, c) {
  const t = palavras(q);
  if (!t.length) return [];
  const T = t.map((w) => " " + w),
    junto = " " + t.join(" "),
    O = [];
  for (const L of listas)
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
    r.push(s);
    if (r.length === 9) break;
  }
  return r;
}
/** O nome do que está mais perto de um ponto do mapa. */
async function pertoDe({ c }) {
  const z = reg(...c),
    { E, Z } = await sitios(z ? [z] : []);
  let m = 400,
    b = null;
  const ve = (s) => {
    const d = reta(...c, ...s.c) + (s.t === "r" ? 0 : s.t === "z" ? 180 : 60);
    if (d < m) {
      m = d;
      b = s;
    }
  };
  for (const { g } of Z) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const s of g.get(quadra(c) + i * 1e5 + j) ?? []) ve(s);
  return b && { n: `Perto de ${b.n}`, l: b.l };
}
/* ---------- posições em direto: cada veículo encostado ao seu percurso ---------- */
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
    let k = -1;
    if (i < n - 1)
      for (const q of troco(W.S[o + i], W.S[o + i + 1])) {
        const u = g.at(-1);
        if (!u || u[0] !== q[0] || u[1] !== q[1]) g.push(q);
        // A paragem está no primeiro ponto do troço que sai dela, mesmo quando esse ponto já era o último do troço anterior
        if (k < 0) k = g.length - 1;
      }
    est.push(k < 0 ? g.length - 1 : k);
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
  // Nos metros o desenho entre duas estações começa no ponto da linha que lhe fica perto, e não na própria estação: acerta-se pela mais próxima
  for (let i = 0; i < n; i++) {
    const w = W.S[o + i],
      j = Math.min(est[i], g.length - 1),
      e = Math.hypot((W.lon[w] - lo0) * gr * RT * k - x[j], (W.lat[w] - la0) * gr * RT - y[j]);
    if (e < 25) continue;
    const m = encosta(c, W.lon[w], W.lat[w], null, i ? c.est[i - 1][1] : 0, i < n - 1 ? c.est[i + 1][1] : c.L);
    if (m && m[1] < e - 10) c.est[i][1] = Math.min(Math.max(m[0], i ? c.est[i - 1][1] : 0), i < n - 1 ? c.est[i + 1][1] : c.L);
  }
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
/** As viagens com o código que a empresa envia com a posição, em [parte, percurso, partida, tempos]. O código é um resumo de 24 bits e, de longe
 *  a longe, duas viagens têm o mesmo: só servem as da linha certa. */
function daViagem(e, cod, linha) {
  const r = [];
  for (const x of DIAS.get(HOJE)?.values() ?? []) {
    const L = x.cod.get(e * 16777216 + cod) ?? [];
    for (let i = 0; i < L.length; i += 3) if (linha === undefined || W.linhas[W.pl[L[i]]][1] === linha) r.push([x, L[i], L[i + 1], L[i + 2]]);
  }
  return r;
}
/** As empresas da base: metro, comboios e barcos. */
const DA_BASE = new Set(["ML", "MP", "CP", "FT", "TT"]);
/** Encosta cada posição ao percurso do veículo. Com `soBase`, deixa os autocarros para quando os horários da zona chegarem. */
function situa({ v: L, t, soBase }) {
  const novos = {},
    saida = [];
  for (const [id, emp, bruta, cod, sentido, lo, la, rumo, idade] of L) {
    if (soBase && !DA_BASE.has(emp)) continue;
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
    h.viagens = cod >= 0 ? daViagem(e, cod, emp === "CA" ? W.rotas[bruta] : bruta) : null;
    let p = h.viagens?.[0]?.[1] ?? null,
      m = null;
    // O nome da linha é o do horário. A Carris envia nas posições um número interno (199) e não o do autocarro (736): sem
    // correspondência, a linha fica sem número, para nunca aparecer o errado
    const linha = p !== null ? W.linhas[W.pl[p]][1] : emp === "CA" ? (W.rotas[bruta] ?? "") : bruta;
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
    if (muda || !DADOS.has(p)) {
      const c = caminho(p);
      if (!DADOS.has(p)) {
        DADOS.add(p);
        novos[deFora(p)] = { g: c.g, est: c.est, dest: W.nomes[W.pd[p]] };
      }
    }
    saida.push([id, emp, linha, deFora(p), q, m[0]]);
  }
  if (VISTOS.size > 6000) for (const [k, h] of VISTOS) if (t / 1000 - h.t > 900) VISTOS.delete(k);
  return { novos, v: saida };
}
const DADOS = new Set();
/** A que horas chega um veículo a cada paragem do seu percurso, em segundos desde 1970. `q` é a hora da última posição e `s` a distância a que
 *  estava. Aos tempos de viagem do horário oficial soma-se o avanço ou o atraso que o veículo levava. Sem o código da viagem, usa-se a que passa
 *  ali à hora mais próxima. Quem circula pelo horário (`partida`) chega à hora do horário. */
function horas({ veiculo, p, q, s, base, partida }) {
  const i = p - G * 1e6;
  if (!(i >= 0 && i < W.np)) return null;
  const S = caminho(i).est.map((x) => x[1]),
    n = S.length,
    t = q - base,
    h = VISTOS.get(veiculo);
  let V = (h?.viagens ?? []).filter((v) => v[1] === i);
  if (!V.length)
    for (const x of DIAS.get(HOJE)?.values() ?? []) {
      x.porP ??= new Map(x.viagens);
      for (const [a, k] of x.porP.get(i) ?? []) V.push([x, i, a, k]);
    }
  if (partida !== undefined) V = V.filter((v) => v[2] === partida - base);
  /** A hora a que o horário o põe à distância s. */
  const ali = ([x, , a, k]) => {
    let j = 0;
    while (j < n - 2 && S[j + 1] <= s) j++;
    const f = Math.min(1, Math.max(0, (s - S[j]) / (S[j + 1] - S[j] || 1)));
    return a + x.D[k + j] + f * (x.A[k + j + 1] - x.D[k + j]);
  };
  let m = null;
  for (const v of V) {
    const d = t - ali(v);
    // Ainda na primeira paragem, a viagem é a próxima a sair e não a que já saiu
    const custo = s < S[0] + 150 && d > 180 ? d * 3 : Math.abs(d);
    if (!m || custo < m.custo) m = { v, d, custo };
  }
  if (!m) return null;
  const [x, , a, k] = m.v,
    desvio = partida !== undefined || (s < S[0] + 150 && m.d < 0) ? 0 : m.d;
  return S.map((_, j) => base + a + x.A[k + j] + desvio);
}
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
        novos[deFora(p)] = { g: c.g, est: c.est, dest: W.nomes[W.pd[p]] };
      }
      // a hora de partida é a absoluta: à meia-noite, uma viagem a decorrer passa para o dia novo e continua a ser a mesma
      v.push([`h${W.emp[r.emp_[q]]}${p}-${base + a}`, W.emp[r.emp_[q]], W.linhas[r.pl[q]][1], deFora(p), T, S, base + a]);
    }
  }
  return { novos, v, G };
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
const linhas = () => Object.values(indice.partes).flatMap((p) => p.linhas.map(([e, l]) => [indice.emp[e], l]));
/** O desenho de uma linha: os percursos mais frequentes que, juntos, passam por todas as suas paragens. */
async function tracado({ emp, linha }) {
  const e = indice.emp.indexOf(emp);
  await garante(
    Object.keys(indice.partes).filter((z) => indice.partes[z].linhas.some((l) => l[0] === e && l[1] === linha)),
    HOJE,
  );
  const tem = new Set(),
    g = [];
  for (const p of W.daLinha.get(`${emp}|${linha}`) ?? []) {
    const S = W.S.slice(W.so[p], W.so[p + 1]),
      novas = S.filter((x) => !tem.has(x));
    if (g.length && novas.length < Math.max(2, S.length * 0.12)) continue;
    for (const x of novas) tem.add(x);
    g.push(caminho(p).g);
    if (g.length === 8) break;
  }
  return g;
}
const FAZ = {
  /** O primeiro pedido: o dia e onde estão as ruas. Abre o metro, os comboios e os barcos. */
  carrega: async (d) => {
    HOJE = d.dia;
    if (d.pasta) {
      PASTA = d.pasta;
      QUADRADOS = new Set(d.ruas);
    }
    await garante([], HOJE);
    doDia(HOJE);
    return { de: indice.de, dias: indice.dias, gerado: indice.gerado, conta: indice.conta, greves: indice.greves ?? [] };
  },
  /** Os autocarros e os elétricos de uma zona. */
  abre: async (d) => {
    await garante(d.zonas, HOJE);
    return true;
  },
  sitios: procuraSitio,
  perto: pertoDe,
  planeia,
  situa,
  horario: peloHorario,
  horas,
  partidas,
  linhas,
  tracado,
};
/** Os que não esperam pelos horários ou que tratam deles. */
const SOZINHOS = new Set(["carrega", "abre", "sitios", "perto", "planeia"]);
self.onmessage = async ({ data: d }) => {
  try {
    if (!SOZINHOS.has(d.f)) await garante([], HOJE);
    self.postMessage({ id: d.id, r: await FAZ[d.f](d) });
  } catch (e) {
    self.postMessage({ id: d.id, erro: String(e?.message || e) });
  }
};
