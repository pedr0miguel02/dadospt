/** Os contratos de Natal do Portal BASE (data/contratos/natal.json, pipeline/contratos_natal.py). Só na compilação. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { arrumarNome, chaveConcelho, chavesDoMunicipio } from "./contratos";
import { euros, percentagem } from "./euros";
import { CATEGORIAS_NATAL, type ContratoNatal, type EpocaNatal, type LinhaNatal, type PaisNatal } from "./natalTipos";
import { codigosDosLocais, frase } from "./recentes";
import { concelhos } from "./territorio";

export interface BrutoFestas {
  ate: string; atualizado: string; url: string; categorias: string[]; nomes: [string, string][]; locais: string[];
  contratos: [string, string, string, number, number, number, number, number, string, number[], number, number?][];
}
type Bruto = BrutoFestas;
export interface DadosNatal {
  ate: string; atualizado: string; url: string;
  epocas: number[];
  /** Por época e categoria: contratos e valor. */
  totais: [number, number][][];
  pais: PaisNatal;
  porConcelho: Record<string, ContratoNatal[]>;
  /** «12-24» → contratos assinados nesse dia, de todas as épocas, de 1 de outubro a 31 de janeiro. */
  dias: Record<string, [number, number]>;
  n: number; comDia: number; semConcelho: number;
  /** Publicados no BASE só a partir do dia 25 de dezembro da época. */
  publicadosDepois: number;
}
const TOPO = 70, LINHAS = 12, PREFIXO = /^(?:munic[ií]pio|c[âa]mara municipal)\s+(?:d[aeo]s?\s+)?/i;

export function lerFestas(ficheiro: string): BrutoFestas | null {
  const f = path.join(process.cwd(), "..", "data", "contratos", ficheiro);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as BrutoFestas) : null;
}
let cache: DadosNatal | null | undefined;
export async function dadosNatal(): Promise<DadosNatal | null> {
  if (cache !== undefined) return cache;
  const d = lerFestas("natal.json");
  return (cache = d && (await arrumarFestas(d, CATEGORIAS_NATAL.map((c) => c.id), "12-25")));
}

