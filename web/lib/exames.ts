/** Lê os dados dos exames nacionais e prepara o que a página usa. Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { type EscolaExame, type EscolaExames, emCem, type Exames, type LinhaEscola, type LocaisExame, n0, n1, type Nivel, type NivelExame, noAno, nota, type PontoExame, type PontoLocal, type ProvaAno, redondo } from "./examesTipos";

interface NivelFonte {
  nomes: Record<string, string>; serie: Record<string, PontoExame[]>; interna: Record<string, (number | number[])[][]>;
  base: { ano: number; hist: Record<string, number[]>; sexo: Record<string, [number, number, number, number]>; escolas: number };
  recente: { ano: number; provas: Record<string, ProvaAno> } | null;
}
interface Fonte { atualizado: string; minimo: number; urls: Exames["urls"]; s: NivelFonte; b: NivelFonte }
type Locais = { concelhos: Record<string, Partial<Record<NivelExame, Record<string, PontoLocal[]>>>>; escolas: Record<string, Omit<EscolaExames, "id"> & { ate: number }> };

const ler = <T,>(f: string): T | null => { const p = path.join(process.cwd(), "..", "data", "temas", f); return existsSync(p) ? (JSON.parse(readFileSync(p, "utf-8")) as T) : null; };
let cache: Exames | null | undefined, cacheLocais: Locais | null | undefined;
const locais = () => (cacheLocais === undefined ? (cacheLocais = ler<Locais>("exames-escolas.json")) : cacheLocais);

/** No 9.º ano a fonte dá o quadro dos níveis (da escola e da prova, de 1 a 5); no secundário, as médias e as contagens. */
function interna(linha: (number | number[])[]): EscolaExame {
  if (!Array.isArray(linha[1])) { const [ano, n, escola, exame, desce, igual, sobe] = linha as number[]; return { ano, n, escola, exame, partes: [desce, igual, sobe] }; }
  const m = linha[1], n = m.reduce((a, b) => a + b, 0), p: [number, number, number] = [0, 0, 0];
  let e = 0, x = 0;
  m.forEach((q, i) => { const de = Math.floor(i / 5), para = i % 5; p[para < de ? 0 : para === de ? 1 : 2] += q; e += q * (de + 1); x += q * (para + 1); });
  return { ano: linha[0] as number, n, escola: e / n, exame: x / n, partes: p };
}

function nivel(f: NivelFonte, n: NivelExame, l: Locais): Nivel {
  // O ano mais recente vem do resumo oficial de julho; quando a base de dados já é mais nova, vem dela
  const ano = Math.max(f.base.ano, f.recente?.ano ?? 0), resumo = f.recente?.ano === ano ? f.recente.provas : null;
  const provas = resumo ?? Object.fromEntries(Object.entries(f.serie).flatMap(([c, s]) => {
    const u = noAno(s, ano), a = noAno(s, ano - 1);
    return u && u[2] !== null ? [[c, { n: u[1], media: u[2], neg: u[3], hist: f.base.hist[c], antes: a && a[2] !== null ? [a[1], a[2]] : null } as ProvaAno]] : [];
  }));
  const mapas = Object.keys(provas).filter((c) => Object.values(l.concelhos).filter((v) => noAno(v[n]?.[c], f.base.ano)).length >= 60);
  return { ano, anoBase: f.base.ano, nomes: Object.fromEntries(Object.keys(provas).map((c) => [c, f.nomes[c]])), provas, serie: Object.fromEntries(Object.keys(provas).flatMap((c) => (f.serie[c] ? [[c, f.serie[c]]] : []))),
    interna: Object.fromEntries(Object.entries(f.interna).filter(([c, v]) => provas[c] && v.length > 1).map(([c, v]) => [c, v.map(interna)])), sexo: f.base.sexo, escolas: f.base.escolas, mapas };
}

export function dadosExames(): Exames | null {
  if (cache !== undefined) return cache;
  const f = ler<Fonte>("exames.json"), l = locais();
  return (cache = f && l ? { atualizado: f.atualizado, minimo: f.minimo, urls: f.urls, s: nivel(f.s, "s", l), b: nivel(f.b, "b", l) } : null);
}

/** As médias de uma disciplina em cada concelho, todos os anos. */
export const mapaExame = (n: NivelExame, prova: string): LocaisExame => Object.fromEntries(Object.entries(locais()?.concelhos ?? {}).flatMap(([c, v]) => (v[n]?.[prova] ? [[c, v[n]![prova]!]] : [])));

