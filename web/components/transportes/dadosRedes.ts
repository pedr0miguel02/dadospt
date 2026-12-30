/** Carrega as redes do mapa e prepara-as para desenhar: traçados em Path2D, caixas, caminhos entre estações e horários. */
import {
  descodificarTraco,
  type ClasseEstrada, type Estrada, type Horario, type HorarioComboios, type HorarioMetro, type MapaEstradas, type MapaFerrovia, type MapaPais, type Percurso, type PracaMapa, type RadarMapa, type RedeMetro, type TrocoPortagem,
} from "@/lib/transportesTipos";

export interface Caixa { x0: number; y0: number; x1: number; y1: number }
export interface Traco extends Caixa { p: Float32Array; d: Path2D; comp: number }
export interface Via { e: Estrada; i: number; geral: Traco[]; geralFalta: Traco[]; detalhe: Traco[] | null; detalheFalta: Traco[] | null }

const PASTA = "/dados/transportes";
const pedidos = new Map<string, Promise<unknown>>();
/** Cada ficheiro pede-se uma vez; se falhar, pode voltar a pedir-se. */
export function pedir<T>(nome: string): Promise<T> {
  let p = pedidos.get(nome) as Promise<T> | undefined;
  if (!p) {
    p = fetch(`${PASTA}/${nome}.json`).then((r) => { if (!r.ok) throw new Error(`${nome}: ${r.status}`); return r.json() as Promise<T>; });
    p.catch(() => pedidos.delete(nome));
    pedidos.set(nome, p);
  }
  return p;
}

function caminho(p: Float32Array, fechado = false, d = new Path2D()): Path2D {
  d.moveTo(p[0], p[1]);
  for (let k = 2; k < p.length; k += 2) d.lineTo(p[k], p[k + 1]);
  if (fechado) d.closePath();
  return d;
}
export function comprimento(p: Float32Array): number {
  let s = 0;
  for (let k = 2; k < p.length; k += 2) s += Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]);
  return s;
}
export function fazerTraco(p: Float32Array): Traco {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let k = 0; k < p.length; k += 2) { x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); y0 = Math.min(y0, p[k + 1]); y1 = Math.max(y1, p[k + 1]); }
  return { p, d: caminho(p), comp: comprimento(p), x0, y0, x1, y1 };
}
const tracos = (ts: string[]) => ts.map((t) => fazerTraco(descodificarTraco(t)));

/** Uma viagem de um dia: o percurso, a partida em minutos e o número do comboio. */
export interface Viagem { rede: number; p: number; t0: number; t1: number; numero: string }
export interface Paragens { seq: number[]; tempos: number[]; tipo: number }
export interface Rede {
  chave: string;
  nome: string;
  estacoes: [string, number, number][];
  percursos: Paragens[];
  horario: Horario | null;
  ate: string;
  /** O traçado entre duas paragens seguidas de uma linha, já no sentido da viagem. */
  entre: (tipo: number, a: number, b: number) => { p: Float32Array; ac: Float32Array };
}

export interface Portagem { i: number; estrada: string; nome: string; km: number; taxas: number[] | null; traco: Traco | null }
export interface Dados {
  pais: MapaPais;
  terra: Path2D; espanha: Path2D; limites: Path2D;
  vias: Via[];
  /** As estradas inteiras, com o desenho dos troços que têm outro número e das ligações */
  percursos: { p: Percurso; outros: Traco[]; ligacoes: Traco[]; detalhe: [Traco[], Traco[]] | null }[];
  /** Todas as estradas de um tipo num só desenho, para o mapa afastado. */
  juntas: Record<ClasseEstrada, Path2D>;
  ilhas: { larga: Path2D; outra: Path2D };
  portagens: Portagem[];
  desenhoPortagens: Path2D;
  radares: RadarMapa[];
  pracas: PracaMapa[];
  linhas: { nome: string; km: number; estacoes: number[]; caixa: Caixa; tracos: Traco[]; passageiros: boolean }[];
  ferrovia: MapaFerrovia;
  trocos: Traco[];
  metros: RedeMetro[];
  linhasMetro: { rede: number; i: number; tracos: Traco[] }[];
}

const unir = (ts: Traco[]) => { const d = new Path2D(); for (const t of ts) d.addPath(t.d); return d; };

