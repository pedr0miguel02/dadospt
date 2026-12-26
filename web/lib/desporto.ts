/** Lê data/temas/desporto.json (INE, com dados do IPDJ). Só na compilação. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { minuscula, quota, soma, type DadosDesporto } from "./desportoTipos";
import { listar, type DadosMedalhas } from "./medalhasArrumacao";

let c: DadosDesporto | null | undefined;
export function dadosDesporto(): DadosDesporto | null {
  if (c !== undefined) return c;
  const f = path.join(process.cwd(), "..", "data", "temas", "desporto.json");
  return (c = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosDesporto) : null);
}
/** As medalhas olímpicas (Comité Olímpico de Portugal), copiadas à mão depois de cada edição dos Jogos: catalogo/atualizacoes-manuais.json. */
export const dadosMedalhas = (): DadosMedalhas => JSON.parse(readFileSync(path.join(process.cwd(), "..", "data", "temas", "medalhas-olimpicas.json"), "utf-8"));

/** As medalhas: quantas do atletismo, e quantas desde 2004. */
function achadoMedalhas(m: DadosMedalhas): Achado {
  const l = listar(m), atl = l.filter((x) => x.modalidade === "Atletismo"), ouro = atl.filter((x) => x.metal === "ouro").length, recentes = l.filter((x) => x.ano >= 2004).length;
  return { destaque: String(l.length), texto: `Portugal ganhou **${l.length} medalhas olímpicas**, das quais ${atl.length} no atletismo, que tem ${ouro} das ${m.totais.ouro} medalhas de ouro. Das ${l.length}, ${recentes} foram ganhas desde 2004.` };
}

export function analiseDesporto(d: DadosDesporto, m: DadosMedalhas): Achado[] {
  const n = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" }), p = (v: number) => `${Math.round(v)} %`, u = d.anos.length - 1, ano = d.anos[u], a0 = d.anos[0], T = d.praticantes.Total, mods = Object.keys(d.praticantes).filter((m) => m !== "Total" && m !== "Outras"), r: Achado[] = [];
  r.push(achadoMedalhas(m));
  r.push({ destaque: n(soma(T[u])), texto: `Em ${ano} havia **${n(soma(T[u]))} inscrições** em federações desportivas. Em ${a0} eram ${n(soma(T[0]))}.` });
  const fut = soma(d.praticantes.Futebol[u]); r.push({ destaque: p((fut / soma(T[u])) * 100), texto: `**O futebol tem ${n(fut)} praticantes**, ${p((fut / soma(T[u])) * 100)} do total. Em ${a0} eram ${n(soma(d.praticantes.Futebol[0]))}, ${p((soma(d.praticantes.Futebol[0]) / soma(T[0])) * 100)}.` });
  r.push({ destaque: p(quota(T[u])), texto: `**${p(quota(T[u]))} dos praticantes são mulheres**; em ${a0} eram ${p(quota(T[0]))}.` });
  const q = [...mods].sort((a, b) => quota(d.praticantes[b][u]) - quota(d.praticantes[a][u])), [mais, menos] = [q[0], q[q.length - 1]];
  r.push({ destaque: mais, texto: `A modalidade com a percentagem mais alta de mulheres é **${minuscula(mais)}** (${p(quota(d.praticantes[mais][u]))}). A percentagem mais baixa é a de ${minuscula(menos)} (${p(quota(d.praticantes[menos][u]))}).` });
  const cresce = [...mods].sort((a, b) => soma(d.praticantes[b][u]) - soma(d.praticantes[b][0]) - (soma(d.praticantes[a][u]) - soma(d.praticantes[a][0])))[0], perde = mods.filter((m) => soma(d.praticantes[m][u]) < soma(d.praticantes[m][0])).sort((a, b) => soma(d.praticantes[a][u]) - soma(d.praticantes[a][0]) - (soma(d.praticantes[b][u]) - soma(d.praticantes[b][0])));
  r.push({ destaque: `+${n(soma(d.praticantes[cresce][u]) - soma(d.praticantes[cresce][0]))}`, texto: `A modalidade com maior aumento de praticantes desde ${a0} foi **${minuscula(cresce)}**: de ${n(soma(d.praticantes[cresce][0]))} para ${n(soma(d.praticantes[cresce][u]))}.` });
  if (perde.length) r.push({ destaque: n(perde.length), texto: `${perde.length === 1 ? "Apenas uma modalidade perdeu" : `**${n(perde.length)} modalidades perderam** `}praticantes no mesmo período: ${perde.map((m) => `${minuscula(m)} (menos ${n(soma(d.praticantes[m][0]) - soma(d.praticantes[m][u]))})`).join(", ").replace(/, ([^,]*)$/, " e $1")}.` });
  return r;
}
