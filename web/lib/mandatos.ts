/** Os contratos das câmaras por mandato: junta aos números do pipeline (contratos_mandatos.py) o partido que venceu cada eleição. Só na compilação. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { arrumarNome } from "./contratos";
import { autarquicas } from "./eleicoes";
import { candidaturas } from "./eleicoesCalc";
import { populacaoPorConcelho } from "./infograficos";
import { codigoDaCamara, indiceDosConcelhos } from "./locaisBase";
import { fichasEmpresas, fichasEntidades } from "./lupa";
import { assinalado, diferencaDeMedianas, esperadasPeloAcaso, inclinacao, mediana, mercadoPorRegiao, MINIMO_CAMARAS, pesoDoPartido, type LinhaCamara, type Mercado } from "./mandatosCalc";
import { MINIMO_CONTRATOS, type Calendario, type CamarasDaEmpresa, type DadosPartidos, type MaisCamara, type MandatoCamara, type PartidoCurto } from "./mandatosTipos";
import { contasEleicoes, type EleicoesCamaras } from "./voltaCamara";
import { concelhos } from "./territorio";

type Empresa = [string | null, string, number, number];
interface Depois { n: number; valor: number; novas: number; novas_n: number; novas_valor: number; empresas: Empresa[]; meio: [number, number] | null }
interface Mandato { n: number; valor: number; sem: number; tarde: [number, number]; empresas: Empresa[] }
interface Mudancas { ate: string; municipios: Record<string, Record<string, Depois>>; mandatos: Record<string, Record<string, Mandato>>; calendario: Calendario }
interface Empresas { ate: string; empresas: Record<string, LinhaCamara[]> }

const PASTA = path.join(process.cwd(), "..", "data", "contratos");
const ler = <T,>(nome: string): T | null => { const f = path.join(PASTA, nome); return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as T) : null; };
let mudancas: Mudancas | null | undefined, empresas: Empresas | null | undefined;
const lerMudancas = () => (mudancas === undefined ? (mudancas = ler<Mudancas>("mudancas.json")) : mudancas);
const lerEmpresas = () => (empresas === undefined ? (empresas = ler<Empresas>("empresas-camaras.json")) : empresas);
const nomes = (l: Empresa[]): Empresa[] => l.map(([k, n, q, v]) => [k, arrumarNome(n), q, v]);

let vencedores: Map<string, PartidoCurto & { data?: string }> | undefined;
let datas: Map<number, string> | undefined;
/** A sigla de cada grupo de cidadãos que venceu: os resultados não dizem quando um grupo sucede a outro com o mesmo nome genérico. */
const grupos = new Map<string, string>();
/** A lista mais votada para a câmara em cada eleição desde 2009 (o presidente é o primeiro candidato dela: Lei n.º 169/99, artigo 57.º). */
function lerVencedores() {
  if (vencedores) return vencedores;
  const m = new Map<string, PartidoCurto>();
  datas = new Map();
  for (const e of autarquicas().eleicoes) {
    const ano = Number(e.data.slice(0, 4));
    if (ano < 2009) continue;
    datas.set(ano, e.data);
    for (const [codigo, r] of Object.entries(e.orgaos.CM.concelhos)) {
      const v = r.votos && candidaturas(r)[0], p = v && v.partidos[0];
      if (v && p) m.set(`${codigo}|${ano}`, [v.id, p.sigla, p.nome, p.claro, p.escuro]);
      if (v?.gce && !/^grupo de cidad/i.test(v.sigla)) grupos.set(`${codigo}|${ano}`, v.sigla);
    }
  }
  return (vencedores = m);
}
const vencedor = (codigo: string, ano: number) => lerVencedores().get(`${codigo}|${ano}`)?.[0];
/** O partido mudou (1) ou manteve-se (0) numa eleição; null quando um grupo de cidadãos sucede a outro e a sigla não mostra que é o mesmo. */
function mudou(codigo: string, ano: number): 0 | 1 | null {
  const id = vencedor(codigo, ano), antes = vencedor(codigo, ano - 4), g = grupos.get(`${codigo}|${ano}`);
  if (!id || !antes) return null;
  return id !== antes ? 1 : id !== "gce" || (g && g === grupos.get(`${codigo}|${ano - 4}`)) ? 0 : null;
}

