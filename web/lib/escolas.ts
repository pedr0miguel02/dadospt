/** Lê data/temas/escolas.json e prepara o que a página usa. Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { type DadosEscolas, type Escola, type NivelEscola, NIVEIS_ESCOLA, type PontoEscola } from "./escolasTipos";

let cache: DadosEscolas | null | undefined;
export function dadosEscolas(): DadosEscolas | null {
  if (cache !== undefined) return cache;
  const f = path.join(process.cwd(), "..", "data", "temas", "escolas.json");
  return (cache = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosEscolas) : null);
}

export const pontosEscolas = (d: DadosEscolas, n: NivelEscola): PontoEscola[] => d.escolas.flatMap((e) => { const c = e.n[n]?.cte; return c?.some((x) => x[1] !== null && x[2] !== null) ? [[e.id, e.nome, e.c, c] as PontoEscola] : []; });
export const escolasDoConcelho = (d: DadosEscolas, c: string): Escola[] => d.escolas.filter((e) => e.c === c);

const n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" });

export function analiseEscolas(d: DadosEscolas, nomeConcelho: (c: string) => string): Achado[] {
  const out: Achado[] = [], p = d.pais;
  const ult = (n: NivelEscola) => p[n].cte[p[n].cte.length - 1][1], ano = d.anos.sc[d.anos.sc.length - 1];
  out.push({ destaque: `${n1(ult("sc"))} %`, texto: `Dos alunos dos cursos científico-humanísticos, **${n1(ult("sc"))} % concluíram o secundário em três anos** (${ano}). Nos profissionais foram ${n1(ult("sp"))} %; no 1.º ciclo, ${n1(ult("b1"))} % concluíram em quatro anos.` });
  const a = p.b3.ase!, b = p.b3.sem_ase!, k = a.v.length - 1;
  out.push({ destaque: `${n1(b.v[k][1]! - a.v[k][1]!)} p.p.`, texto: `Diferença, no 3.º ciclo, entre os alunos **com e sem ação social escolar**: ${n1(a.v[k][1]!)} % e ${n1(b.v[k][1]!)} % concluem em três anos (${a.anos[k]}).` });
  const f = p.b1.fora!, q = f.v.length - 1;
  out.push({ destaque: `${n1(f.v[q][1]!)} %`, texto: `Entre os alunos **estrangeiros**, ${n1(f.v[q][1]!)} % concluíram o 1.º ciclo em quatro anos, em comparação com ${n1(f.v[0][1]!)} % dois anos antes. Eram ${n0(f.v[q][0]!)} na amostra, mais ${n0(f.v[q][0]! - f.v[0][0]!)}.` });
  const s = pontosEscolas(d, "sc").filter((x) => { const c = x[3][x[3].length - 1]; return c[1] !== null && c[2] !== null; });
  const acima = s.filter((x) => { const c = x[3][x[3].length - 1]; return c[1]! >= c[2]!; }).length;
  out.push({ destaque: n0(acima), texto: `**${n0(acima)} das ${n0(s.length)} escolas** com cursos científico-humanísticos e valores publicados tiveram um resultado igual ou superior à média do país para alunos com um perfil semelhante.` });
  const sempre = s.filter((x) => x[3].length >= 4 && x[3].every((c) => c[1] !== null && c[2] !== null && c[1] > c[2])).length;
  out.push({ destaque: n0(sempre), texto: `Escolas secundárias com um resultado **superior ao esperado em todos os anos** desde ${d.anos.sc[0]}.` });
  const con = Object.entries(d.concelhos).flatMap(([c, v]) => { const x = v.b3?.[v.b3.length - 1]; return x && x[0] !== null && x[0] >= 100 && x[1] !== null && x[2] !== null ? [[c, x[1] - x[2], x[1]] as const] : []; }).sort((x, y) => y[1] - x[1]);
  if (con.length > 10) out.push({ destaque: `+${n1(con[0][1])} p.p.`, texto: `Entre os concelhos com cem ou mais alunos na amostra, **${nomeConcelho(con[0][0])}** é o que tem a maior diferença positiva em relação ao esperado no 3.º ciclo, seguido de ${nomeConcelho(con[1][0])} e ${nomeConcelho(con[2][0])}.` });
  return out;
}
export const niveisComDados = (d: DadosEscolas) => NIVEIS_ESCOLA.filter((n) => d.pais[n.id]?.cte.length);
