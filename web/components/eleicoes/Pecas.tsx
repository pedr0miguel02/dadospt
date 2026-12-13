/**
 * Peças pequenas dos resultados (sem estado; servem no servidor e no navegador): a percentagem, a
 * amostra de cor (uma cor, ou as de uma coligação) e a diferença em pontos percentuais.
 */
import { fundoCores } from "@/lib/eleicoesCalc";
import { numero } from "@/lib/formato";
import { corVar } from "@/lib/partidos";
import TAMANHOS from "@/lib/simbolosPartidos.json";

const SIMBOLOS = TAMANHOS as unknown as Record<string, [number, number]>;
/** A CDU é uma coligação do PCP e do PEV: mostra os dois símbolos. */
const EXPANDIR: Record<string, string[]> = { cdu: ["pcp", "pev"] };

export function pct(v: number, casas = 1): string {
  return numero(v, casas);
}

/** Amostra de cor: uma cor, ou as cores de uma coligação (em faixas diagonais). */
export function Amostra({ cores, grande = false }: { cores: string[]; grande?: boolean }) {
  return <span className={`ele-cor${grande ? " grande" : ""}${cores.length > 1 ? " varias" : ""}`} style={{ background: fundoCores(cores) }} aria-hidden="true" />;
}

/**
 * Os símbolos dos partidos (registo do Tribunal Constitucional, em public/partidos), em vez da amostra de cor:
 * numa coligação, os símbolos de todos os partidos que a formam. Um partido sem símbolo no registo (os
 * extintos, os grupos de cidadãos) fica com a sua cor; se nenhum tem símbolo, fica a amostra de cor de sempre.
 */
export function Simbolos({ ids, cores, altura = 18, soSimbolo = false }: { ids: string[]; cores: string[]; altura?: number; soSimbolo?: boolean }) {
  const todos = ids.flatMap((id) => EXPANDIR[id] ?? [id]);
  if (!todos.some((id) => SIMBOLOS[id])) return soSimbolo ? null : <Amostra cores={cores} />;
  return (
    <span className="ele-simbolos" aria-hidden="true">
      {todos.map((id, k) => {
        const t = SIMBOLOS[id];
        if (!t) return <span key={k} className="ele-cor" style={{ background: corVar(id) }} />;
        const h = Math.min(altura, t[1]);
        const w = Math.min(Math.round((t[0] / t[1]) * h), altura * 2.6);
        return <img key={k} className="ele-simbolo" src={`/partidos/${id}.webp`} width={w} height={Math.round((w * t[1]) / t[0])} alt="" loading="lazy" decoding="async" />;
      })}
    </span>
  );
}

/** Diferença em pontos percentuais, com sinal. */
export function Diferenca({ v }: { v: number | null | undefined }) {
  if (v === null || v === undefined) return <span className="ele-dif sem">–</span>;
  const r = Math.round(v * 10) / 10;
  const cls = r > 0 ? "sobe" : r < 0 ? "desce" : "";
  return <span className={`ele-dif ${cls}`}>{r > 0 ? "+" : r < 0 ? "−" : ""}{numero(Math.abs(r), 1)}</span>;
}
