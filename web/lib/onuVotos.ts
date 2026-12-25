/**
 * As votações da ONU, lidas na compilação: a Assembleia Geral (data/organizacoes/onu-assembleia.json), com o voto de cada país, e o Conselho de
 * Segurança (onu-conselho.json). O que a página precisa logo vai no HTML; o resto sai em ficheiros (app/dados/onu) que só se pedem quando fazem falta.
 */
import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

import { geoAzimuthalEquidistant, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection } from "topojson-specification";

import { MUNDO, PONTOS_MUNDO } from "./mapaMundo";
import { MEMBROS } from "./onuMembros";
import { ANTIGOS, type ListaVotos, type MapaMundoONU, type Resultado, type VotoAG, type VotoCS } from "./onuVotosTipos";

interface Assembleia { edicao: string; paises: string[]; titulos: [string, string | null][]; votos: [string, string, number, number, number, number, number, string][] }
type LinhaCS = [string, string, string, string, Resultado, string[], string[], string[], string[], number | null];
interface Conselho { resolucoes: LinhaCS[]; chumbados: LinhaCS[] }
const ler = <T,>(f: string): T => JSON.parse(readFileSync(path.join(process.cwd(), "..", "data", "organizacoes", f), "utf-8"));
let ag: Assembleia | null = null, cs: Conselho | null = null;
export const assembleia = () => (ag ??= ler<Assembleia>("onu-assembleia.json"));
export const conselho = () => (cs ??= ler<Conselho>("onu-conselho.json"));

/** Quantas vezes Portugal votou a favor, se absteve, votou contra e não votou, em cada ano. */
export function portugalPorAno(): { ano: number; Y: number; A: number; N: number; X: number }[] {
  const d = assembleia(), pt = d.paises.indexOf("PT"), m = new Map<number, { ano: number; Y: number; A: number; N: number; X: number }>();
  for (const v of d.votos) { const l = v[7][pt] as "Y" | "A" | "N" | "X" | "-"; if (l === "-") continue; const a = +v[0].slice(0, 4), x = m.get(a) ?? { ano: a, Y: 0, A: 0, N: 0, X: 0 }; x[l]++; m.set(a, x); }
  return [...m.values()].sort((a, b) => a.ano - b.ano);
}

/** Em cada ano, quantas vezes cada país votou como Portugal, e em quantas votações votaram os dois: { ano: { país: [iguais, juntas] } }. */
export function acordoPorAno(): Record<number, Record<string, [number, number]>> {
  const d = assembleia(), pt = d.paises.indexOf("PT"), s: Record<number, Record<string, [number, number]>> = {};
  for (const v of d.votos) {
    const p = v[7][pt]; if (p === "-" || p === "X") continue;
    const ano = (s[+v[0].slice(0, 4)] ??= {});
    d.paises.forEach((c, i) => { const l = v[7][i]; if (l === "-" || l === "X" || i === pt || c === "DD" || c === "YD") return; const x = (ano[ANTIGOS[c]?.[0] ?? c] ??= [0, 0]); x[1]++; if (l === p) x[0]++; });
  }
  return s;
}

/** O mundo visto do Polo Norte, até aos 60 graus sul: cada país com a sua forma e os muito pequenos num ponto. Uma caixa de 1000 por 1000, com o polo ao centro. */
export function mapaPolar(): MapaMundoONU {
  const col = MUNDO.objects.paises as unknown as GeometryCollection, m = MUNDO as never, proj = geoAzimuthalEquidistant().rotate([0, -90]).scale(496 / ((150 * Math.PI) / 180)).translate([500, 500]).clipAngle(150).precision(0.6), risca = geoPath(proj).digits(1);
  const formas = col.geometries.flatMap((g) => { const id = String(g.id), d = id === "AQ" ? null : risca(feature(m, g as never) as unknown as GeoPermissibleObjects); return d ? [[id, d] as [string, string]] : []; }), tem = new Set(formas.map((f) => f[0]));
  const pontos = Object.entries(PONTOS_MUNDO).filter(([c]) => MEMBROS[c] && !tem.has(c)).map(([c, lugar]) => { const [x, y] = proj(lugar as [number, number])!; return [c, Math.round(x * 10) / 10, Math.round(y * 10) / 10] as [string, number, number]; });
  return { formas, pontos };
}

/** Tudo o que se pode procurar: as duas listas, com os títulos à parte porque muitos se repetem de ano para ano. */
export function listaDeVotos(): ListaVotos {
  const d = assembleia(), pt = d.paises.indexOf("PT"), c = conselho(), mesas: string[] = [], qual = new Map<string, number>();
  const mesa = (x: string[]) => { const k = x.join(" "); if (!k) return -1; let i = qual.get(k); if (i === undefined) { i = mesas.length; qual.set(k, i); mesas.push(k); } return i; };
  return {
    titulos: d.titulos, ag: d.votos.map(([dia, res, t, s, n, a, id, l]) => [dia, res.replace("A/RES/", ""), t, s, n, a, id, l[pt]] as VotoAG),
    mesas, cs: [...c.resolucoes, ...c.chumbados].map(([dia, codigo, en, titulo, r, contra, abst, fora, quem, id]) => [dia, codigo, en, titulo, r, contra.join(" "), abst.join(" "), fora.join(" "), mesa(quem), id] as VotoCS),
  };
}
/** Uma linha por votação da Assembleia Geral, pela mesma ordem da lista, com uma letra por país; a primeira linha diz que países são. */
export const letrasDosVotos = () => `${assembleia().paises.join(" ")}\n${assembleia().votos.map((v) => v[7]).join("\n")}\n`;
/** Até onde vão os votos: a edição da biblioteca e o dia da última votação da Assembleia Geral; e a última resolução do Conselho de Segurança. */
export const votacoesOnu = () => { const a = assembleia(), c = conselho(); return { edicao: a.edicao, ultima: a.votos.at(-1)![0], assembleia: a.votos.length, conselho: c.resolucoes.length, chumbados: c.chumbados.length, ultimaCS: c.resolucoes.at(-1)![0] }; };
