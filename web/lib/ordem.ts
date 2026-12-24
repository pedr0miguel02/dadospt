/**
 * Ordem alfabética portuguesa, usada em todas as listas de indicadores do site.
 * Ignora acentos e maiúsculas: «Área ardida» fica no A e «Índice de envelhecimento» no I.
 */
const colador = new Intl.Collator("pt-PT", { sensitivity: "base", numeric: true });

export function compararNomes(a: string, b: string): number {
  return colador.compare(a, b);
}
