/**
 * A procura nas votações do Parlamento Europeu: nos títulos e no texto oficial de cada proposta. O índice (scripts/indice-propostas.mjs) está
 * repartido por ficheiros pequenos e só se pedem os das palavras escritas. A ordem é sempre a mesma, para qualquer assunto: primeiro os textos com as
 * palavras no título, do mais recente para o mais antigo; depois os que as têm no texto, dos que mais vezes as escrevem para os que menos.
 */
import type { TextoVotado } from "./europeu";
import { outrosNomes } from "./nomesCorrentes";
import { gaveta, palavras, raiz, simples } from "./palavrasProposta.mjs";

const BASE = "/dados/parlamento/propostas";
export interface Achados {
  /** De cada documento, quantas vezes o texto escreve o que se procura. */
  docs: Map<string, number>;
  /** O que se marcou no texto: frases inteiras ou, quando nenhuma proposta tem a frase, as palavras soltas. */
  marcas: string[][];
  /** Nenhuma proposta tem as palavras seguidas: mostram‑se as que as têm todas, em qualquer sítio. */
  soltas: boolean;
  /** A contagem é certa: procurou-se uma palavra, ou duas seguidas. Em frases maiores o índice só diz onde podem estar. */
  exata: boolean;
  /** O nome corrente que se trocou pelo oficial. */
  nome?: { corrente: string; oficial: string };
}
let lista: Promise<{ versao: string; gavetas: Set<string>; docs: string[] }> | null = null;
const pedidos = new Map<string, Promise<string>>();
const texto = async (url: string, opcoes?: RequestInit) => { const r = await fetch(url, opcoes); if (r.status === 404) return ""; if (!r.ok) throw new Error(String(r.status)); return r.text(); };
const lerLista = () => (lista ??= texto(`${BASE}/i/lista.txt`, { cache: "no-cache" }).then((t) => { const [versao, gavetas, ...docs] = t.trim().split("\n"); return { versao, gavetas: new Set(gavetas.split(" ")), docs }; }).catch((e) => { lista = null; throw e; }));
async function lerGaveta(g: string) {
  const { versao, gavetas } = await lerLista(), feito = pedidos.get(g); if (feito || !gavetas.has(g)) return feito ?? "";
  const p = texto(`${BASE}/i/${g}.txt?v=${versao}`).catch((e) => { pedidos.delete(g); throw e; }); pedidos.set(g, p); return p;
}
type Onde = Map<number, number>;
const abrir = (linha: string, onde: Onde = new Map()): Onde => { for (const x of linha.split(" ")) { const [d, n] = x.split("*"); onde.set(+d, (onde.get(+d) ?? 0) + (n ? +n : 1)); } return onde; };
async function termo(t: string): Promise<Onde> { const f = await lerGaveta(gaveta(t)), i = f.indexOf(`\n${t}\t`); return i < 0 ? new Map() : abrir(f.slice(i + t.length + 2, f.indexOf("\n", i + 1))); }
/** Uma palavra ainda a meio: todas as que começam assim. */
async function comecadas(p: string): Promise<{ onde: Onde; inteiras: string[] }> {
  const onde: Onde = new Map(), inteiras: string[] = []; if (p.length < 4) return { onde, inteiras };
  const f = await lerGaveta(gaveta(p)); let i = f.indexOf(`\n${p}`);
  while (i >= 0) { const fim = f.indexOf("\n", i + 1), tab = f.indexOf("\t", i); inteiras.push(f.slice(i + 1, tab)); abrir(f.slice(tab + 1, fim), onde); i = f.startsWith(`\n${p}`, fim) ? fim : -1; }
  return { onde, inteiras };
}
/** Os textos que têm tudo: conta a palavra (ou o par de palavras) que menos vezes aparece. */
const todosEles = (os: Onde[]): Onde => { const [a, ...r] = os, s: Onde = new Map(); for (const [d, n] of a ?? []) if (r.every((o) => o.has(d))) s.set(d, Math.min(n, ...r.map((o) => o.get(d)!))); return s; };

async function frase(ps: string[]): Promise<Onde> { return ps.length === 1 ? termo(ps[0]) : todosEles(await Promise.all(ps.slice(1).map((p, i) => termo(`${ps[i]} ${p}`)))); }

