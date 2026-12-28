/** Lê data/temas/areas-protegidas.json (scripts/preparar-areas-protegidas.py). Só no servidor. */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import type { Area, DadosAreas, Especie } from "./areasProtegidasTipos";
import { nomeInteiro } from "./areasProtegidasTipos";

export interface DadosComFormas extends Omit<DadosAreas, "areas" | "especies"> { areas: (Area & { d: string })[]; especies: (Especie & { d: string })[] }
let cache: DadosComFormas | null | undefined;
export function dadosAreas(): DadosComFormas | null {
  if (cache === undefined) { const f = path.join(process.cwd(), "..", "data", "temas", "areas-protegidas.json"); cache = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosComFormas) : null; }
  return cache;
}

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }).replace(/\s/g, "\u00a0"), n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1, minimumFractionDigits: 1 });

export function analiseAreas(d: DadosComFormas, nomes: Map<string, { nome: string }>): Achado[] {
  const r: Achado[] = [], c = d.areas.filter((a) => a.regiao === "continente"), soma = (a: Area) => Object.values(a.ardeu).reduce((t, v) => t + v, 0), grandes = c.filter((a) => a.ha! > 5000);
  r.push({ destaque: `${n1((d.protegida / d.terra) * 100)} %`, texto: `Percentagem do continente dentro de uma **área protegida**: ${n0(d.protegida)} km², em ${c.length} áreas.` });
  const maior = [...d.areas].filter((a) => a.ha !== null).sort((a, b) => b.ha! - a.ha!)[0], maiorC = [...c].sort((a, b) => b.ha! - a.ha!)[0];
  r.push({ destaque: `${n0(maior.ha! / 100)} km²`, texto: `A maior área protegida do país é quase toda **mar**: a ${nomeInteiro(maior)}, na Madeira. No continente, é o ${nomeInteiro(maiorC)}, com ${n0(maiorC.ha! / 100)} km².` });
  const voltas = grandes.map((a) => ({ a, v: soma(a) / a.ha! })).sort((x, y) => y.v - x.v)[0];
  r.push({ destaque: `${n1(voltas.v)} vezes`, texto: `Desde ${d.fogos[0]}, a área ardida nas **${voltas.a.nome}** equivale a ${n1(voltas.v)} vezes a sua área. Alguns terrenos arderam várias vezes.` });
  const pior = grandes.flatMap((a) => Object.entries(a.ardeu).map(([y, v]) => ({ a, y, p: (v / a.ha!) * 100 }))).sort((x, y) => y.p - x.p)[0];
  r.push({ destaque: `${n0(pior.p)} %`, texto: `Percentagem ardida da **${pior.a.nome}** num só ano, ${pior.y}. É o pior ano de todas as áreas com mais de 50 km².` });
  const cheios = d.concelhos.filter((x) => x[1] >= 99.5).map((x) => nomes.get(x[0])?.nome ?? x[0]), sem = 278 - d.concelhos.length;
  if (cheios.length) r.push({ destaque: String(cheios.length), texto: `concelhos ficam **inteiros** dentro de uma área protegida: ${cheios.length > 1 ? `${cheios.slice(0, -1).join(", ")} e ${cheios[cheios.length - 1]}` : cheios[0]}. Outros ${n0(sem)} do continente não têm nenhuma.` });
  const novas = c.filter((a) => a.ano >= 2010);
  r.push({ destaque: String(novas.length), texto: `áreas do continente foram criadas **desde 2010**. A maior é o ${nomeInteiro([...novas].sort((a, b) => b.ha! - a.ha!)[0])}.` });
  return r;
}
