/** Os contratos de todas as câmaras municipais em cada ano (data/contratos/contratos.json), para a página /contratos/camaras. Só na compilação. */
import "server-only";

import type { AnoCamaras, LinhaMunicipio } from "./camarasPorAnoTipos";
import { dadosContratos, encontrarConcelho, type AnoContratos } from "./contratos";
import { concelhos, zonaDoConcelho, type Concelho } from "./territorio";

/** As câmaras de um ano, com o nome e a página do concelho. */
export function linhasDasCamaras(a: AnoContratos, lista: Concelho[]): LinhaMunicipio[] {
  return a.municipios.map((m) => {
    const c = encontrarConcelho(m, lista);
    return { nome: c?.nome ?? m.nome.replace(/(^|\s)\p{L}/gu, (l) => l.toUpperCase()), slug: c?.slug ?? null, zona: c ? zonaDoConcelho(c) : "", n: m.n, valor: m.valor, ajuste: m.valor > 0 ? (m.ajuste_valor / m.valor) * 100 : 0 };
  });
}

/** O total das câmaras em cada ano, e o do país, para se saber que parte representam. */
export function anosDasCamaras(): AnoCamaras[] {
  return (dadosContratos()?.anos ?? []).map((a) => {
    const soma = (k: "n" | "valor" | "ajuste_n" | "ajuste_valor") => a.municipios.reduce((t, m) => t + m[k], 0);
    return { ano: a.ano, camaras: a.municipios.length, n: soma("n"), valor: Math.round(soma("valor")), ajusteN: soma("ajuste_n"), ajusteValor: Math.round(soma("ajuste_valor")), pais: Math.round(a.valor), ...(a.ate ? { ate: a.ate } : {}) };
  });
}

/** {ano: câmaras}, para quem escolhe outro ano. */
export async function camarasDeCadaAno(): Promise<Record<string, LinhaMunicipio[]>> {
  const lista = await concelhos();
  return Object.fromEntries((dadosContratos()?.anos ?? []).map((a) => [a.ano, linhasDasCamaras(a, lista).map((l) => ({ ...l, valor: Math.round(l.valor), ajuste: Math.round(l.ajuste * 10) / 10 }))]));
}
