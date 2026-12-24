/**
 * O caminho entre dois pontos com as redes de uma região: que linha apanhar, onde mudar (no máximo uma vez) e onde
 * sair (com uma ou duas mudanças, quando é preciso), com os minutos de cada troço tirados do horário publicado (uma
 * viagem de cada percurso no dia de referência).
 *
 * Os troços a pé são uma estimativa: a distância em linha reta, com uma folga de 25% para as ruas, a 4,7 km/h.
 * Não se conta o tempo de espera (o site não mostra as próximas partidas); para escolher entre caminhos, as linhas
 * com poucas viagens no dia pesam mais, e cada mudança também.
 */
import { METROS_POR_UNIDADE, type Percurso } from "@/lib/transportesTipos";

const METROS_POR_MINUTO = 78;
const FOLGA_RUAS = 1.25;
const RAIO_INICIO = 1000; // metros até à primeira paragem (e da última ao destino)
const RAIO_INICIO_LARGO = 1800;
const RAIO_MUDANCA = 350;
const PESO_MUDANCA = 4; // minutos
const SO_A_PE = 30; // minutos: até aqui, mostra-se também o caminho a pé

export interface Ponto { x: number; y: number }

export interface RedeParaPlanear {
  X: Float32Array;
  Y: Float32Array;
  percursos: Percurso[];
}

export interface Grafo {
  n: number;
  X: Float32Array;
  Y: Float32Array;
  /** rede e índice na rede de cada paragem */
  rede: Uint8Array;
  local: Int32Array;
  pSeq: Int32Array[];
  pMin: Int32Array[];
  pLinha: string[];
  pRede: number[];
  pViagens: number[];
  /** Os percursos que passam em cada paragem (em CSR: inicio[i]..inicio[i+1]) */
  inicio: Int32Array;
  pp: Int32Array;
  pos: Int32Array;
  celula: number;
  grelha: Map<number, number[]>;
}

export type Troco =
  | { tipo: "pe"; de: Ponto; para: Ponto; deParagem: number; paraParagem: number; metros: number; minutos: number }
  | { tipo: "linha"; rede: number; linha: string; percurso: number; embarque: number; saida: number; minutos: number; paragens: number; viagens: number };

export interface Opcao {
  trocos: Troco[];
  /** Para ordenar: os minutos, mais o peso das mudanças e das linhas com poucas viagens */
  custo: number;
  minutos: number;
  aPe: number;
  mudancas: number;
  chave: string;
}

const chaveCelula = (cx: number, cy: number) => cx * 100003 + cy;
const seqEm = (g: Grafo, p: number, i: number) => g.pSeq[p][i];

export function criarGrafo(redes: RedeParaPlanear[]): Grafo {
  const n = redes.reduce((s, r) => s + r.X.length, 0);
  const X = new Float32Array(n), Y = new Float32Array(n), rede = new Uint8Array(n), local = new Int32Array(n);
  const deslocamento: number[] = [];
  let k = 0;
  redes.forEach((r, ri) => {
    deslocamento.push(k);
    for (let i = 0; i < r.X.length; i++, k++) { X[k] = r.X[i]; Y[k] = r.Y[i]; rede[k] = ri; local[k] = i; }
  });
  const pSeq: Int32Array[] = [], pMin: Int32Array[] = [], pLinha: string[] = [], pRede: number[] = [], pViagens: number[] = [];
  const conta = new Int32Array(n + 1);
  redes.forEach((r, ri) => {
    for (const [linha, viagens, paragens, minutos] of r.percursos) {
      if (paragens.length < 2 || paragens.length !== minutos.length) continue;
      const seq = Int32Array.from(paragens, (i) => i + deslocamento[ri]);
      pSeq.push(seq); pMin.push(Int32Array.from(minutos)); pLinha.push(linha); pRede.push(ri); pViagens.push(viagens);
      for (const s of seq) conta[s + 1]++;
    }
  });
  for (let i = 0; i < n; i++) conta[i + 1] += conta[i];
  const inicio = conta.slice();
  const pp = new Int32Array(conta[n]), pos = new Int32Array(conta[n]), cursor = conta.slice(0, n);
  pSeq.forEach((seq, p) => seq.forEach((s, i) => { const c = cursor[s]++; pp[c] = p; pos[c] = i; }));
  const celula = 300 / METROS_POR_UNIDADE;
  const grelha = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    if (inicio[i + 1] === inicio[i]) continue; // paragens sem percursos nesse dia
    const c = chaveCelula(Math.floor(X[i] / celula), Math.floor(Y[i] / celula));
    const l = grelha.get(c);
    if (l) l.push(i); else grelha.set(c, [i]);
  }
  return { n, X, Y, rede, local, pSeq, pMin, pLinha, pRede, pViagens, inicio, pp, pos, celula, grelha };
}