let regioes: ReturnType<typeof mercadoPorRegiao> | undefined;
const lerRegioes = () => (regioes ??= mercadoPorRegiao(ler<{ mercado: Mercado }>("mercado-camaras.json")?.mercado ?? {}, vencedor));
/** Um partido por id, com a lista dos que já se usaram. */
function lista() {
  const p: PartidoCurto[] = [], onde = new Map<string, number>();
  const porId = new Map([...lerVencedores().values()].map((x) => [x[0], x]));
  return { p, lugar: (id: string) => { if (!onde.has(id)) { onde.set(id, p.length); p.push(porId.get(id)!); } return onde.get(id)!; } };
}

/** NIF da empresa → as câmaras que a contrataram, com o partido que presidia a cada uma. */
export function camarasDaEmpresa(nif: string): CamarasDaEmpresa | null {
  const linhas = lerEmpresas()?.empresas[nif]?.filter((l) => vencedor(l[0], l[1]));
  if (!linhas?.length) return null;
  const { p, lugar } = lista(), por = new Map<number, [Set<string>, number, number]>();
  // Uma câmara pode ter mais do que uma linha no mesmo mandato, uma por tipo de compra
  const mandatos = new Map<string, [string, number, number, number, number]>();
  for (const [c, a, n, v] of linhas) {
    const k = lugar(vencedor(c, a)!), x = por.get(k) ?? [new Set<string>(), 0, 0], m = mandatos.get(`${c}|${a}`);
    x[0].add(c); x[1] += n; x[2] += v;
    por.set(k, x);
    if (m) { m[2] += n; m[3] += v; } else mandatos.set(`${c}|${a}`, [c, a, n, v, k]);
  }
  return { p, q: new Set(linhas.map((l) => l[0])).size, l: [...mandatos.values()], c: [...por].map(([k, [cs, n, v]]) => [k, cs.size, n, v] as [number, number, number, number]).sort((a, b) => b[1] - a[1] || b[3] - a[3]) };
}

let porNif: Map<string, string> | undefined;
/** NIF do município → código do concelho. */
async function codigos(): Promise<Map<string, string>> {
  if (porNif) return porNif;
  const chaves = indiceDosConcelhos(await concelhos());
  return (porNif = new Map(Object.entries(fichasEntidades()).flatMap(([k, f]) => { const c = codigoDaCamara(k, f.n, chaves); return c ? [[k, c] as const] : []; })));
}
/** Os mandatos de uma câmara, do mais antigo para o mais recente. */
export async function mandatosDaCamara(nif: string): Promise<MandatoCamara[] | null> {
  const codigo = (await codigos()).get(nif), d = lerMudancas();
  if (!codigo || !d?.mandatos[codigo]) return null;
  return Object.entries(d.mandatos[codigo]).flatMap(([a, m]) => {
    const ano = Number(a), v = lerVencedores().get(`${codigo}|${ano}`), x = d.municipios[codigo]?.[a];
    if (!v) return [];
    const p: PartidoCurto = [v[0], grupos.get(`${codigo}|${ano}`) ?? v[1], v[2], v[3], v[4]];
    return [{ ano, data: datas!.get(ano)!, p, mudou: mudou(codigo, ano), n: m.n, v: m.valor, e: nomes(m.empresas), ...(x ? { m: { n: x.n, v: x.valor, novas: x.novas, nv: x.novas_valor, meio: x.meio && x.meio[1] ? Math.round((1000 * x.meio[0]) / x.meio[1]) / 10 : null, e: nomes(x.empresas).slice(0, 5) } } : {}) }];
  });
}

let volta: EleicoesCamaras | null | undefined;
/** Os contratos de todas as câmaras antes e depois das eleições. */
export const eleicoesCamaras = () => (volta === undefined ? (volta = ler<EleicoesCamaras>("eleicoes-camaras.json")) : volta);
/** O que a ficha de uma câmara pede à parte: as empresas de cada mandato e os contratos à volta das eleições. */
export async function maisDaCamara(nif: string): Promise<MaisCamara | null> {
  const m = await mandatosDaCamara(nif), d = eleicoesCamaras(), x = d?.camaras[(await codigos()).get(nif) ?? ""];
  return m && { m, ...(d && x && { el: { anos: d.anos, eleicoes: d.eleicoes, x } }) };
}