/** Procura nos textos das propostas. */
export async function procurarNosTextos(q: string): Promise<Achados> {
  const vazio: Achados = { docs: new Map(), marcas: [], soltas: false, exata: false }, ps = palavras(q); if (!ps.length || (ps.length === 1 && ps[0].length < 2)) return vazio;
  const { docs } = await lerLista(), nomes = outrosNomes(q);
  const variantes = [ps, ...nomes.map((n) => palavras(n.frase))].filter((v) => v.length && !(v.length === 1 && /^\d+$/.test(v[0]))), achados = await Promise.all(variantes.map(frase));
  const soma: Onde = new Map(), marcas: string[][] = [];
  achados.forEach((o, i) => { if (o.size) marcas.push(variantes[i]); for (const [d, n] of o) soma.set(d, (soma.get(d) ?? 0) + n); });
  const troca = nomes.find((_, i) => achados[i + 1]?.size), nome = troca && { corrente: simples(q.trim()) === simples(troca.corrente) ? q.trim() : troca.corrente, oficial: troca.oficial }; let soltas = false, exata = marcas.every((m) => m.length <= 2);
  if (!soma.size) exata = false;
  if (!soma.size && ps.length === 1) { const c = await comecadas(ps[0]); for (const [d, n] of c.onde) soma.set(d, n); marcas.push(...c.inteiras.map((x) => [x])); }
  if (!soma.size && ps.length > 1) { const cada = await Promise.all(ps.map(async (p, i) => { const o = await termo(p); return o.size || i < ps.length - 1 ? { onde: o, inteiras: [p] } : comecadas(p); })), o = todosEles(cada.map((c) => c.onde)); if (o.size) { soltas = true; for (const [d, n] of o) soma.set(d, n); marcas.push(...cada.flatMap((c) => c.inteiras.map((x) => [x]))); } }
  return { docs: new Map([...soma].map(([d, n]) => [docs[d], n])), marcas, soltas, exata, nome };
}

/** Procura nos títulos (e nos números dos documentos): todas as palavras, por inteiro; se nenhum as tiver, a última pode estar a meio. */
export function procurarNosTitulos(q: string, textos: TextoVotado[]): Set<TextoVotado> {
  const variantes = [palavras(q), ...outrosNomes(q).map((n) => palavras(n.frase))].filter((v) => v.length), titulos = textos.map((t) => ({ t, ps: new Set(palavras(`${t[1]} ${t[2] ?? ""}`)) }));
  const certos = new Set(titulos.filter(({ ps }) => variantes.some((v) => v.every((p) => ps.has(p)))).map(({ t }) => t)); if (certos.size || !variantes.length) return certos;
  const v = variantes[0], ultima = simples(q).match(/[a-z0-9]+$/)?.[0] ?? ""; if (ultima.length < 3) return certos;
  return new Set(titulos.filter(({ ps }) => v.slice(0, -1).every((p) => ps.has(p)) && [...ps].some((p) => p.startsWith(ultima) || p.startsWith(raiz(ultima)))).map(({ t }) => t));
}

export interface Excerto { antes: string; marca: string; depois: string }
const JANELA = 110;
/** As frases do texto oficial onde está o que se procura. */
export async function excertos(doc: string, marcas: string[][]): Promise<Excerto[]> {
  const { versao } = await lerLista(), r = await fetch(`${BASE}/${doc.replace("/", "-")}.txt.gz?v=${versao}`); if (!r.ok || !r.body) throw new Error(String(r.status));
  // Uma frase com mais de duas palavras pode não estar seguida: nesse caso marcam-se os pares que lá estão
  const pares = marcas.filter((m) => m.length > 2).flatMap((m) => m.slice(1).map((p, i) => [m[i], p]));
  const linhas = (await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).text()).split("\n"), partes: Excerto[] = [];
  for (const quais of pares.length ? [marcas, pares] : [marcas]) { if (partes.length) break; for (const l of linhas) {
    const ps = [...l.matchAll(/[\p{L}\p{N}\p{M}]+/gu)].flatMap((m) => palavras(m[0]).map((p) => ({ p, de: m.index, a: m.index + m[0].length })));
    for (let i = 0; i < ps.length; i++) {
      const m = quais.find((x) => x.every((p, k) => ps[i + k]?.p === p)); if (!m) continue;
      const de = ps[i].de, a = ps[i + m.length - 1].a, ini = de <= JANELA ? 0 : l.indexOf(" ", de - JANELA) + 1, fim = l.length - a <= JANELA ? l.length : l.lastIndexOf(" ", a + JANELA);
      const antes = `${ini ? "… " : ""}${l.slice(Math.min(ini, de), de)}`, marca = l.slice(de, a), depois = `${l.slice(a, Math.max(fim, a))}${fim < l.length ? " …" : ""}`;
      if (!partes.some((x) => `${x.antes}${x.marca}${x.depois}`.includes(`${antes}${marca}${depois}`))) partes.push({ antes, marca, depois });
      break;    // uma vez por parágrafo chega para se ler onde está
    }
    if (partes.length >= 5) break;
  } }
  return partes;
}
