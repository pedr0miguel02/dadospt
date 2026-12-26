/** O lugar de Portugal nos indicadores do Banco Mundial com um lado melhor. */
import type { Achado } from "@/components/Analise";
import { ordenar } from "@/components/mundo/comum";

import { CPLP, type IndicadorLeve } from "./mundoComum";
import type { PontoRetrato } from "./retratoEuropaTipos";
import { minuscula } from "./texto";

const juntar = (v: string[]) => v.join(", ").replace(/, ([^,]*)$/, " e $1");
export function retratoMundo(leves: IndicadorLeve[]): PontoRetrato[] {
  return leves.filter((i) => i.polaridade !== "neutra").flatMap((i) => {
    const o = ordenar(i, i.pontos);
    const pt = o.find((x) => x.pais === "PT");
    return pt ? [{ slug: i.id, nome: i.nome, tema: i.tema, periodo: i.ano, lugar: pt.lugar, de: o.length, antes: null, melhorQueUE: i.ue ? (i.polaridade === "menos_melhor" ? pt.valor < i.ue[0] : pt.valor > i.ue[0]) : null }] : [];
  });
}
export function analiseMundo(leves: IndicadorLeve[]): Achado[] {
  const ps = retratoMundo(leves);
  const r: Achado[] = [];
  const q = (p: PontoRetrato) => (p.lugar - 1) / p.de;
  const cimo = ps.filter((p) => q(p) < 0.25);
  r.push({ destaque: `${cimo.length} em ${ps.length}`, texto: `Portugal está **no quarto melhor do mundo em ${cimo.length} dos ${ps.length} indicadores** em que é possível classificar o valor como favorável ou desfavorável.` });
  const o = [...ps].sort((a, b) => q(a) - q(b));
  r.push({ destaque: `${o[0].lugar}.º`, texto: `Os melhores lugares são em ${juntar(o.slice(0, 3).map((p) => `**${minuscula(p.nome)}** (${p.lugar}.º em ${p.de})`))}.` });
  const f = o.slice(-3).reverse();
  r.push({ destaque: `${f[0].lugar}.º`, texto: `Os piores são em ${juntar(f.map((p) => `**${minuscula(p.nome)}** (${p.lugar}.º em ${p.de})`))}.` });
  const ue = ps.filter((p) => p.melhorQueUE !== null);
  r.push({ destaque: `${ue.filter((p) => p.melhorQueUE).length} em ${ue.length}`, texto: `Está **melhor do que a União Europeia em ${ue.filter((p) => p.melhorQueUE).length} dos ${ue.length} indicadores** com valor para as duas.` });
  const lingua = leves.filter((i) => i.polaridade !== "neutra").flatMap((i) => { const v = ordenar(i, i.pontos.filter((p) => CPLP.includes(p[0]))); return v.length >= 5 ? [v[0].pais === "PT"] : []; });
  r.push({ destaque: `${lingua.filter(Boolean).length} em ${lingua.length}`, texto: `Entre os países de língua portuguesa, está **em primeiro em ${lingua.filter(Boolean).length} dos ${lingua.length} indicadores** com valor para pelo menos cinco deles.` });
  return r;
}