const metrosEntre = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by) * METROS_POR_UNIDADE;
export const minutosAPe = (metros: number) => (metros < 1 ? 0 : Math.max(1, Math.round((metros * FOLGA_RUAS) / METROS_POR_MINUTO)));

/** As paragens (com percursos) a menos de `raio` metros de um ponto. */
export function perto(g: Grafo, x: number, y: number, raio: number): { i: number; metros: number }[] {
  const r = raio / METROS_POR_UNIDADE, c0 = Math.floor((x - r) / g.celula), c1 = Math.floor((x + r) / g.celula);
  const l0 = Math.floor((y - r) / g.celula), l1 = Math.floor((y + r) / g.celula);
  const saida: { i: number; metros: number }[] = [];
  for (let cx = c0; cx <= c1; cx++) for (let cy = l0; cy <= l1; cy++) {
    for (const i of g.grelha.get(chaveCelula(cx, cy)) ?? []) {
      const m = metrosEntre(x, y, g.X[i], g.Y[i]);
      if (m <= raio) saida.push({ i, metros: m });
    }
  }
  return saida;
}

/** Peso das linhas com poucas viagens (só para escolher entre caminhos; não aparece nos minutos). */
const espera = (g: Grafo, p: number) => Math.min(25, 480 / Math.max(1, g.pViagens[p]));