export async function carregarMapa(): Promise<Dados> {
  const [pais, est, fer, metros] = await Promise.all([pedir<MapaPais>("mapa"), pedir<MapaEstradas>("estradas"), pedir<MapaFerrovia>("ferrovia"), pedir<RedeMetro[]>("metro")]);
  const fechar = (ts: string[]) => { const d = new Path2D(); for (const t of ts) caminho(descodificarTraco(t), true, d); return d; };
  const vias: Via[] = est.estradas.map((e, i) => ({ e, i, geral: tracos(est.geral[i][0]), geralFalta: tracos(est.geral[i][1]), detalhe: null, detalheFalta: null }));
  const juntas = Object.fromEntries((["A", "IP", "IC", "EN", "ER"] as const).map((c) => [c, unir(vias.filter((v) => v.e.c === c).flatMap((v) => v.geral))])) as Record<ClasseEstrada, Path2D>;
  const portagens = est.portagens.map(([estrada, nome, km, taxas, t]: TrocoPortagem, i) => ({ i, estrada, nome, km, taxas, traco: t ? fazerTraco(descodificarTraco(t)) : null }));
  const trocos = fer.trocos.map((t) => fazerTraco(descodificarTraco(t[4])));
  // Os troços por onde passam comboios de passageiros, para distinguir as linhas só de mercadorias
  const usados = new Set(Object.values(fer.caminhos).flat());
  return {
    pais, terra: fechar(pais.terra), espanha: fechar(pais.espanha), limites: unir(tracos(pais.limites)),
    vias, juntas, percursos: est.percursos.map((p) => ({ p, outros: tracos(p.o[0]), ligacoes: tracos(p.o[1]), detalhe: null })),
    ilhas: { larga: unir(tracos(est.ilhas.larga)), outra: unir(tracos(est.ilhas.outra)) },
    portagens, desenhoPortagens: unir(portagens.flatMap((p) => (p.traco ? [p.traco] : []))),
    radares: est.radares, pracas: est.pracas,
    linhas: fer.linhas.map(([nome, km, estacoes, b], k) => { const js = fer.trocos.flatMap((t, j) => (t[2] === k ? [j] : [])); return { nome, km, estacoes, caixa: { x0: b[0], y0: b[1], x1: b[2], y1: b[3] }, tracos: js.map((j) => trocos[j]), passageiros: js.some((j) => usados.has(j)) }; }),
    ferrovia: fer, trocos, metros,
    linhasMetro: metros.flatMap((m, rede) => m.linhas.map((l, i) => ({ rede, i, tracos: tracos(l.t) }))),
  };
}

/** O traçado com pormenor das estradas, pedido quando o mapa se aproxima. */
export async function carregarDetalhe(d: Dados): Promise<void> {
  const { detalhe, percursos } = await pedir<{ detalhe: [string[], string[]][]; percursos: [string[], string[]][] }>("estradas-detalhe");
  d.percursos.forEach((x, i) => { x.detalhe ??= [tracos(percursos[i][0]), tracos(percursos[i][1])]; });
  d.vias.forEach((v, i) => { v.detalhe ??= tracos(detalhe[i][0]); v.detalheFalta ??= tracos(detalhe[i][1]); });
}

const acumular = (p: Float32Array) => { const ac = new Float32Array(p.length / 2); for (let k = 1; k < ac.length; k++) ac[k] = ac[k - 1] + Math.hypot(p[2 * k] - p[2 * k - 2], p[2 * k + 1] - p[2 * k - 1]); return ac; };

export function redeComboios(d: Dados, h: HorarioComboios): Rede {
  const f = d.ferrovia, no = (i: number) => f.nos[i] ?? i, feito = new Map<string, { p: Float32Array; ac: Float32Array }>();
  const entre = (_: number, a: number, b: number) => {
    const chave = `${a}-${b}`;
    let r = feito.get(chave);
    if (r) return r;
    const ida = a < b, js = f.caminhos[ida ? chave : `${b}-${a}`], ea = f.estacoes[a], eb = f.estacoes[b], pts: number[] = [];
    if (js) {
      let aqui = no(Math.min(a, b));
      for (const j of js) {
        const [n0, n1] = f.trocos[j], p = d.trocos[j].p, certo = n0 === aqui;
        for (let k = 0; k < p.length; k += 2) { const q = certo ? k : p.length - 2 - k; pts.push(p[q], p[q + 1]); }
        aqui = certo ? n1 : n0;
      }
    } else pts.push(ea[1], ea[2], eb[1], eb[2]);
    if (js && !ida) { const v: number[] = []; for (let k = pts.length - 2; k >= 0; k -= 2) v.push(pts[k], pts[k + 1]); pts.length = 0; pts.push(...v); }
    const p = Float32Array.from(pts);
    r = { p, ac: acumular(p) };
    feito.set(chave, r);
    return r;
  };
  return { chave: "comboios", nome: "Comboios", estacoes: f.estacoes, percursos: h.percursos.map(([tipo, seq, tempos]) => ({ tipo, seq, tempos })), horario: h, ate: Object.values(h.ate).sort()[0], entre };
}

