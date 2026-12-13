"use client";

/**
 * Uma barra repartida (as fatias de um total) com a legenda: o valor e a percentagem de cada parte.
 * As partes a zero não aparecem.
 */
import { numero } from "@/lib/formato";

export interface Fatia { id: string; nome: string; valor: number }

export function Fatias({ partes, total, unidade = "€" }: { partes: Fatia[]; total: number; unidade?: string }) {
  const visiveis = partes.filter((p) => p.valor > 0.004);
  return (
    <div className="sim-fatias">
      <div className="sim-fatias-barra" role="img" aria-label={visiveis.map((p) => `${p.nome}: ${numero(p.valor, 2)} ${unidade}`).join("; ")}>
        {visiveis.map((p) => {
          const f = total > 0 ? p.valor / total : 0;
          return (
            <span key={p.id} data-fatia={p.id} style={{ width: `${f * 100}%` }}>
              {f > 0.08 && <em>{numero(f * 100, 0)}{" "}%</em>}
            </span>
          );
        })}
      </div>
      <ul className="sim-fatias-legenda">
        {visiveis.map((p) => (
          <li key={p.id} data-fatia={p.id}>
            <i aria-hidden="true" />
            <span>{p.nome}</span>
            <strong>{numero(p.valor, 2)}{" "}{unidade}</strong>
            <small>{numero(total > 0 ? (p.valor / total) * 100 : 0, 1)}{" "}%</small>
          </li>
        ))}
      </ul>
    </div>
  );
}
