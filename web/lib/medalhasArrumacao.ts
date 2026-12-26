/**
 * As medalhas olímpicas de Portugal (data/temas/medalhas-olimpicas.json): tipos e a arrumação na vitrina. Cada medalha fica pendurada
 * num ponto de um varão; as dos mesmos Jogos ficam juntas, com fitas de dois comprimentos para os discos não se taparem.
 */
export type Metal = "ouro" | "prata" | "bronze";
export type Arrumacao = "edicao" | "metal" | "modalidade";
export interface Medalha { metal: Metal; modalidade: string; prova: string; atletas: string[]; marca?: string; tipo?: string; nota?: string }
export interface Edicao { ano: number; cidade: string; realizados?: number; medalhas: Medalha[] }
export interface DadosMedalhas {
  fonte: string; url: string; totais: Record<Metal, number>; participacoesVerao: number; participacoesInverno: number; primeiraVerao: number; primeiraInverno: number; edicoes: Edicao[];
}
export interface MedalhaNaLista extends Medalha { ano: number; cidade: string; realizados?: number }
export const METAIS: Metal[] = ["ouro", "prata", "bronze"];
export const NOME_METAL: Record<Metal, string> = { ouro: "Ouro", prata: "Prata", bronze: "Bronze" };
/** Só a partir de Roma, em 1960, as medalhas foram feitas para se pendurarem ao pescoço. */
export const PRIMEIRO_ANO_COM_FITA = 1960;

export const listar = (d: DadosMedalhas): MedalhaNaLista[] => d.edicoes.flatMap((e) => e.medalhas.map((m) => ({ ...m, ano: e.ano, cidade: e.cidade, realizados: e.realizados })));

interface Grupo { id: string; titulo: string; sub: string; itens: number[]; vazio?: boolean; quebra?: boolean }
/** x: centro do gancho; y: varão; fita: do varão ao disco. */
export interface Lugar { x: number; y: number; fita: number }
export interface Placa { id: string; titulo: string; sub: string; x: number; y: number; vazio: boolean; lado: "meio" | "inicio" }
export interface Vitrina { D: number; W: number; H: number; lugares: Lugar[]; placas: Placa[]; varoes: number[] }

/** O que cada grupo ocupa, em diâmetros. */
const PASSO = 0.64, DESCE = 0.84, VAZIO = 0.62;

function grupos(d: DadosMedalhas, l: MedalhaNaLista[], modo: Arrumacao): Grupo[] {
  if (modo === "edicao") { let i = 0; return d.edicoes.map((e) => ({ id: String(e.ano), titulo: String(e.ano), sub: e.cidade, itens: e.medalhas.map(() => i++), vazio: !e.medalhas.length })); }
  const quem = modo === "metal" ? (m: MedalhaNaLista) => m.metal : (m: MedalhaNaLista) => m.modalidade, nomes = modo === "metal" ? METAIS : [...new Set(l.map(quem))];
  const g = nomes.map((n) => ({ id: n, titulo: modo === "metal" ? NOME_METAL[n as Metal] : n, sub: "", itens: l.flatMap((m, i) => (quem(m) === n ? [i] : [])), quebra: modo === "metal" })).map((x) => ({ ...x, sub: `${x.itens.length} ${x.itens.length === 1 ? "medalha" : "medalhas"}` }));
  return modo === "metal" ? g : g.sort((a, b) => b.itens.length - a.itens.length || a.titulo.localeCompare(b.titulo, "pt"));
}

