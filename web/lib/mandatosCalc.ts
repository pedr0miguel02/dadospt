/**
 * As câmaras que contrataram cada empresa, por partido, ao lado do que seria de esperar. Só contas, sem ficheiros.
 *
 * A unidade é o mandato de uma câmara com pelo menos um contrato da empresa. Para cada um, o «esperado» é a distribuição, por partido, dos
 * contratos do mesmo tipo de compra (a divisão do CPV) que as câmaras do mesmo distrito, ou da mesma região autónoma, celebraram nesse
 * mandato: uma empresa do Alentejo trabalha com câmaras do Alentejo, e cada região tem os seus partidos.
 *
 * Os mandatos da mesma câmara não são casos independentes (muitas têm o mesmo partido durante anos): na variância contam como se estivessem
 * totalmente ligados, o que torna a conta mais exigente.
 */
export type LinhaCamara = [codigo: string, eleicao: number, contratos: number, valor: number, cpv: string];
export type Mercado = Record<string, Record<string, number>>;
export type Vencedor = (codigo: string, eleicao: number) => string | undefined;
/** `camaras`: quantas câmaras diferentes desse partido. */
export interface Inclinacao { observado: number; camaras: number; esperado: number; z: number }

/** O distrito no continente; cada arquipélago conta como um só. */
export const regiaoDe = (codigo: string) => (codigo[0] === "3" || codigo[0] === "4" ? codigo[0] : codigo.slice(0, 2));
export const MINIMO_CAMARAS = 10;
export const MINIMO_DO_PARTIDO = 5;
export const LIMIAR = 3;

/** «região|eleição|CPV» → a parte de cada partido, e as câmaras com o peso de cada uma. */
export interface Regiao { total: number; partidos: Map<string, number>; camaras: [string, number][] }
export function mercadoPorRegiao(mercado: Mercado, vencedor: Vencedor): Map<string, Regiao> {
  const m = new Map<string, Regiao>();
  for (const [k, camaras] of Object.entries(mercado)) {
    const [eleicao, cpv] = k.split("|");
    for (const [codigo, n] of Object.entries(camaras)) {
      const p = vencedor(codigo, Number(eleicao));
      if (!p) continue;
      const chave = `${regiaoDe(codigo)}|${eleicao}|${cpv}`, r: Regiao = m.get(chave) ?? { total: 0, partidos: new Map(), camaras: [] };
      r.total += n;
      r.partidos.set(p, (r.partidos.get(p) ?? 0) + n);
      r.camaras.push([codigo, n]);
      m.set(chave, r);
    }
  }
  return m;
}

function contar(linhas: LinhaCamara[], regioes: Map<string, Regiao>, partidoDe: (l: LinhaCamara) => string | undefined): Map<string, Inclinacao> {
  const obs = new Map<string, number>(), quais = new Map<string, Set<string>>(), esp = new Map<string, number>(), desvios = new Map<string, Map<string, number>>();
  for (const l of linhas) {
    const r = regioes.get(`${regiaoDe(l[0])}|${l[1]}|${l[4]}`), p = partidoDe(l);
    if (!r || !p) continue;
    obs.set(p, (obs.get(p) ?? 0) + 1);
    quais.set(p, (quais.get(p) ?? new Set<string>()).add(l[0]));
    for (const [q, n] of r.partidos) {
      const w = n / r.total;
      esp.set(q, (esp.get(q) ?? 0) + w);
      const d = desvios.get(q) ?? new Map<string, number>();
      d.set(l[0], (d.get(l[0]) ?? 0) + Math.sqrt(w * (1 - w)));
      desvios.set(q, d);
    }
  }
  const res = new Map<string, Inclinacao>();
  for (const [p, e] of esp) {
    const o = obs.get(p) ?? 0, v = [...desvios.get(p)!.values()].reduce((t, x) => t + x * x, 0);
    res.set(p, { observado: o, camaras: quais.get(p)?.size ?? 0, esperado: e, z: v > 0 ? (o - e) / Math.sqrt(v) : 0 });
  }
  return res;
}
export const inclinacao = (linhas: LinhaCamara[], regioes: Map<string, Regiao>, vencedor: Vencedor) => contar(linhas, regioes, (l) => vencedor(l[0], l[1]));

