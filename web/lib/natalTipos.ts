/** Os contratos de Natal, como chegam ao navegador (lib/natal.ts, app/dados/natal). */

/** Número no BASE, dia da assinatura (ou, sem ele, da publicação), época, categoria, valor, entidade, empresa (-1 pessoa singular, -2 vários, -3 de outro país), objeto. */
export type ContratoNatal = [string, string, number, number, number, string, string | -1 | -2 | -3, string];
/** Nome, valor, contratos e, nas empresas, quantas entidades lhe compraram. */
export type LinhaNatal = [string, number, number, number?];
export interface EpocaNatal {
  /** Código do concelho → contratos e valor. */
  mapa: Record<string, [number, number]>;
  maiores: ContratoNatal[];
  entidades: LinhaNatal[];
  empresas: LinhaNatal[];
}
export interface PaisNatal { epocas: Record<string, EpocaNatal>; desde: Pick<EpocaNatal, "entidades" | "empresas"> }

export const CATEGORIAS_NATAL = [
  { id: "luzes", nome: "Luzes e decoração", cor: "#ffd98a" },
  { id: "festas", nome: "Festas e animação", cor: "#ff8f6b" },
  { id: "cabazes", nome: "Cabazes e alimentos", cor: "#8fc6ff" },
  { id: "prendas", nome: "Prendas", cor: "#b9a5ff" },
  { id: "mesa", nome: "Almoços e jantares", cor: "#ffae4a" },
  { id: "divulgacao", nome: "Publicidade", cor: "#74d9c3" },
  { id: "outros", nome: "Outros", cor: "#dfe6f2" },
] as const;