/** As escolas que tiveram provas no último ano com dados, em pelo menos um dos níveis de ensino. */
let atuais: EscolaExames[] | undefined;
function escolas(): EscolaExames[] {
  if (atuais) return atuais;
  const d = dadosExames(), l = locais();
  if (!d || !l) return [];
  return (atuais = Object.entries(l.escolas).flatMap(([id, e]) => {
    const tem = (n: NivelExame) => Object.values(e[n] ?? {}).some((s) => noAno(s, d[n].anoBase));
    const s = tem("s") ? e.s : undefined, b = tem("b") ? e.b : undefined;
    return s || b ? [{ id, n: e.n, c: e.c, t: e.t, ...(s && { s }), ...(b && { b }) }] : [];
  }).sort((a, b) => a.n.localeCompare(b.n, "pt")));
}
export const escolasExames = (concelho: string) => escolas().filter((e) => e.c === concelho);
export const concelhosComEscolas = () => [...new Set(escolas().map((e) => e.c))].sort();
/** Todas as escolas, para a procura. */
export const indiceEscolas = (): LinhaEscola[] => escolas().map((e) => [e.id, e.n, e.c, `${e.s ? "s" : ""}${e.b ? "b" : ""}`]);

export function analiseExames(d: Exames, nomeConcelho: (c: string) => string): Achado[] {
  const out: Achado[] = [], { s, b } = d;
  const m = s.provas["635"], p = s.provas["639"];
  if (p?.antes && p.neg != null) out.push({ destaque: nota(p.media, "s"), texto: `Média do exame de **Português** do 12.º ano em ${s.ano}, em comparação com ${nota(p.antes[1], "s")} no ano anterior. Houve ${n0(p.n)} provas, ${n1((p.neg / p.n) * 100)} % com nota negativa.` });
  if (m?.antes && m.neg != null) out.push({ destaque: nota(m.media, "s"), texto: `Média do exame de **Matemática A** em ${s.ano}, em comparação com ${nota(m.antes[1], "s")} no ano anterior. Houve ${n0(m.n)} provas, ${n1((m.neg / m.n) * 100)} % com nota negativa.` });
  const q = b.provas["92"];
  if (q?.neg != null) out.push({ destaque: `${n1((q.neg / q.n) * 100)} %`, texto: `Das provas finais de **Matemática do 9.º ano** tiveram nota negativa em ${b.ano}: ${n0(q.neg)} em ${n0(q.n)}.` });
  const i = s.interna["702"]?.at(-1);
  if (i) out.push({ destaque: n1(redondo(i.escola, "s") - redondo(i.exame, "s")), texto: `Valores de diferença entre a nota da escola e a do exame em **Biologia e Geologia**, em ${i.ano}: ${n1(i.escola)} na escola e ${n1(i.exame)} no exame. Em cada 100 alunos, ${emCem(i.partes)[0]} tiveram no exame uma nota inferior à da escola.` });
  const x = b.interna["91"]?.at(-1);
  if (x) { const c = emCem(x.partes); out.push({ destaque: `${c[0]} em 100`, texto: `Alunos do 9.º ano que tiveram na prova final de **Português** um nível inferior ao que levavam da escola, em ${x.ano}. Outros ${c[1]} mantiveram o nível e ${c[2]} subiram.` }); }
  const g = Object.entries(s.sexo).filter(([, v]) => v[0] >= 500 && v[2] >= 500).map(([c, v]) => [c, redondo(v[1], "s") - redondo(v[3], "s")] as const).sort((u, v) => v[1] - u[1]);
  if (g.length > 3) { const [u, v] = [g[0], g[g.length - 1]]; out.push({ destaque: `${n1(u[1])}`, texto: `Valores a mais na média das **raparigas** em ${s.nomes[u[0]]}, a maior diferença a seu favor em ${s.anoBase}. A maior diferença a favor dos **rapazes** foi em ${s.nomes[v[0]]}: ${n1(Math.abs(v[1]))} valores.` }); }
  const h = (s.serie["635"] ?? []).flatMap((x) => (x[2] === null ? [] : [[x[0], x[2]] as const])).sort((u, v) => v[1] - u[1]);
  if (h.length > 9) { const [u, v] = [h[0], h[h.length - 1]]; out.push({ destaque: `${nota(u[1], "s")} e ${nota(v[1], "s")}`, texto: `Médias mais alta e mais baixa do exame de **Matemática A** desde ${Math.min(...h.map((x) => x[0]))}: a primeira em ${u[0]} e a segunda em ${v[0]}.` }); }
  const con = Object.entries(mapaExame("s", "635")).flatMap(([c, v]) => { const z = noAno(v, s.anoBase); return z && z[1] >= 100 ? [[c, z[2]] as const] : []; }).sort((u, v) => v[1] - u[1]);
  if (con.length > 10) { const [u, v] = [con[0], con[con.length - 1]]; out.push({ destaque: `${nota(u[1], "s")} e ${nota(v[1], "s")}`, texto: `Médias de Matemática A mais alta e mais baixa entre os ${con.length} concelhos com 100 ou mais provas em ${s.anoBase}: **${nomeConcelho(u[0])}** e **${nomeConcelho(v[0])}**.` }); }
  return out;
}
