"use client";

/** Um indicador por concelho num painel temático: as mesmas três vistas da página do indicador, com o nome e a ligação por cima. */
import { useMemo, useState } from "react";

import Link from "@/components/Ligacao";
import { classesMapa } from "@/lib/escalaMapa";
import { numero } from "@/lib/formato";

import { DistribuicaoConcelhos } from "./DistribuicaoConcelhos";

export function DistribuicaoPainel({ linhas, nome, href, unidade, casas, total, quando, fonte }: { linhas: { codigo: string; nome: string; valor: number }[]; nome: string; href: string; unidade: string; casas: number; total: number | null; quando: string; fonte: string }) {
  const [escolhido, setEscolhido] = useState<string | null>(null), { porCodigo } = useMemo(() => classesMapa(linhas), [linhas]);
  const classe = (v: number) => { let c = 0, d = Infinity; for (const l of linhas) { const q = Math.abs(l.valor - v); if (q < d) { d = q; c = porCodigo.get(l.codigo) ?? 0; } } return c; };
  return (
    <div className="pn-distribuicao">
      <p className="pn-distribuicao-nome"><Link href={href}>{nome}</Link> em cada concelho, {quando}</p>
      <DistribuicaoConcelhos linhas={linhas} formatar={(v) => numero(v, casas)} unidade={unidade} total={total === null ? null : { nome: "Portugal", valor: total }} quando={quando} escolhido={escolhido} aoEscolher={(c) => setEscolhido(c === escolhido ? null : c)} classe={classe} />
      <p className="ranking-nota">{fonte}</p>
    </div>
  );
}
