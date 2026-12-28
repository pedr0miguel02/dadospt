"use client";

/** Em que se gasta o dinheiro da defesa: uma coluna por ano, partida em quatro, com o ano escolhido escrito por extenso. */
import { useEffect, useRef, useState } from "react";

import { TituloSeccao } from "@/components/TituloSeccao";

const PARTES = [["pessoal", "Pessoal", "militares e civis, com as pensões"], ["outros", "Funcionamento", "operações, manutenção e outras despesas"], ["infraestruturas", "Infraestruturas", "obras militares e a parte de Portugal nas da NATO"], ["equipamento", "Equipamento", "grandes equipamentos e respetiva investigação"]] as const;
const n0 = (v: number) => (v < 1 ? v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 }) : Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" }));

export function Fatias({ anos, fatias, euros, seguinte, fonte }: { anos: number[]; fatias: Record<string, number[]>; euros: number[]; seguinte: { ano: number; valor: string } | null; fonte: React.ReactNode }) {
  const [k, setK] = useState(anos.length - 1), [visto, setVisto] = useState(false), caixa = useRef<HTMLDivElement>(null);
  useEffect(() => { const c = caixa.current; if (!c) return; const io = new IntersectionObserver(([x]) => { if (x.isIntersecting) { setVisto(true); io.disconnect(); } }, { threshold: 0.3 }); io.observe(c); return () => io.disconnect(); }, []);
  const pes = fatias.pessoal, eq = fatias.equipamento;
  return (
    <section className="nt-fatias" data-fundo="marinho" aria-labelledby="fatias">
      <TituloSeccao id="fatias" ler={<>Cada coluna é um ano e as cores dividem cada cem euros gastos em defesa por tipo de despesa.</>}>Distribuição da despesa</TituloSeccao>
      <p className="org-abre">Em {anos[0]}, o pessoal representava {n0(pes[0])} de cada 100 euros da defesa portuguesa. Em {anos.at(-1)}, representa {n0(pes.at(-1)!)}. O equipamento passou de {n0(eq[0])} para {n0(eq.at(-1)!)} euros{seguinte && `, e para ${seguinte.ano} a NATO estima ${seguinte.valor}`}.</p>
      <div className="nt-fatias-corpo">
        <div className="nt-colunas" ref={caixa} role="radiogroup" aria-label="Ano" data-visto={visto ? "" : undefined}>
          {anos.map((a, i) => <button key={a} type="button" role="radio" aria-label={String(a)} aria-checked={i === k} onClick={() => setK(i)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setK(i); }} style={{ "--i": i } as React.CSSProperties}><span>{[...PARTES].reverse().map(([p]) => <i key={p} data-parte={p} style={{ flexGrow: fatias[p][i] }} />)}</span><small>{a}</small></button>)}
        </div>
        <div className="nt-fatias-texto"><p className="nt-fatias-total"><b>{n0(euros[k])} milhões de euros</b> em {anos[k]}</p>
          <dl>{[...PARTES].reverse().map(([p, nome, que]) => <div key={p}><dt><i data-parte={p} />{nome}<small>{que}</small></dt><dd>{n0(fatias[p][k])} %</dd></div>)}</dl></div>
      </div>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
