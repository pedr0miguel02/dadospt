"use client";

/**
 * Resultados de um território: uma linha por candidatura (todas), com a barra da percentagem, os
 * votos, a diferença para a eleição anterior e os mandatos. Uma coligação mostra as cores de todos os
 * partidos que a formam. Carregar numa linha (quando há onEscolher) mostra nos mapas onde essa
 * candidatura ganhou.
 */
import { useLayoutEffect, useRef } from "react";

import { fundoCores, type Candidatura } from "@/lib/eleicoesCalc";
import { numero } from "@/lib/formato";

import { Amostra, Simbolos, Diferenca, pct } from "./Pecas";

export { Amostra, Diferenca, pct };

export function TabelaResultados({ cands, legenda, mostrarMandatos = true, anteriores, onEscolher, escolhido, rotuloCand = "Candidatura", chavePor = "id" }: {
  cands: Candidatura[];
  legenda: string;
  mostrarMandatos?: boolean;
  /** Diferença de cada sigla para a eleição anterior, em pontos (ver diferencas()). */
  anteriores?: { rotulo: string; dif: Record<string, number | null> };
  /** Carregar numa candidatura: realça nos mapas onde ganhou (o id do partido). */
  onEscolher?: (id: string | null) => void;
  escolhido?: string | null;
  rotuloCand?: string;
  /** O que identifica a candidatura para o realce: o partido (as coligações contam no líder) ou a sigla. */
  chavePor?: "id" | "sigla";
}) {
  const max = Math.max(...cands.map((c) => c.pct), 1);
  // Quando a ordem muda (outra eleição, outro território), cada linha desliza da posição antiga para a nova
  const corpo = useRef<HTMLTableSectionElement>(null);
  const antes = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const el = corpo.current;
    if (!el) return;
    const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const agora = new Map<string, number>();
    for (const tr of Array.from(el.rows)) {
      const k = tr.dataset.k!;
      const y = tr.offsetTop;
      agora.set(k, y);
      const y0 = antes.current.get(k);
      if (reduzir) continue;
      if (y0 === undefined) {
        if (antes.current.size) tr.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 320, easing: "cubic-bezier(0.2, 0, 0, 1)" });
      } else if (y0 !== y) {
        tr.animate([{ transform: `translateY(${y0 - y}px)` }, { transform: "none" }], { duration: 460, easing: "cubic-bezier(0.2, 0, 0, 1)" });
      }
    }
    antes.current = agora;
  });
  return (
    <table className={`ele-tabela${onEscolher ? " escolher" : ""}`}>
      <caption className="sr-only">{legenda}</caption>
      <thead>
        <tr>
          <th scope="col">{rotuloCand}</th>
          <th scope="col" className="ele-num">Votos</th>
          <th scope="col" className="ele-num">%</th>
          {anteriores && <th scope="col" className="ele-num" title={`Diferença para ${anteriores.rotulo}, em pontos percentuais`}>Dif. {anteriores.rotulo}</th>}
          {mostrarMandatos && <th scope="col" className="ele-num">Mand.</th>}
        </tr>
      </thead>
      <tbody ref={corpo}>
        {cands.map((c) => {
          const chave = chavePor === "id" ? c.id : c.sigla;
          const ativo = !!escolhido && escolhido === chave;
          const dif = anteriores?.dif[c.sigla];
          return (
            <tr key={c.sigla} data-k={c.sigla} className={ativo ? "ativo" : escolhido ? "apagado" : undefined}>
              <th scope="row">
                {onEscolher ? (
                  <button type="button" className="ele-cand ele-cand-botao" aria-pressed={ativo} onClick={() => onEscolher(ativo ? null : chave)}
                    title={ativo ? "Deixar de realçar nos mapas" : "Ver nos mapas onde ganhou"}>
                    <Simbolos ids={c.partidos.map((q) => q.id)} cores={c.cores} />
                    <span className="ele-sigla">{c.sigla}</span>
                    {c.nome && c.nome !== c.sigla && <span className="ele-nome">{c.nome}</span>}
                  </button>
                ) : (
                  <span className="ele-cand">
                    <Simbolos ids={c.partidos.map((q) => q.id)} cores={c.cores} />
                    <span className="ele-sigla">{c.sigla}</span>
                    {c.nome && c.nome !== c.sigla && <span className="ele-nome">{c.nome}</span>}
                  </span>
                )}
                <span className="ele-barra" aria-hidden="true">
                  <span style={{ width: `${(100 * c.pct) / max}%`, background: fundoCores(c.cores) }} />
                </span>
              </th>
              <td className="ele-num">{numero(c.votos, 0)}</td>
              <td className="ele-num ele-pct">{pct(c.pct, 2)}</td>
              {anteriores && <td className="ele-num"><Diferenca v={dif} /></td>}
              {mostrarMandatos && <td className="ele-num ele-mand">{c.mandatos || "–"}</td>}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