const pct = (a: number, b: number, n = Infinity) => (b > 0 && n >= MINIMO_CONTRATOS ? Math.round((1000 * a) / b) / 10 : null);
let partidos: DadosPartidos | null | undefined;
/** Os gráficos do país. */
export async function dadosPartidos(): Promise<DadosPartidos | null> {
  if (partidos !== undefined) return partidos;
  const d = lerMudancas(), e = lerEmpresas();
  if (!d || !e) return (partidos = null);
  const { p, lugar } = lista(), pop = populacaoPorConcelho()?.valores ?? {};
  const camaras = (await concelhos()).flatMap((c) => {
    const ms = d.mandatos[c.codigo];
    if (!ms) return [];
    return [{ c: c.codigo, n: c.nome, h: pop[c.codigo] ?? 0, m: Object.entries(ms).flatMap(([a, m]) => {
      const ano = Number(a), id = vencedor(c.codigo, ano), x = d.municipios[c.codigo]?.[a];
      return id ? [[ano, lugar(id), m.n, pct(m.sem, m.valor, m.n), pct(m.tarde[0], m.tarde[1], m.tarde[1]), pct(m.empresas[0]?.[3] ?? 0, m.valor, m.n), x ? pct(x.novas_valor, x.valor) : null, x?.meio ? pct(...x.meio) : null, mudou(c.codigo, ano)] as DadosPartidos["camaras"][number]["m"][number]] : [];
    }) }];
  });
  const grandes = Object.entries(e.empresas).filter(([, l]) => new Set(l.map((x) => x[0])).size >= MINIMO_CAMARAS);
  const assinaladas = grandes.filter(([, l]) => { const q = new Set(l.map((x) => x[0])).size; return [...inclinacao(l, lerRegioes(), vencedor)].some(([id, i]) => assinalado(i, q, id)); }).length;
  const acaso = esperadasPeloAcaso(grandes.map((x) => x[1]), lerRegioes(), vencedor);
  const anos = [...new Set(camaras.flatMap((c) => c.m.map((m) => m[0])))];
  const peso = Math.max(0, ...anos.flatMap((a) => ([3, 4, 5, 6] as const).map((i) => pesoDoPartido(camaras.flatMap((c) => c.m.filter((m) => m[0] === a && m[2] >= MINIMO_CONTRATOS && m[i] !== null).map((m) => [m[1], m[i]!] as [number, number]))))));
  const el = eleicoesCamaras();
  return (partidos = { eleicoes: { t: el ? contasEleicoes(el, "t") : [], s: el ? contasEleicoes(el, "s") : [] }, peso, ate: d.ate, p, camaras, calendario: d.calendario, contas: { empresas: grandes.length, assinaladas, acaso: Math.round(acaso * 10) / 10 } });
}

export interface ResumoMudanca { mudou: number; manteve: number; nMudou: number; nManteve: number; dif: { dif: number; de: number; ate: number }; meio: { dif: number; de: number; ate: number }; /** Em quantas eleições, das analisadas, a parte das empresas novas foi maior quando o partido mudou. */ sempre: [number, number] }
let resumo: ResumoMudanca | null | undefined;
/** As empresas novas depois das eleições em que o partido mudou e nas outras, com a mesma conta a meio do mandato anterior. */
export async function resumoMudanca(): Promise<ResumoMudanca | null> {
  if (resumo !== undefined) return resumo;
  const casos = (await dadosPartidos())?.camaras.flatMap((c) => c.m).filter((m) => m[6] !== null && m[8] !== null) ?? [];
  const de = (k: 0 | 1, i: 6 | 7, ano?: number) => casos.filter((m) => m[8] === k && (!ano || m[0] === ano)).flatMap((m) => (m[i] === null ? [] : [m[i]!]));
  if (!casos.length) return (resumo = null);
  const anos = [...new Set(casos.map((m) => m[0]))];
  return (resumo = {
    mudou: mediana(de(1, 6)), manteve: mediana(de(0, 6)), nMudou: de(1, 6).length, nManteve: de(0, 6).length, dif: diferencaDeMedianas(de(1, 6), de(0, 6)), meio: diferencaDeMedianas(de(1, 7), de(0, 7)),
    sempre: [anos.filter((a) => mediana(de(1, 6, a)) > mediana(de(0, 6, a))).length, anos.length],
  });
}