export function redeMetro(d: Dados, rede: number, h: HorarioMetro): Rede {
  const m = d.metros[rede], feito = new Map<string, { p: Float32Array; ac: Float32Array }>(), da = d.linhasMetro.filter((l) => l.rede === rede);
  const entre = (tipo: number, a: number, b: number) => {
    const chave = `${tipo}:${a}-${b}`;
    let r = feito.get(chave);
    if (r) return r;
    const [, ax, ay] = m.estacoes[a], [, bx, by] = m.estacoes[b];
    const ts = (da[tipo]?.tracos ?? []).map((t) => t.p);
    // O sítio de um traçado mais perto de um ponto: 3,25 é um quarto do caminho entre o 3.º e o 4.º ponto (a contar do zero)
    const perto = (p: Float32Array, x: number, y: number): [number, number] => {
      let i = 0, d = Infinity;
      for (let k = 0; 2 * k + 3 < p.length; k++) { const x0 = p[2 * k], y0 = p[2 * k + 1], dx = p[2 * k + 2] - x0, dy = p[2 * k + 3] - y0, l2 = dx * dx + dy * dy, f = l2 ? Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l2)) : 0, u = (x0 + f * dx - x) ** 2 + (y0 + f * dy - y) ** 2; if (u < d) { d = u; i = k + f; } }
      return [i, d];
    };
    // O bocado de um traçado entre dois sítios, no sentido da viagem
    const bocado = (p: Float32Array, i: number, j: number): number[] => {
      const em = (q: number) => { const k = Math.min(Math.floor(q), p.length / 2 - 1), f = q - k, m = Math.min(k + 1, p.length / 2 - 1); return [p[2 * k] + (p[2 * m] - p[2 * k]) * f, p[2 * k + 1] + (p[2 * m + 1] - p[2 * k + 1]) * f]; }, o = em(i);
      if (i <= j) for (let k = Math.floor(i) + 1; k < j; k++) o.push(p[2 * k], p[2 * k + 1]); else for (let k = Math.ceil(i) - 1; k > j; k--) o.push(p[2 * k], p[2 * k + 1]);
      return [...o, ...em(j)];
    };
    let melhor: Float32Array | null = null, erro = 900;
    for (const p of ts) { const [i, u] = perto(p, ax, ay), [j, w] = perto(p, bx, by); if (u + w < erro && i !== j) { erro = u + w; melhor = Float32Array.from(bocado(p, i, j)); } }
    // Num ramal desenhado à parte, a viagem passa de um traçado para o outro onde os dois se tocam
    if (!melhor) for (const p of ts) for (const q of ts) {
      if (p === q) continue;
      const [i, u] = perto(p, ax, ay), [j, w] = perto(q, bx, by);
      if (u + w >= erro) continue;
      for (const [r1, s1, dePparaQ] of [[p, q, true], [q, p, false]] as [Float32Array, Float32Array, boolean][]) for (const ponta of [0, s1.length / 2 - 1]) {
        const [k, d] = perto(r1, s1[2 * ponta], s1[2 * ponta + 1]);
        if (u + w + d >= erro) continue;
        erro = u + w + d;
        melhor = Float32Array.from(dePparaQ ? [...bocado(p, i, k), ...bocado(q, ponta, j)] : [...bocado(p, i, ponta), ...bocado(q, k, j)]);
      }
    }
    const p = melhor ?? Float32Array.of(ax, ay, bx, by);
    r = { p, ac: acumular(p) };
    feito.set(chave, r);
    return r;
  };
  return { chave: m.chave, nome: m.nome, estacoes: m.estacoes, percursos: h.percursos.map(([tipo, seq, tempos]) => ({ tipo, seq, tempos })), horario: h, ate: h.ate, entre };
}

const temDia = (m: string, k: number) => ((BigInt(`0x${m}`) >> BigInt(k)) & 1n) === 1n;
export const diaDe = (h: Horario, iso: string) => Math.round((Date.parse(`${iso}T12:00:00Z`) - Date.parse(`${h.de}T12:00:00Z`)) / 864e5);

