/** Lê data/temas/carta-social.json e escreve as frases da página das creches e dos lares. Só no servidor. */
import "server-only";

import type { Achado } from "@/components/Analise";

import { type DadosCreches, num, pct } from "./creches";
import { lerDados } from "./estradasDados";

export const dadosCreches = () => lerDados<DadosCreches>("temas/carta-social.json");

/** Meta europeia (Barcelona) para 2030: lugar para 45 % das crianças com menos de 3 anos. */
export const META_CRECHES = 45;

export function analiseCreches(d: DadosCreches, nomes: Record<string, string>): Achado[] {
  const u = d.anos.length - 1, ano = d.anos[u], de = d.anos[0], c = d.continente, r = d.redes;
  const lista = (t: "creche" | "lar") => Object.entries(d.concelhos).map(([k, x]) => ({ k, n: nomes[k] ?? d.nomes[k], v: x[t][u] })).filter((x) => x.v && x.v[1] > 0).sort((a, b) => (a.v![3] ?? 0) - (b.v![3] ?? 0));
  const cr = lista("creche"), la = lista("lar"), acima = Object.values(d.concelhos).filter((x) => (x.creche[u]?.[3] ?? 0) >= META_CRECHES).length, sem = Object.entries(d.concelhos).filter(([, x]) => !x.creche[u]?.[1]).map(([k]) => nomes[k] ?? d.nomes[k]);
  const novos = r.lar[u]!.total[1] - r.lar[0]!.total[1], topo = d.anos.map((a, k) => ({ a, v: c.lar[k]?.[0] ?? 0 })).sort((a, b) => b.v - a.v)[0];
  return [
    { destaque: pct(c.creche[u]![0], 1), texto: `Lugares em creche por cada 100 crianças com menos de 3 anos no fim de ${ano}. Em ${de} eram ${pct(c.creche[0]![0], 1)}. A meta europeia para 2030 é ${pct(META_CRECHES)}, e **${num(acima)} dos ${num(Object.keys(d.concelhos).length)} concelhos** já a atingiram.` },
    { destaque: cr[0].n, texto: `Concelho com lugar em creche para **${num(cr[0].v![3]!, 0)} em cada 100 crianças** com menos de 3 anos, a taxa mais baixa entre os concelhos com creche.${sem.length ? ` Em ${sem.join(" e ")} não há nenhuma.` : ""}` },
    { destaque: num(novos), texto: `Aumento do número de lugares em lar desde ${de}. O número de pessoas com 75 ou mais anos também cresceu: a taxa de cobertura chegou a ${pct(topo.v, 1)} em ${topo.a} e é atualmente de **${pct(c.lar[u]![0], 1)}**.` },
    { destaque: la[0].n, texto: `Concelho com lugar em lar para **${num(la[0].v![3]!, 1)} em cada 100 pessoas** com 75 ou mais anos, a taxa mais baixa do continente. A mais alta é a de ${la.at(-1)!.n}, com ${num(la.at(-1)!.v![3]!, 1)}.` },
    { destaque: pct(c.dia[u]![1], 1), texto: `Dos lugares em centro de dia estavam ocupados no fim de ${ano}. Em ${de} eram ${pct(c.dia[0]![1], 1)} e em 2021, com a pandemia, ${pct(c.dia[d.anos.indexOf(2021)]![1], 1)}. Nos lares, a ocupação é de **${pct(c.lar[u]![1], 1)}**.` },
    { destaque: pct((r.creche[u]!.lucrativa[1] / r.creche[u]!.total[1]) * 100, 1), texto: `Dos lugares em creche são de empresas. Os outros são de instituições de solidariedade ou públicos. Nos lares, as empresas têm **${pct((r.lar[u]!.lucrativa[1] / r.lar[u]!.total[1]) * 100, 1)}** dos lugares.` },
  ];
}
