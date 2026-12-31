/** O lugar de Portugal em todos os indicadores europeus que têm um lado melhor, hoje e há dez anos. Só na compilação. */
import { arredondar } from "./formato";
import "server-only";

import type { Achado } from "@/components/Analise";

import { historiaEuropeia, indicadoresEuropeus } from "./dados";
import { percentagem } from "./euros";
import type { PontoRetrato } from "./retratoEuropaTipos";
import { minuscula, semJuntor } from "./texto";

const eMedia = (c: string) => /^(EU|EA)/.test(c);
/** O lugar contado do melhor para o pior; valores iguais (como se mostram) ficam a par. */
function lugar(valores: Map<string, number>, casas: number, menos: boolean): { lugar: number; de: number } | null {
  const v = [...valores].filter(([c]) => !eMedia(c)).map(([c, x]) => [c, arredondar(x, casas)] as const);
  const pt = v.find(([c]) => c === "PT")?.[1];
  if (pt === undefined || v.length < 18) return null;
  return { lugar: 1 + v.filter(([, x]) => (menos ? x < pt : x > pt)).length, de: v.length };
}

let cache: PontoRetrato[] | null = null;
export function retratoEuropa(): PontoRetrato[] {
  if (cache) return cache;
  const fora: PontoRetrato[] = [];
  for (const i of indicadoresEuropeus()) {
    if (i.polaridade !== "mais_melhor" && i.polaridade !== "menos_melhor") continue;
    const menos = i.polaridade === "menos_melhor";
    const agora = lugar(new Map(i.paises.map((p) => [p.codigo, p.valor])), i.casas, menos);
    if (!agora) continue;
    const h = historiaEuropeia(i.slug);
    const antes = `${Number(i.periodo.slice(0, 4)) - 10}${i.periodo.slice(4)}`;
    const k = h?.periodos.indexOf(antes) ?? -1;
    const dantes = h && k >= 0 ? lugar(new Map(Object.entries(h.paises).flatMap(([c, v]) => (v[k] === null ? [] : [[c, v[k]!] as [string, number]]))), i.casas, menos) : null;
    const pt = i.paises.find((p) => p.codigo === "PT")!.valor;
    fora.push({
      slug: i.slug, nome: semJuntor(i.nome), tema: i.tema, periodo: i.periodo.slice(0, 4), ...agora, antes: dantes,
      melhorQueUE: i.referencia ? (menos ? pt < i.referencia.valor : pt > i.referencia.valor) : null,
    });
  }
  return (cache = fora);
}

const quantos = (n: number) => (n === 1 ? "um indicador" : `${n} indicadores`);
const juntar = (v: string[]) => v.join(", ").replace(/, ([^,]*)$/, " e $1");
export function analiseRetrato(r: PontoRetrato[]): Achado[] {
  const a: Achado[] = [];
  const com = r.filter((x) => x.melhorQueUE !== null);
  const acima = com.filter((x) => x.melhorQueUE).length;
  a.push({ destaque: percentagem((acima / com.length) * 100), texto: `Portugal está **melhor do que a média europeia em ${acima} dos ${com.length} indicadores** com média publicada e em que é possível classificar o valor como favorável ou desfavorável.` });
  const topo = [...r].filter((x) => x.lugar <= 3).sort((x, y) => x.lugar - y.lugar || x.nome.localeCompare(y.nome, "pt"));
  if (topo.length) a.push({ destaque: String(topo.length), texto: `Está **entre os três melhores ${topo.length === 1 ? "num indicador" : `em ${topo.length} indicadores`}**: ${juntar(topo.slice(0, 4).map((x) => `${minuscula(x.nome)} (${x.lugar}.º)`))}${topo.length > 4 ? ", entre outros" : ""}.` });
  const fundo = [...r].filter((x) => x.lugar > x.de - 3).sort((x, y) => x.de - x.lugar - (y.de - y.lugar) || x.nome.localeCompare(y.nome, "pt"));
  if (fundo.length) a.push({ destaque: String(fundo.length), texto: `Está **entre os três piores em ${quantos(fundo.length)}**: ${juntar(fundo.slice(0, 4).map((x) => `${minuscula(x.nome)} (${x.lugar}.º em ${x.de})`))}${fundo.length > 4 ? ", entre outros" : ""}.` });
  const mud = r.filter((x) => x.antes && Math.abs(x.antes.de - x.de) <= 3).map((x) => ({ x, d: x.antes!.lugar - x.lugar }));
  const sobe = [...mud].sort((p, q) => q.d - p.d)[0], desce = [...mud].sort((p, q) => p.d - q.d)[0];
  if (sobe?.d > 0) a.push({ destaque: `+${sobe.d} lugares`, texto: `A maior subida em dez anos foi no indicador **${minuscula(sobe.x.nome)}**: do ${sobe.x.antes!.lugar}.º para o ${sobe.x.lugar}.º lugar.` });
  if (desce?.d < 0) a.push({ destaque: `−${-desce.d} lugares`, texto: `A maior descida foi no indicador **${minuscula(desce.x.nome)}**: do ${desce.x.antes!.lugar}.º para o ${desce.x.lugar}.º lugar.` });
  const [s, d] = [mud.filter((m) => m.d > 0).length, mud.filter((m) => m.d < 0).length];
  if (mud.length > 10) a.push({ destaque: `${s} a ${d}`, texto: `Em comparação com há dez anos, Portugal **subiu de lugar em ${s} indicadores**, desceu em ${d} e manteve o lugar em ${mud.length - s - d}.` });
  return a;
}
