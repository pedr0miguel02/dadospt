/** Tipos e grupos da máquina do tempo (sem módulos do servidor, para os componentes do navegador). */

export interface IndicadorMaquina {
  id: string;
  nome: string;
  grupo: string;
  sufixo: string;
  casas: number;
  href: string;
  /** Que valor de cada ano se mostra ("dezembro", "4.º trimestre", "1.º semestre"); vazio nas séries anuais. */
  qual: string;
  valores: Record<number, number>;
  agora: { v: number; quando: string };
  min: number;
  max: number;
  /** Para o lado em que um valor maior é melhor (1), pior (-1) ou nenhum (0). */
  sentido: 1 | -1 | 0;
}

export const GRUPOS_MAQUINA = ["As pessoas", "O dinheiro", "O Estado", "A energia"];