/** As viagens de uma rede num dia, com as da véspera que passam da meia-noite, por ordem de partida. */
export function viagensDoDia(r: Rede, indice: number, iso: string): Viagem[] {
  const h = r.horario;
  if (!h) return [];
  const k = diaDe(h, iso), comNumero = r.chave === "comboios", passo = comNumero ? 3 : 2, saida: Viagem[] = [];
  const hoje = h.mascaras.map((m) => k >= 0 && k < h.dias && temDia(m, k)), ontem = h.mascaras.map((m) => k >= 1 && k <= h.dias && temDia(m, k - 1));
  h.percursos.forEach(([, , tempos, plano], p) => {
    const dura = tempos[tempos.length - 1] / 2;
    for (let i = 0; i < plano.length; i += passo) {
      const t0 = (plano[i] as number) / 2, m = plano[i + 1] as number, numero = comNumero ? String(plano[i + 2]) : "";
      if (hoje[m] && t0 < 1440) saida.push({ rede: indice, p, t0, t1: t0 + dura, numero });
      if (ontem[m] && t0 + dura > 1440) saida.push({ rede: indice, p, t0: t0 - 1440, t1: t0 + dura - 1440, numero });
    }
  });
  return saida.sort((a, b) => a.t0 - b.t0);
}

/** As horas de cada paragem de uma viagem: [chegada, partida] em minutos do dia. */
export function horas(r: Rede, v: Viagem): [number, number][] {
  const { seq, tempos } = r.percursos[v.p];
  return seq.map((_, i) => (i === 0 ? [v.t0, v.t0] : i === seq.length - 1 ? [v.t0 + tempos[2 * i - 2] / 2, v.t0 + tempos[2 * i - 2] / 2] : [v.t0 + tempos[2 * i - 2] / 2, v.t0 + tempos[2 * i - 1] / 2]));
}

export interface Lugar { x: number; y: number; de: number; para: number; u: number; parado: boolean; dx: number; dy: number }
/** Onde está a viagem a esta hora, segundo o horário: na estação ou no caminho, com arranque e travagem suaves. */
export function posicao(r: Rede, v: Viagem, m: number): Lugar | null {
  if (m < v.t0 || m > v.t1) return null;
  const { seq, tempos, tipo } = r.percursos[v.p], t = (m - v.t0) * 2, n = seq.length;
  let lo = 0, hi = n - 2;
  while (lo < hi) { const meio = (lo + hi) >> 1; if (tempos[2 * meio] < t) lo = meio + 1; else hi = meio; }
  // «lo» é o troço entre a paragem lo e a lo+1: parte em sai, chega em tempos[2*lo]
  const sai = lo === 0 ? 0 : tempos[2 * lo - 1], chega = tempos[2 * lo], a = seq[lo], b = seq[lo + 1];
  const parado = t < sai, dura = Math.max(1, chega - sai), w = parado ? 0 : Math.min(1, (t - sai) / dura), u = w * w * (3 - 2 * w) * 0.35 + w * 0.65;
  const { p, ac } = r.entre(tipo, a, b), alvo = u * ac[ac.length - 1];
  let i = 0, j = ac.length - 1;
  while (i + 1 < j) { const q = (i + j) >> 1; if (ac[q] <= alvo) i = q; else j = q; }
  const f = ac[j] > ac[i] ? (alvo - ac[i]) / (ac[j] - ac[i]) : 0, dx = p[2 * j] - p[2 * i], dy = p[2 * j + 1] - p[2 * i + 1], h = Math.hypot(dx, dy) || 1;
  return { x: p[2 * i] + dx * f, y: p[2 * i + 1] + dy * f, de: a, para: b, u, parado, dx: dx / h, dy: dy / h };
}

/** Quantos comboios estão em circulação em cada período de «passo» minutos do dia. */
export function porHora(vs: Viagem[], passo = 5): number[] {
  const n = 1440 / passo, dif = new Array<number>(n + 1).fill(0);
  for (const v of vs) { const a = Math.max(0, Math.floor(v.t0 / passo)), b = Math.min(n, Math.floor(v.t1 / passo) + 1); if (b > a) { dif[a]++; dif[b]--; } }
  let s = 0;
  return dif.slice(0, n).map((x) => (s += x));
}

/** A estrada inteira a que um troço pertence. */
export const inteira = (d: Dados, i: number) => d.percursos[d.vias[i].e.p];