export function planear(g: Grafo, o: Ponto, d: Ponto): Opcao[] {
  const opcoes: Opcao[] = [];
  const direto = metrosEntre(o.x, o.y, d.x, d.y);
  const soAPe: Opcao | null = minutosAPe(direto) <= SO_A_PE
    ? { trocos: [{ tipo: "pe", de: o, para: d, deParagem: -1, paraParagem: -1, metros: direto, minutos: minutosAPe(direto) }], custo: minutosAPe(direto), minutos: minutosAPe(direto), aPe: minutosAPe(direto), mudancas: 0, chave: "pe" }
    : null;
  if (direto < 350) return soAPe ? [soAPe] : [];

  let O = perto(g, o.x, o.y, RAIO_INICIO), D = perto(g, d.x, d.y, RAIO_INICIO);
  if (O.length < 3) O = perto(g, o.x, o.y, RAIO_INICIO_LARGO);
  if (D.length < 3) D = perto(g, d.x, d.y, RAIO_INICIO_LARGO);
  if (!O.length || !D.length) return soAPe ? [soAPe] : [];

  // A: o melhor custo para chegar a cada paragem com uma viagem (a pé até à paragem de embarque + a viagem)
  const n = g.n;
  const A = new Float64Array(n).fill(Infinity);
  const aP = new Int32Array(n).fill(-1), aI = new Int32Array(n), aJ = new Int32Array(n), aO = new Int32Array(n);
  const tocadas: number[] = [];
  for (const { i: s, metros } of O) {
    const pe = minutosAPe(metros);
    for (let k = g.inicio[s]; k < g.inicio[s + 1]; k++) {
      const p = g.pp[k], i = g.pos[k], seq = g.pSeq[p], min = g.pMin[p];
      const base = pe + espera(g, p) - min[i];
      for (let j = i + 1; j < seq.length; j++) {
        const x = seq[j], t = base + min[j];
        if (x === s || t >= A[x]) continue;
        if (A[x] === Infinity) tocadas.push(x);
        A[x] = t; aP[x] = p; aI[x] = i; aJ[x] = j; aO[x] = s;
      }
    }
  }
  // B: o melhor custo de cada paragem até ao destino com uma viagem (a viagem + a pé desde a paragem de saída)
  const B = new Float64Array(n).fill(Infinity);
  const bP = new Int32Array(n).fill(-1), bI = new Int32Array(n), bJ = new Int32Array(n), bD = new Int32Array(n);
  for (const { i: s, metros } of D) {
    const pe = minutosAPe(metros);
    for (let k = g.inicio[s]; k < g.inicio[s + 1]; k++) {
      const p = g.pp[k], j = g.pos[k], seq = g.pSeq[p], min = g.pMin[p];
      const base = pe + espera(g, p) + min[j];
      for (let i = 0; i < j; i++) {
        const y = seq[i], t = base - min[i];
        if (y === s || t >= B[y]) continue;
        B[y] = t; bP[y] = p; bI[y] = i; bJ[y] = j; bD[y] = s;
      }
    }
  }

  const linhaDe = (p: number) => `${g.pRede[p]}:${g.pLinha[p]}`;
  const melhores = new Map<string, { custo: number; montar: () => Troco[] }>();
  const guardar = (chave: string, custo: number, montar: () => Troco[]) => {
    const a = melhores.get(chave);
    if (!a || custo < a.custo) melhores.set(chave, { custo, montar });
  };
  const troPe = (deP: number, paraP: number, de: Ponto, para: Ponto): Troco => {
    const metros = metrosEntre(de.x, de.y, para.x, para.y);
    return { tipo: "pe", de, para, deParagem: deP, paraParagem: paraP, metros, minutos: minutosAPe(metros) };
  };
  const troLinha = (p: number, i: number, j: number): Troco => ({
    tipo: "linha", rede: g.pRede[p], linha: g.pLinha[p], percurso: p, embarque: i, saida: j,
    minutos: g.pMin[p][j] - g.pMin[p][i], paragens: j - i, viagens: g.pViagens[p],
  });
  const ponto = (i: number): Ponto => ({ x: g.X[i], y: g.Y[i] });
  const peD = new Map(D.map(({ i, metros }) => [i, metros]));

  // Sem mudanças
  for (const [s, metros] of peD) {
    if (A[s] === Infinity) continue;
    const p = aP[s], i = aI[s], j = aJ[s], o0 = aO[s];
    guardar(linhaDe(p), A[s] + minutosAPe(metros), () => [troPe(-1, o0, o, ponto(o0)), troLinha(p, i, j), troPe(s, -1, ponto(s), d)]);
  }
  // Com uma mudança (a pé até outra paragem perto, ou na mesma)
  for (const x of tocadas) {
    const ax = A[x];
    for (const { i: y, metros } of perto(g, g.X[x], g.Y[x], RAIO_MUDANCA)) {
      if (B[y] === Infinity) continue;
      const p1 = aP[x], p2 = bP[y];
      const l1 = linhaDe(p1), l2 = linhaDe(p2);
      if (l1 === l2) continue;
      const custo = ax + minutosAPe(metros) + PESO_MUDANCA + B[y];
      const chave = `${l1}>${l2}`;
      const a = melhores.get(chave);
      if (a && a.custo <= custo) continue;
      const i1 = aI[x], j1 = aJ[x], o0 = aO[x], i2 = bI[y], j2 = bJ[y], d0 = bD[y];
      guardar(chave, custo, () => [
        troPe(-1, o0, o, ponto(o0)), troLinha(p1, i1, j1), troPe(x, y, ponto(x), ponto(y)), troLinha(p2, i2, j2), troPe(d0, -1, ponto(d0), d),
      ]);
    }
  }

  // Com duas mudanças: só quando é bem melhor (ou não há outro caminho). Uma viagem no meio, entre as paragens a
  // que se chega com uma viagem desde a origem e as de onde se chega com uma viagem ao destino.
  const melhorAte1 = Math.min(Infinity, ...[...melhores.values()].map((m) => m.custo));
  const C = new Float64Array(n).fill(Infinity), cX = new Int32Array(n).fill(-1);
  const marcadas: number[] = [];
  for (const x of tocadas) {
    for (const { i: y, metros } of perto(g, g.X[x], g.Y[x], RAIO_MUDANCA)) {
      const c = A[x] + minutosAPe(metros) + PESO_MUDANCA;
      if (c >= C[y] || c >= melhorAte1) continue;
      if (C[y] === Infinity) marcadas.push(y);
      C[y] = c; cX[y] = x;
    }
  }
  if (marcadas.length) {
    const M = new Float64Array(n).fill(Infinity), mP = new Int32Array(n), mI = new Int32Array(n), mJ = new Int32Array(n);
    const chegadas: number[] = [];
    const percursosMarcados = new Set<number>();
    for (const y of marcadas) for (let k = g.inicio[y]; k < g.inicio[y + 1]; k++) percursosMarcados.add(g.pp[k]);
    for (const p of percursosMarcados) {
      const seq = g.pSeq[p], min = g.pMin[p];
      let melhor = Infinity, i0 = -1;
      for (let j = 0; j < seq.length; j++) {
        const s = seq[j];
        if (i0 >= 0) {
          const t = melhor + min[j];
          if (t < M[s] && linhaDe(p) !== linhaDe(aP[cX[seq[i0]]])) {
            if (M[s] === Infinity) chegadas.push(s);
            M[s] = t; mP[s] = p; mI[s] = i0; mJ[s] = j;
          }
        }
        if (C[s] < Infinity) {
          const b = C[s] + espera(g, p) - min[j];
          if (b < melhor) { melhor = b; i0 = j; }
        }
      }
    }
    for (const z of chegadas) {
      for (const { i: w, metros } of perto(g, g.X[z], g.Y[z], RAIO_MUDANCA)) {
        if (B[w] === Infinity) continue;
        const pm = mP[z], y = seqEm(g, pm, mI[z]), x = cX[y], p1 = aP[x], p3 = bP[w];
        const l1 = linhaDe(p1), l2 = linhaDe(pm), l3 = linhaDe(p3);
        if (l2 === l3 || l1 === l3) continue;
        const custo = M[z] + minutosAPe(metros) + PESO_MUDANCA + B[w];
        if (custo > melhorAte1 - 8) continue;
        const chave = `${l1}>${l2}>${l3}`;
        const a = melhores.get(chave);
        if (a && a.custo <= custo) continue;
        const i1 = aI[x], j1 = aJ[x], o0 = aO[x], i2 = mI[z], j2 = mJ[z], i3 = bI[w], j3 = bJ[w], d0 = bD[w];
        guardar(chave, custo, () => [
          troPe(-1, o0, o, ponto(o0)), troLinha(p1, i1, j1), troPe(x, y, ponto(x), ponto(y)), troLinha(pm, i2, j2),
          troPe(z, w, ponto(z), ponto(w)), troLinha(p3, i3, j3), troPe(d0, -1, ponto(d0), d),
        ]);
      }
    }
  }

  const candidatos = [...melhores.entries()].sort((a, b) => a[1].custo - b[1].custo);
  if (!candidatos.length) return soAPe ? [soAPe] : [];
  const melhor = candidatos[0][1].custo;
  const escolhidos: [string, { custo: number; montar: () => Troco[] }][] = [];
  const semMudanca = candidatos.find(([c]) => !c.includes(">"));
  if (semMudanca && semMudanca[1].custo <= melhor + 12) escolhidos.push(semMudanca);
  for (const c of candidatos) {
    if (escolhidos.length >= 3) break;
    if (c[1].custo > melhor + 25 || escolhidos.includes(c)) continue;
    // Não repetir a mesma primeira linha com outra segunda quase igual
    const primeira = c[0].split(">")[0];
    if (escolhidos.filter(([k]) => k.split(">")[0] === primeira).length >= 2) continue;
    escolhidos.push(c);
  }
  for (const [chave, { custo, montar }] of escolhidos) {
    const trocos = montar().filter((t) => t.tipo !== "pe" || t.metros >= 1);
    const minutos = trocos.reduce((s, t) => s + t.minutos, 0);
    opcoes.push({ trocos, custo, minutos, aPe: trocos.reduce((s, t) => s + (t.tipo === "pe" ? t.minutos : 0), 0), mudancas: trocos.filter((t) => t.tipo === "linha").length - 1, chave });
  }
  // Escolhidos pelo custo (as linhas com poucas viagens e as mudanças pesam), mostrados do mais rápido para o mais lento
  opcoes.sort((a, b) => a.minutos - b.minutos || a.mudancas - b.mudancas || a.custo - b.custo);
  if (soAPe && soAPe.minutos <= opcoes[0].minutos + 5) opcoes.unshift(soAPe);
  else if (soAPe && soAPe.minutos <= SO_A_PE) opcoes.push(soAPe);
  return opcoes.slice(0, 4);
}

