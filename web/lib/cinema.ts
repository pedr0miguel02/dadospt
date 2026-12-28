/** Lê data/temas/cinema.json (INE) para a página do cinema. Só no servidor. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { type DadosCinema, parteDe } from "./cinemaTipos";

type Ficheiro = DadosCinema & { fonte: string; url: string; atualizado: string };
let c: Ficheiro | null | undefined;
export function dadosCinema(): Ficheiro | null {
  if (c !== undefined) return c;
  const f = path.join(process.cwd(), "..", "data", "temas", "cinema.json");
  return (c = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as Ficheiro) : null);
}

const NOMES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export function analiseCinema(d: DadosCinema): Achado[] {
  const n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 }), n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }), out: Achado[] = [];
  const L = d.longo, u = L.anos.length - 1, e = L.espectadores, max = e.reduce<number>((m, v, i) => ((v ?? 0) > (e[m] ?? 0) ? i : m), 0);
  out.push({ destaque: `${n1(e[max]! / 1000)} milhões`, texto: `Maior número de bilhetes num só ano, em **${L.anos[max]}**. Em ${L.anos[u]} foram ${n1(e[u]! / 1000)} milhões.` });
  const O = d.origem, k = O.anos.length - 1, T = O.espectadores.T[k]!;
  out.push({ destaque: `${n1((parteDe(O.espectadores, "PT", k) / T) * 100)} %`, texto: `dos espectadores de ${O.anos[k]} foram ver um **filme português**, sem contar as coproduções com outros países. Os filmes exclusivamente dos Estados Unidos tiveram ${n1((parteDe(O.espectadores, "US", k) / T) * 100)} %.` });
  const R = d.regioes, r = R.anos.length - 1, l = Object.keys(R.nomes).filter((x) => x !== "PT"), oc = l.filter((x) => R.ocupacao[x]?.[r] != null).sort((a, b) => R.ocupacao[b][r]! - R.ocupacao[a][r]!);
  out.push({ destaque: `${n0(R.ocupacao.PT[r]!)} em 100`, texto: `Lugares ocupados, em média, numa sessão de ${R.anos[r]}. A região com maior taxa de ocupação foi **${R.nomes[oc[0]]}** (${n1(R.ocupacao[oc[0]][r]!)} em 100).` });
  const s = l.reduce((t, x) => t + (["1A0", "11A"].includes(x) ? R.espectadores[x][r]! : 0), 0);
  out.push({ destaque: `${n0((s / R.espectadores.PT[r]!) * 100)} %`, texto: `dos bilhetes de ${R.anos[r]} foram vendidos na **Grande Lisboa e na Área Metropolitana do Porto**.` });
  const M = d.meses, p = M.regioes.PT, melhor = p.reduce<number>((m, v, i) => ((v ?? 0) > (p[m] ?? 0) ? i : m), 0), [a, me] = M.meses[melhor].split("-").map(Number);
  out.push({ destaque: `${n1(p[melhor]! / 1e6)} milhões`, texto: `de espectadores em **${NOMES[me - 1]} de ${a}**, o melhor mês desde ${M.meses[0].slice(0, 4)}.` });
  const ec = L.ecras, i0 = ec.findIndex((v) => v !== null);
  out.push({ destaque: n0(ec[u]!), texto: `Ecrãs de cinema em ${L.anos[u]}, em ${n0(L.recintos[u]!)} recintos. Em ${L.anos[i0]} eram ${n0(ec[i0]!)} ecrãs, em ${n0(L.recintos[i0]!)} recintos.` });
  return out;
}
