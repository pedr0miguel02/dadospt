/** Os contratos de Natal, como chegam ao navegador (lib/natal.ts, app/dados/natal). */

/** Número no BASE, dia da assinatura (ou, sem ele, da publicação), época, categoria, valor, entidade, empresa (-1 pessoa singular, -2 vários, -3 de outro país), objeto e, na passagem de ano, 1 se o contrato junta outras festas. */
export type ContratoNatal = [string, string, number, number, number, string, string | -1 | -2 | -3, string, 1?];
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
  { id: "luzes", nome: "Luzes e decoração", cor: "#f7c548" },
  { id: "festas", nome: "Festas e animação", cor: "#d8405a" },
  { id: "cabazes", nome: "Cabazes e alimentos", cor: "#5cc4f0" },
  { id: "prendas", nome: "Prendas", cor: "#7d55d8" },
  { id: "mesa", nome: "Almoços e jantares", cor: "#f59a45" },
  { id: "divulgacao", nome: "Publicidade", cor: "#1f8f78" },
  { id: "outros", nome: "Outros", cor: "#c3cbdb" },
] as const;
