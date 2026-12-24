/** Os rios: os tipos de data/rios/*.json, a leitura da rede em texto (scripts/preparar-rios.py) e o caminho da água. Sem módulos do servidor. */

/** [troço seguinte (-1 é o mar), ordem, nome, bacia, 1 se é de Portugal, concelhos por onde passa, linha] */
export interface RedeTexto { nomes: string[]; bacias: string[]; concelhos: string[]; t: [number, number, number, number, number, number[], string][] }
export interface Troco { s: number; o: number; n: string | null; b: number; pt: boolean; cc: number[]; x: Float32Array; y: Float32Array; z: Float32Array; km: number }
export interface Rede { t: Troco[]; bacias: string[]; concelhos: string[] }
export interface RioMaior { n: string; b: string; km: number; z: number; zf: number; fora: boolean; para: string | null; area: number | null; cc: string[]; troco: number; perfil: number[] }
export interface Bacia { n: string; km2: number; total: number | null; km: number; d: string; caixa: [number, number, number, number] }
export interface DadosRios { atualizado: string; km: number; rios: RioMaior[]; bacias: Bacia[]; contorno: string }
export interface Agua { id: string; n: string; t: "albufeira" | "lagoa"; b: string | null; km2: number; x: number; y: number; d: string; caixa: [number, number, number, number] }
/** [estado ecológico de 1 (excelente) a 5 (mau), bacia, quilómetros, nome, linhas] */
export interface DadosEstado { anos: string; massas: [number, number, number, string, string[]][] }

/** Lê a polilinha do guião: `n` valores por ponto, cada um a diferença para o anterior. */
export function lerLinha(s: string, n: 2 | 3): number[][] {
  const r: number[][] = [], a = new Array(n).fill(0); let i = 0;
  while (i < s.length) {
    for (let k = 0; k < n; k++) {
      let v = 0, d = 0, c: number;
      do { c = (s[i] === "!" ? 92 : s.charCodeAt(i)) - 63; i++; v |= (c & 31) << d; d += 5; } while (c >= 32);
      a[k] += v & 1 ? ~(v >> 1) : v >> 1;
    }
    r.push([...a]);
  }
  return r;
}

export function lerRede(r: RedeTexto): Rede {
  const t = r.t.map(([s, o, n, b, pt, cc, l]) => {
    const p = lerLinha(l, 3), x = Float32Array.from(p, (q) => q[0] / 20), y = Float32Array.from(p, (q) => q[1] / 20), z = Float32Array.from(p, (q) => q[2]);
    let km = 0; for (let i = 1; i < x.length; i++) km += Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]);
    return { s, o, n: n < 0 ? null : r.nomes[n], b, pt: pt === 1, cc, x, y, z, km };
  });
  return { t, bacias: r.bacias, concelhos: r.concelhos };
}

export interface Passo { n: string | null; km: number; o: number; z: number }
export interface Viagem { i: number; de: [number, number]; xs: number[]; ys: number[]; zs: number[]; kms: number[]; passos: Passo[]; km: number; z: number; concelhos: number[]; bacia: number }

/** O caminho da água, do ponto `p` do troço `i` até ao mar. */
export function seguir(rede: Rede, i: number, p = 0, de?: [number, number]): Viagem {
  const xs: number[] = [], ys: number[] = [], zs: number[] = [], kms: number[] = [], passos: Passo[] = [], concelhos: number[] = [];
  let j = i, k = p, km = 0;
  while (j >= 0) {
    const t = rede.t[j], antes = km;
    for (let q = k; q < t.x.length; q++) {
      if (xs.length) km += Math.hypot(t.x[q] - xs[xs.length - 1], t.y[q] - ys[ys.length - 1]);
      xs.push(t.x[q]); ys.push(t.y[q]); zs.push(t.z[q]); kms.push(km);
    }
    const u = passos[passos.length - 1];
    if (u && (u.n === t.n || (!t.n && km - antes < 6))) { u.km += km - antes; u.o = Math.max(u.o, t.o); } else passos.push({ n: t.n, km: km - antes, o: t.o, z: t.z[k] });
    for (const c of t.cc) if (!concelhos.includes(c)) concelhos.push(c);
    k = 0; j = t.s;
  }
  return { i, de: de ?? [xs[0], ys[0]], xs, ys, zs, kms, passos: passos.filter((x, n) => x.km >= 0.4 || n === 0), km, z: zs[0], concelhos, bacia: rede.t[i].b };
}

/** O troço de rio mais perto de um ponto, em quilómetros. */
export function maisPerto(rede: Rede, x: number, y: number): { i: number; p: number; d: number } {
  let m = { i: -1, p: 0, d: 1e9 };
  rede.t.forEach((t, i) => { if (!t.pt) return; for (let q = 0; q < t.x.length; q++) { const d = Math.hypot(t.x[q] - x, t.y[q] - y); if (d < m.d) m = { i, p: q, d }; } });
  return m;
}

export const traco = (t: Troco) => { let d = `M${t.x[0].toFixed(1)} ${t.y[0].toFixed(1)}`; for (let q = 1; q < t.x.length; q++) d += `L${t.x[q].toFixed(1)} ${t.y[q].toFixed(1)}`; return d; };
export const kmTexto = (v: number, casas = 0) => `${v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: casas, maximumFractionDigits: casas }).replace(/\s/g, "\u00a0")}\u00a0km`;

let guardada: Promise<Rede> | null = null;
/** A rede inteira, uma só vez por página. */
export const pedirRede = () => (guardada ??= fetch("/dados/rios/rede.json").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then((r) => lerRede(r as RedeTexto)).catch((e) => { guardada = null; throw e; }));
