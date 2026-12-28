/** Lê data/temas/cursos.json e prepara o que cada página usa. Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { chaveNome, type Curso, type DadosCursos, idEscola, type LinhaProcura, nomeEscola, type PontoCurso } from "./cursosTipos";

let cache: DadosCursos | null | undefined;
export function dadosCursos(): DadosCursos | null {
  if (cache !== undefined) return cache;
  const f = path.join(process.cwd(), "..", "data", "temas", "cursos.json");
  return (cache = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosCursos) : null);
}

const parte = (n: number | null | undefined, t: number | null | undefined) => (n === null || n === undefined || !t ? null : Math.round((n / t) * 1000) / 10);

/** Os cursos com nota de entrada pelo concurso nacional em algum dos anos. */
export function pontos(d: DadosCursos): PontoCurso[] {
  return d.cursos.filter((c) => c.notas?.some(Boolean)).map((c) => ({
    id: c.id, nome: c.nome, escola: idEscola(c.id), area: c.area, distrito: c.distrito, grau: c.grau, notas: c.notas!.map((n) => (n ? n[0] : null)),
    ficou: c.depois && (c.depois[0] ?? 0) >= 10 ? (c.depois[2] ?? null) : null, saiu: c.depois && (c.depois[0] ?? 0) >= 10 ? (c.depois[5] ?? null) : null, tempo: c.fim && (c.fim[0] ?? 0) >= 10 ? (c.fim[1] ?? null) : null,
    desemprego: c.desemprego?.[1] ?? null, mulheres: c.sexo && (c.sexo[0] ?? 0) >= 10 ? parte(c.sexo[2], c.sexo[0]) : null,
    fora: c.origem && (c.sexo?.[0] ?? 0) >= 10 ? parte(c.origem[1], c.sexo?.[0]) : null, inscritos: c.sexo?.[0] ?? 0,
  }));
}

export const linhasProcura = (d: DadosCursos): LinhaProcura[] => d.cursos.map((c) => [c.id, c.nome, nomeEscola(d.escolas[idEscola(c.id)]), c.grau]);
export const cursosDaEscola = (d: DadosCursos, escola: string): Curso[] => d.cursos.filter((c) => idEscola(c.id) === escola);

const n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" });

export function analiseCursos(d: DadosCursos): Achado[] {
  const p = pontos(d), k = d.anos.length - 1, ano = d.anos[k], out: Achado[] = [];
  const com = p.filter((x) => x.notas[k] !== null).sort((a, b) => b.notas[k]! - a.notas[k]!);
  const esc = (x: PontoCurso) => d.escolas[x.escola][0];
  const [a, b, c] = com;
  out.push({ destaque: n1(a.notas[k]!), texto: `**${a.nome}**, ${esc(a)}, teve a nota média de entrada mais alta de ${ano}. Seguem-se ${b.nome}, ${esc(b)} (${n1(b.notas[k]!)}), e ${c.nome}, ${esc(c)} (${n1(c.notas[k]!)}).` });
  const alto = com.filter((x) => x.notas[k]! >= 18).length, baixo = com.filter((x) => x.notas[k]! < 12).length;
  out.push({ destaque: n0(alto), texto: `Dos ${n0(com.length)} cursos com alunos colocados pelo concurso nacional em ${ano}, **${n0(alto)} tiveram média de entrada de 18 ou mais**. Em ${n0(baixo)}, a média ficou abaixo de 12.` });
  const antes = d.anos.indexOf(2019) >= 0 ? d.anos.indexOf(2019) : 0;
  const sobe = p.filter((x) => x.notas[k] !== null && x.notas[antes] !== null && (d.cursos.find((y) => y.id === x.id)?.notas?.[k]?.[2] ?? 0) >= 15).sort((x, y) => (y.notas[k]! - y.notas[antes]!) - (x.notas[k]! - x.notas[antes]!))[0];
  if (sobe) out.push({ destaque: `+${n1(sobe.notas[k]! - sobe.notas[antes]!)}`, texto: `**${sobe.nome}**, ${esc(sobe)}, teve a maior subida desde ${d.anos[antes]}: de ${n1(sobe.notas[antes]!)} para ${n1(sobe.notas[k]!)}.` });
  const cheio = p.filter((x) => x.ficou !== null), todos = cheio.filter((x) => x.ficou === 100).length;
  out.push({ destaque: n0(todos), texto: `Em **${n0(todos)} dos ${n0(cheio.length)} cursos** com dez ou mais novos alunos, todos os alunos continuavam no mesmo curso um ano depois.` });
  const des = p.filter((x) => x.desemprego !== null), zero = des.filter((x) => x.desemprego === 0).length, pior = [...des].sort((x, y) => y.desemprego! - x.desemprego!)[0];
  if (pior) out.push({ destaque: n0(zero), texto: `**${n0(zero)} dos ${n0(des.length)} cursos** com valor publicado não tinham nenhum diplomado recente inscrito nos centros de emprego. O valor mais alto é o de ${pior.nome}, ${esc(pior)}: ${n1(pior.desemprego!)} %.` });
  const mul = p.filter((x) => x.mulheres !== null && x.inscritos >= 100).sort((x, y) => y.mulheres! - x.mulheres!), m = mul[0], h = mul[mul.length - 1];
  if (m && h) out.push({ destaque: `${n1(m.mulheres!)} %`, texto: `Entre os cursos com 100 ou mais alunos, o que tem maior percentagem de mulheres é **${m.nome}**, ${esc(m)}. O que tem menor percentagem é ${h.nome}, ${esc(h)}: ${n1(h.mulheres!)} %.` });
  return out;
}

/** Os nomes de curso que existem em três ou mais escolas, para a comparação. */
export function nomesComuns(d: DadosCursos): string[] {
  const m = new Map<string, { nome: string; n: number }>();
  for (const x of pontos(d)) { const c = chaveNome(x.nome), y = m.get(c); if (y) y.n++; else m.set(c, { nome: x.nome, n: 1 }); }
  return [...m.values()].filter((x) => x.n >= 3).map((x) => x.nome).sort((a, b) => a.localeCompare(b, "pt"));
}
