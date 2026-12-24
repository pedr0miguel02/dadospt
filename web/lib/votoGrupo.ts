/** Os votos de um distrito (ou da soma dos concelhos de uma região) em todas as legislativas, por partido. */
import "server-only";

import type { DadosVoto } from "@/components/territorio/VotoGrupo";

import { nacionais } from "./eleicoes";
import { dataPorExtenso, participacao, pctBrancos, pctNulos, porPartido, somar, type Resultado } from "./eleicoesCalc";
import { corVar, ordemEspetro, partido } from "./partidos";
import TAMANHOS from "./simbolosPartidos.json";

const SIMBOLOS = TAMANHOS as unknown as Record<string, [number, number]>;
export function simbolo(id: string, altura = 20): [string, number, number] | null {
  const real = id === "cdu" ? "pcp" : id;
  const t = SIMBOLOS[real];
  if (!t) return null;
  const w = Math.min(Math.round((t[0] / t[1]) * altura), 40);
  return [`/partidos/${real}.webp`, w, Math.round((w * t[1]) / t[0])];
}

export function votoDoGrupo(codigos: string[], distrito: string | null): DadosVoto | null {
  const anos = nacionais("legislativas").eleicoes.flatMap((e) => {
    const r: Resultado | undefined = distrito ? e.distritos?.[distrito] : somar("", codigos.map((c) => e.concelhos?.[c]).filter((x): x is Resultado => !!x));
    return r && Object.keys(r.votos ?? {}).length ? [{ e, r, ps: porPartido(r) }] : [];
  });
  if (anos.length < 3) return null;
  const maximo = new Map<string, number>();
  for (const a of anos) for (const p of a.ps) maximo.set(p.id, Math.max(maximo.get(p.id) ?? 0, p.pct));
  // Os que chegaram a 4 % pelo menos numa eleição, e os que elegeram alguém; os outros juntam-se
  const ids = [...maximo].filter(([id, m]) => m >= 4 || (distrito && anos.some((a) => a.ps.some((p) => p.id === id && p.mandatos > 0)))).map(([id]) => id).sort((a, b) => ordemEspetro(a) - ordemEspetro(b));
  const r1 = (v: number) => Math.round(v * 10) / 10;
  return {
    eleicoes: anos.map((a) => { const p = participacao(a.r); return { id: a.e.id, data: dataPorExtenso(a.e.data), participacao: p === null ? null : r1(p) }; }),
    partidos: ids.map((id) => {
      const p = partido(id);
      const de = (a: (typeof anos)[number]) => a.ps.find((x) => x.id === id);
      return { id, sigla: p.sigla, nome: p.nome, cor: corVar(id), simbolo: simbolo(id), pct: anos.map((a) => { const x = de(a); return x ? r1(x.pct) : null; }), mandatos: anos.map((a) => de(a)?.mandatos ?? 0) };
    }),
    restantes: anos.map((a) => r1(a.ps.filter((p) => !ids.includes(p.id)).reduce((t, p) => t + p.pct, 0))),
    brancos: anos.map((a) => { const [b, n] = [pctBrancos(a.r), pctNulos(a.r)]; return b === null && n === null ? null : r1((b ?? 0) + (n ?? 0)); }),
    comMandatos: !!distrito,
  };
}