/**
 * Um partido fica assinalado quando a empresa tem contratos com dez ou mais câmaras, cinco ou mais desse partido, e um desvio que o acaso
 * raramente dá. Os grupos de cidadãos ficam de fora: cada um é um grupo diferente, e não um partido.
 */
export const assinalado = (i: Inclinacao, camaras: number, partido: string) => partido !== "gce" && camaras >= MINIMO_CAMARAS && i.camaras >= MINIMO_DO_PARTIDO && i.z >= LIMIAR;

/** Números ao acaso sempre iguais, para o site dar o mesmo resultado em cada compilação. */
function acaso(semente: number) {
  let a = semente >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function sortear(linhas: LinhaCamara[], regioes: Map<string, Regiao>, sorte: () => number): Map<string, string> {
  const troca = new Map<string, string>();
  for (const l of linhas) {
    if (troca.has(l[0])) continue;
    const r = regioes.get(`${regiaoDe(l[0])}|${l[1]}|${l[4]}`);
    if (!r) continue;
    let x = sorte() * r.total;
    troca.set(l[0], (r.camaras.find(([, n]) => (x -= n) <= 0) ?? r.camaras[r.camaras.length - 1])[0]);
  }
  return troca;
}
/**
 * Quantas empresas ficariam assinaladas se a escolha não tivesse nada a ver com o partido: troca-se cada câmara por outra da mesma região,
 * sorteada com o peso que tem nesse tipo de compra, e repete-se a conta. Devolve a média das repetições.
 */
export function esperadasPeloAcaso(empresas: LinhaCamara[][], regioes: Map<string, Regiao>, vencedor: Vencedor, repeticoes = 40): number {
  const sorte = acaso(20270101);
  let total = 0;
  for (let k = 0; k < repeticoes; k++) {
    for (const linhas of empresas) {
      const troca = sortear(linhas, regioes, sorte), camaras = troca.size;
      for (const [p, i] of contar(linhas, regioes, (l) => vencedor(troca.get(l[0]) ?? l[0], l[1]))) if (assinalado(i, camaras, p)) { total += 1; break; }
    }
  }
  return total / repeticoes;
}

const ordenar = (v: number[]) => [...v].sort((a, b) => a - b);
const quantil = (o: number[], q: number) => { const k = (o.length - 1) * q, a = Math.floor(k), b = Math.ceil(k); return o[a] + (o[b] - o[a]) * (k - a); };
export const mediana = (v: number[]) => (v.length ? quantil(ordenar(v), 0.5) : 0);
/** A diferença entre duas medianas e o intervalo de confiança de 95 %, por reamostragem. */
export function diferencaDeMedianas(a: number[], b: number[], repeticoes = 2000): { dif: number; de: number; ate: number } {
  const sorte = acaso(20270101), tirar = (v: number[]) => mediana(v.map(() => v[Math.floor(sorte() * v.length)]));
  const difs = ordenar(Array.from({ length: repeticoes }, () => tirar(a) - tirar(b)));
  return { dif: mediana(a) - mediana(b), de: quantil(difs, 0.025), ate: quantil(difs, 0.975) };
}
/** Que parte da variação de um número entre câmaras desaparece quando se sabe o partido de cada uma (eta ao quadrado, de 0 a 1). Só os partidos com cinco ou mais. */
export function pesoDoPartido(pontos: [number, number][]): number {
  const por = new Map<number, number[]>();
  for (const [p, v] of pontos) por.set(p, [...(por.get(p) ?? []), v]);
  const grupos = [...por.values()].filter((v) => v.length >= 5), todos = grupos.flat(), media = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  if (grupos.length < 2) return 0;
  const m = media(todos), total = todos.reduce((a, v) => a + (v - m) ** 2, 0);
  return total ? grupos.reduce((a, v) => a + v.length * (media(v) - m) ** 2, 0) / total : 0;
}