/** Arruma os contratos de uma festa por época, tipo, concelho e dia. `festa`: o dia a partir do qual a publicação já vem depois. Também serve a passagem de ano (lib/passagem.ts). */
export async function arrumarFestas(d: BrutoFestas, tipos: readonly string[], festa: string): Promise<DadosNatal> {
  const codigos = await codigosDosLocais(d.locais), ultima = Number(d.ate.slice(0, 4)) - (Number(d.ate.slice(5, 7)) <= 9 ? 1 : 0);
  const cat = d.categorias.map((c) => tipos.indexOf(c)), N = tipos.length;
  // Cada entidade com um só nome: o que mais vezes aparece com o seu NIF
  const usos = new Map<string, Map<string, number>>();
  for (const c of d.contratos) for (const i of [c[5], c[6]]) if (i >= 0) { const [k, n] = d.nomes[i], m = usos.get(k) ?? usos.set(k, new Map()).get(k)!; m.set(arrumarNome(n), (m.get(arrumarNome(n)) ?? 0) + 1); }
  const nome = new Map([...usos].map(([k, m]) => [k, [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt"))[0][0]]));
  const epocas = Array.from({ length: ultima - 2011 }, (_, i) => 2012 + i), linhas = d.contratos.filter((c) => c[3] >= 2012 && c[3] <= ultima);
  const limpo = (c: Bruto["contratos"][number]): ContratoNatal => [c[0], c[2] || c[1], c[3], cat[c[4]], c[7], nome.get(d.nomes[c[5]][0])!, c[6] < 0 ? (c[6] as -1 | -2 | -3) : nome.get(d.nomes[c[6]][0])!, frase(c[8]), ...((c[11] ? [1] : []) as [1?])];
  const ordenar = (m: Map<string, { v: number; n: number; q: Set<string> }>, quem: boolean): LinhaNatal[] => [...m].sort((a, b) => b[1].v - a[1].v).slice(0, LINHAS).map(([k, x]) => [nome.get(k)!, x.v, x.n, ...(quem ? [x.q.size] : [])] as LinhaNatal);
  const listas = (l: Bruto["contratos"]) => {
    const e = new Map<string, { v: number; n: number; q: Set<string> }>(), m = new Map<string, { v: number; n: number; q: Set<string> }>();
    const junta = (x: typeof e, k: string, q: string, v: number) => { const y = x.get(k) ?? x.set(k, { v: 0, n: 0, q: new Set() }).get(k)!; y.v += v; y.n++; y.q.add(q); };
    for (const c of l) { const ke = d.nomes[c[5]][0]; junta(e, ke, "", c[7]); if (c[6] >= 0) junta(m, d.nomes[c[6]][0], ke, c[7]); }
    return { entidades: ordenar(e, false), empresas: ordenar(m, true) };
  };
  // Um contrato de uma câmara sem local de execução conta no concelho dela. Nos nomes repetidos (Lagoa, Calheta), o concelho é o dos outros contratos do mesmo NIF
  const lugares = await concelhos(), porNome = new Map<string, string[]>(), sede = new Map<string, string | null>(), vistos = new Map<string, Map<string, number>>();
  for (const c of lugares) porNome.set(chaveConcelho(c.nome), [...(porNome.get(chaveConcelho(c.nome)) ?? []), c.codigo]);
  for (const c of d.contratos) for (const l of c[9]) if (codigos[l]) { const m = vistos.get(d.nomes[c[5]][0]) ?? vistos.set(d.nomes[c[5]][0], new Map()).get(d.nomes[c[5]][0])!; m.set(codigos[l]!, (m.get(codigos[l]!) ?? 0) + 1); }
  const daCamara = (i: number): string | null => {
    const [k] = d.nomes[i], n = nome.get(k)!;
    if (sede.has(k)) return sede.get(k)!;
    const c = PREFIXO.test(n) ? chavesDoMunicipio(n.replace(PREFIXO, "")).flatMap((x) => porNome.get(x) ?? []) : [], u = [...new Set(c)];
    const r = u.length === 1 ? u[0] : u.sort((a, b) => (vistos.get(k)?.get(b) ?? 0) - (vistos.get(k)?.get(a) ?? 0)).find((x) => vistos.get(k)?.get(x)) ?? null;
    sede.set(k, r); return r;
  };
  const totais = epocas.map(() => Array.from({ length: N }, () => [0, 0] as [number, number])), porConcelho: Record<string, ContratoNatal[]> = {}, dias: DadosNatal["dias"] = {}, por: Record<string, EpocaNatal> = {};
  let comDia = 0, semConcelho = 0, publicadosDepois = 0;
  for (const c of linhas) {
    const t = totais[c[3] - 2012][cat[c[4]]]; t[0]++; t[1] += c[7];
    if (c[2]) { comDia++; const m = c[2].slice(5); if (m >= "10-01" || m <= "01-31") { const x = (dias[m] ??= [0, 0]); x[0]++; x[1] += c[7]; } }
    if (c[1] >= `${c[3]}-${festa}`) publicadosDepois++;
    const registo = [...new Set(c[9].flatMap((x) => codigos[x] ?? []))], casa = registo.length ? null : daCamara(c[5]), onde = casa ? [casa] : registo;
    if (onde.length === 1) (porConcelho[onde[0]] ??= []).push(limpo(c)); else semConcelho++;
  }
  for (const a of epocas) {
    const l = linhas.filter((c) => c[3] === a), mapa: EpocaNatal["mapa"] = {};
    for (const [k, x] of Object.entries(porConcelho)) { const y = x.filter((c) => c[2] === a); if (y.length) mapa[k] = [y.length, y.reduce((s, c) => s + c[4], 0)]; }
    por[a] = { mapa, maiores: [...l].sort((x, y) => y[7] - x[7]).slice(0, TOPO).map(limpo), ...listas(l) };
  }
  for (const l of Object.values(porConcelho)) l.sort((a, b) => b[2] - a[2] || b[4] - a[4]);
  return { ate: d.ate, atualizado: d.atualizado, url: d.url, epocas, totais, pais: { epocas: por, desde: listas(linhas) }, porConcelho, dias, n: linhas.length, comDia, semConcelho, publicadosDepois };
}

export const somaEpoca = (l: [number, number][]) => l.reduce((s, x) => [s[0] + x[0], s[1] + x[1]] as [number, number], [0, 0] as [number, number]);

export async function analiseNatal(d: DadosNatal): Promise<Achado[]> {
  const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" }), u = d.epocas.length - 1, r: Achado[] = [], nomes = new Map((await concelhos()).map((c) => [c.codigo, c.nome]));
  const [qa, va] = somaEpoca(d.totais[u]), [qb, vb] = somaEpoca(d.totais[u - 1]), ano = d.epocas[u];
  r.push({ destaque: euros(va), texto: `Para o Natal de ${ano} já estão no Portal BASE **${n(qa)} contratos**, no valor de ${euros(va)}. No de ${ano - 1} foram ${n(qb)}, no valor de ${euros(vb)}.` });
  const l = d.totais[u][0]; r.push({ destaque: percentagem((l[1] / va) * 100), texto: `As **luzes e a decoração** levam ${percentagem((l[1] / va) * 100)} do valor de ${ano}: ${euros(l[1])}, em ${n(l[0])} contratos.` });
  const e = d.pais.epocas[ano], [emp] = e.empresas, topo = Object.entries(e.mapa).sort((a, b) => b[1][1] - a[1][1]).slice(0, 3);
  r.push({ destaque: euros(topo[0][1][1]), texto: `Os concelhos com mais despesa contratada para o Natal de ${ano} são **${topo.map(([k, x]) => `${nomes.get(k)} (${euros(x[1])})`).join("**, **").replace(/\*\*, \*\*([^,]*)$/, "** e **$1")}**.` });
  if (emp) r.push({ destaque: n(emp[2]), texto: `A empresa que mais vendeu para o Natal de ${ano} foi a **${emp[0].replace(/\.$/, "")}**, com ${n(emp[2])} contratos com ${n(emp[3] ?? 0)} entidades, no valor de ${euros(emp[1])}.` });
  const tarde = Object.entries(d.dias).reduce((s, [k, x]) => s + (k >= "12-25" || k <= "01-31" ? x[0] : 0), 0);
  r.push({ destaque: n(tarde), texto: `Desde 2012, **${n(tarde)} contratos** foram assinados de 25 de dezembro a 31 de janeiro, com o dia de Natal já passado: ${percentagem((tarde / d.comDia) * 100)} dos que têm data.` });
  r.push({ destaque: percentagem((d.publicadosDepois / d.n) * 100), texto: `Em ${percentagem((d.publicadosDepois / d.n) * 100)} dos contratos, a publicação no Portal BASE só aconteceu **do dia de Natal em diante**.` });
  return r;
}