/* ---- Até onde se chega (Alcance.tsx) ------------------------------------------------------------ */

const METROS_A_PE = METROS_POR_MINUTO / FOLGA_RUAS; // em linha reta, por minuto
const SERVICO = 16 * 60; // minutos de serviço por dia, para o intervalo médio entre viagens
const METROS_NO_FIM = 900; // a pé depois da última paragem, no máximo

export interface Chegadas {
  /** Os minutos até cada paragem (Infinity: não se chega) */
  t: Float32Array;
  /** O caminho para lá chegar, aos bocados: x0, y0, minutos à saída, x1, y1, minutos à chegada */
  trocos: Float32Array;
  /** O percurso de cada troço (-1: a pé) */
  via: Int32Array;
  /** Os minutos até um ponto qualquer, a pé desde a origem ou desde a paragem mais em conta */
  ate: (x: number, y: number) => number;
}

/** O raio que ainda se anda a pé com os minutos que sobram, nas unidades do mapa. */
export const raioAPe = (minutos: number, daOrigem = false) => Math.max(0, daOrigem ? minutos * METROS_A_PE : Math.min(minutos * METROS_A_PE, METROS_NO_FIM)) / METROS_POR_UNIDADE;

/** O tempo mais curto a todas as paragens, com até duas mudanças: a pé, a espera média (metade do intervalo entre viagens) e a viagem. */
export function chegadas(g: Grafo, o: Ponto, max: number): Chegadas {
  const n = g.n, t = new Float32Array(n).fill(Infinity), de = new Int32Array(n).fill(-1), sai = new Float32Array(n), via = new Int32Array(n).fill(-1);
  let novas: number[] = [];
  for (const { i, metros } of perto(g, o.x, o.y, RAIO_INICIO_LARGO)) { t[i] = metros / METROS_A_PE; novas.push(i); }
  for (let volta = 0; volta < 3 && novas.length; volta++) {
    const antes = t.slice(), linhas = new Set<number>(), melhoradas = new Set<number>();
    for (const s of novas) for (let k = g.inicio[s]; k < g.inicio[s + 1]; k++) linhas.add(g.pp[k]);
    for (const p of linhas) {
      const seq = g.pSeq[p], min = g.pMin[p], espera = SERVICO / Math.max(1, g.pViagens[p]) / 2;
      let base = Infinity;
      for (let j = 0; j < seq.length; j++) {
        const s = seq[j], v = base + min[j];
        if (v < t[s] - 0.01 && v <= max) { t[s] = v; de[s] = seq[j - 1]; sai[s] = base + min[j - 1]; via[s] = p; melhoradas.add(s); }
        const aqui = antes[s] + espera - min[j];
        if (aqui < base) base = aqui;
      }
    }
    novas = [...melhoradas];
    for (const s of [...melhoradas]) for (const { i, metros } of perto(g, g.X[s], g.Y[s], RAIO_MUDANCA)) {
      const v = t[s] + metros / METROS_A_PE;
      if (v < t[i] - 0.01 && v <= max) { t[i] = v; de[i] = s; sai[i] = t[s]; via[i] = -1; novas.push(i); }
    }
  }
  const trocos: number[] = [], vias: number[] = [];
  for (let i = 0; i < n; i++) if (t[i] <= max) { vias.push(via[i]); if (de[i] < 0) trocos.push(o.x, o.y, 0, g.X[i], g.Y[i], t[i]); else trocos.push(g.X[de[i]], g.Y[de[i]], sai[i], g.X[i], g.Y[i], t[i]); }
  const ate = (x: number, y: number) => {
    let m = metrosEntre(o.x, o.y, x, y) / METROS_A_PE;
    for (const { i, metros } of perto(g, x, y, METROS_NO_FIM)) m = Math.min(m, t[i] + metros / METROS_A_PE);
    return m;
  };
  return { t, trocos: Float32Array.from(trocos), via: Int32Array.from(vias), ate };
}
