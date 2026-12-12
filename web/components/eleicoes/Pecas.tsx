/**
 * Peças pequenas dos resultados (sem estado; servem no servidor e no navegador): a percentagem, a
 * amostra de cor (uma cor, ou as de uma coligação) e a diferença em pontos percentuais.
 */
import { fundoCores } from "@/lib/eleicoesCalc";
import { numero } from "@/lib/formato";

export function pct(v: number, casas = 1): string {
  return numero(v, casas);
}

/** Amostra de cor: uma cor, ou as cores de uma coligação (em faixas diagonais). */
export function Amostra({ cores, grande = false }: { cores: string[]; grande?: boolean }) {
  return <span className={`ele-cor${grande ? " grande" : ""}${cores.length > 1 ? " varias" : ""}`} style={{ background: fundoCores(cores) }} aria-hidden="true" />;
}

/** Diferença em pontos percentuais, com sinal. */
export function Diferenca({ v }: { v: number | null | undefined }) {
  if (v === null || v === undefined) return <span className="ele-dif sem">–</span>;
  const r = Math.round(v * 10) / 10;
  const cls = r > 0 ? "sobe" : r < 0 ? "desce" : "";
  return <span className={`ele-dif ${cls}`}>{r > 0 ? "+" : r < 0 ? "−" : ""}{numero(Math.abs(r), 1)}</span>;
}