/** Parte os grupos em filas: o menor número possível e, com esse número, as filas mais iguais umas às outras. */
function distribuir(w: number[], quebra: boolean[], folga: number, W: number): [number, number][] {
  const n = w.length, custo = new Array<number>(n + 1).fill(Infinity), de = new Array<number>(n + 1).fill(0), FILA = 1e7;
  custo[0] = 0;
  for (let j = 1; j <= n; j++) for (let i = j - 1, s = 0; i >= 0; i--) {
    s += w[i] + (j - i > 1 ? folga : 0);
    if (s > W + 0.5 && j - i > 1) break;
    const c = custo[i] + FILA + (W - s) ** 2;
    if (c < custo[j]) { custo[j] = c; de[j] = i; }
    if (quebra[i]) break;
  }
  const r: [number, number][] = [];
  for (let j = n; j > 0; j = de[j]) r.unshift([de[j], j]);
  return r;
}

export function arrumar(d: DadosMedalhas, modo: Arrumacao, W: number): Vitrina {
  const l = listar(d), estreito = W < 560, D = Math.round(Math.max(estreito ? 42 : 48, Math.min(64, estreito ? W / 7 : W / 14.2))), curta = Math.round(D * (estreito ? 0.62 : 0.8)), folga = D * (estreito ? 0.22 : 0.3), cabeca = 42, pe = estreito ? 20 : 26;
  const larg = (g: Grupo) => (g.vazio ? D * VAZIO : D * (1 + PASSO * (g.itens.length - 1))), cabem = Math.max(1, Math.floor((W / D - 1) / PASSO) + 1);
  // Um grupo maior do que o varão continua no seguinte
  const partes = grupos(d, l, modo).flatMap((g) => { if (g.itens.length <= cabem) return [{ ...g, segue: false }]; const n = Math.ceil(g.itens.length / cabem), q = Math.ceil(g.itens.length / n); return Array.from({ length: n }, (_, i) => ({ ...g, itens: g.itens.slice(i * q, (i + 1) * q), segue: i > 0, quebra: i > 0 || g.quebra })); });
  const filas = distribuir(partes.map(larg), partes.map((g) => !!g.quebra), folga, W).map(([i, j]) => partes.slice(i, j));
  // Por metal, o mesmo passo em todos os varões: o comprimento de cada fila é o número de medalhas
  const maior = Math.max(...partes.map((g) => g.itens.length)), igual = maior > 1 ? Math.min(D * 1.12, (W - D) / (maior - 1)) : 0;
  const lugares: Lugar[] = new Array(l.length), placas: Placa[] = [], varoes: number[] = [];
  let y = 0;
  for (const [k, f] of filas.entries()) {
    const segue = f[0].segue, topo = y + (segue ? 14 : cabeca), soma = f.reduce((s, g) => s + larg(g), 0), so = f.length === 1, vao = so ? 0 : Math.min(D * 1.5, (W - soma) / (f.length - 1)), sobra = W - soma - vao * (f.length - 1);
    // Um grupo sozinho estica-se até os discos caberem lado a lado, ou até ao fim do varão
    let x = so || modo !== "edicao" ? 0 : sobra / 2, fundo = 0;
    varoes.push(topo);
    for (const g of f) {
      const n = g.itens.length, passo = modo === "metal" ? igual : so && n > 1 ? Math.min(D * 1.12, (W - D) / (n - 1)) : D * PASSO, lado = passo >= D * 1.03, w = g.vazio ? D * VAZIO : D + passo * (n - 1);
      if (!g.segue) placas.push({ id: g.id, titulo: g.titulo, sub: g.sub, x: modo === "edicao" ? x + (g.vazio ? w : D) / 2 + (n > 1 ? (w - D) / 2 : 0) : x, y: topo, vazio: !!g.vazio, lado: modo === "edicao" ? "meio" : "inicio" });
      g.itens.forEach((i, j) => { const fita = curta + (!lado && j % 2 ? D * DESCE : 0); lugares[i] = { x: x + D / 2 + passo * j, y: topo, fita }; fundo = Math.max(fundo, fita + D); });
      x += w + vao;
    }
    y = topo + (fundo || curta) + (k < filas.length - 1 ? pe : 10);
  }
  return { D, W, H: Math.round(y), lugares, placas, varoes };
}
