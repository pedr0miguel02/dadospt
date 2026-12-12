import type { Evento } from "./tipos";

/**
 * Acontecimentos que ajudam a ler os gráficos. Datas de início e fim aproximadas
 * ao mês; servem de contexto, não de explicação causal.
 */
export const EVENTOS: Evento[] = [
  { inicio: "1999-01", fim: "1999-01", rotulo: "Entrada no euro" },
  { inicio: "2008-09", fim: "2009-12", rotulo: "Crise financeira" },
  { inicio: "2011-05", fim: "2014-05", rotulo: "Programa de assistência financeira" },
  { inicio: "2020-03", fim: "2021-06", rotulo: "Pandemia" },
  { inicio: "2022-02", fim: "2022-12", rotulo: "Crise energética" },
];
