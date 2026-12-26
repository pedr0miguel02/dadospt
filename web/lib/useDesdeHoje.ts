"use client";

/**
 * Quantos dias de uma previsão já passaram. As páginas são feitas quando a fonte publica: entre a meia‑noite e a primeira publicação do
 * dia, a primeira data é a da véspera, e chamar‑lhe «Hoje» estava errado. Aqui conta‑se pela data de Lisboa, no navegador de quem lê.
 */
import { useEffect, useState } from "react";

import { hojeLisboa } from "./calendario";

export function useDesdeHoje(datas: string[]): number {
  const [passados, setPassados] = useState(0);
  const chave = datas.join();
  useEffect(() => {
    const lista = chave.split(",");
    const ver = () => { const hoje = hojeLisboa(), q = lista.findIndex((d) => d >= hoje); setPassados(q < 0 ? 0 : q); };
    ver();
    // Quem deixa a página aberta de um dia para o outro também vê o dia certo
    const t = window.setInterval(ver, 60_000);
    return () => window.clearInterval(t);
  }, [chave]);
  return passados;
}

/** As datas e os valores de cada lugar, só a partir de hoje. */
export function aPartirDe<T>(datas: string[], valores: Record<string, T[]>, passados: number): { datas: string[]; valores: Record<string, T[]> } {
  if (!passados) return { datas, valores };
  return { datas: datas.slice(passados), valores: Object.fromEntries(Object.entries(valores).map(([k, v]) => [k, v.slice(passados)])) };
}
