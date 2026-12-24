"use client";

/**
 * Cascata: de onde parte um total, o que o faz subir, o que o faz descer e onde acaba. Cada degrau começa onde o anterior
 * acabou, por isso vê-se a conta toda. Na horizontal, para os nomes compridos se lerem também no telemóvel.
 */
import { useState } from "react";

import "./graficos.css";

export interface Degrau { nome: string; valor: number; total?: boolean }

export function Cascata({ degraus, formatar, rotulo }: { degraus: Degrau[]; formatar: (v: number) => string; rotulo: string }) {
  const [ativo, setAtivo] = useState<number | null>(null);
  let corrente = 0;
  const passos = degraus.map((d) => {
    const de = d.total ? 0 : corrente;
    corrente = d.total ? d.valor : corrente + d.valor;
    return { ...d, de, ate: corrente };
  });
  const min = Math.min(0, ...passos.flatMap((p) => [p.de, p.ate]));
  const max = Math.max(1, ...passos.flatMap((p) => [p.de, p.ate]));
  const x = (v: number) => ((v - min) / (max - min)) * 100;
  return (
    <ol className="cs" aria-label={rotulo} onPointerLeave={() => setAtivo(null)}>
      {passos.map((p, i) => {
        const seguinte = passos[i + 1];
        return (
          <li key={p.nome} className={`${p.total ? "cs-total" : p.valor >= 0 ? "cs-mais" : "cs-menos"}${ativo === i ? " ativo" : ""}`} onPointerEnter={() => setAtivo(i)}>
            <span className="cs-nome">{p.nome}</span>
            <span className="cs-pista" aria-hidden="true">
              {min < 0 && <span className="cs-zero" style={{ left: `${x(0)}%` }} />}
              <span className="cs-barra" style={{ left: `${x(Math.min(p.de, p.ate))}%`, width: `${Math.max(Math.abs(x(p.ate) - x(p.de)), 0.25)}%` }} />
              {seguinte && !seguinte.total && <span className="cs-fio" style={{ left: `${x(p.ate)}%` }} />}
            </span>
            <b className="cs-valor">{p.total || p.valor < 0 ? formatar(p.valor) : `+${formatar(p.valor)}`}</b>
          </li>
        );
      })}
    </ol>
  );
}
