"use client";

/** As contas das empresas de comunicação social: rendimentos e resultado líquido de cada ano, da maior para a mais pequena. */
import { useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { curto, euros, num } from "@/lib/comunicacaoSocial";

export interface EmpresaContas { n: string; c: Record<string, [number, number]> }

export function Contas({ l, anos }: { l: EmpresaContas[]; anos: string[] }) {
  const [k, setK] = useState(anos.length - 1), ano = anos[k], max = Math.max(...l.flatMap((e) => Object.values(e.c).map((c) => c[0]))), v = l.filter((e) => e.c[ano]).sort((a, b) => b.c[ano][0] - a.c[ano][0]).slice(0, 15), maxR = Math.max(...l.flatMap((e) => Object.values(e.c).map((c) => Math.abs(c[1]))));
  const lucro = v.filter((e) => e.c[ano][1] >= 0).length;
  return (
    <>
      <div className="cso-comandos"><p>Em {ano}, <b>{num(lucro)} das {num(v.length)}</b> tiveram lucro.</p><Correr anos={anos} k={k} setK={setK} ms={1500} /></div>
      <div className="cso-contas-cab" aria-hidden="true"><span>Entidade</span><span>Rendimentos</span><span>Resultado líquido</span></div>
      <ol className="cso-contas">
        {v.map((e) => { const [r, q] = e.c[ano]; return (
          <li key={e.n} data-dica={`${e.n}, ${ano}\nRendimentos: ${euros(r)}\nResultado líquido: ${euros(q)}`}>
            <b>{e.n}</b><span className="cso-rend"><i style={{ width: `${(r / max) * 100}%` }} /><em>{curto(r)}</em></span>
            <span className="cso-res" data-mal={q < 0 || undefined}><i style={{ [q < 0 ? "right" : "left"]: "50%", width: `${Math.max(0.6, (Math.sqrt(Math.abs(q)) / Math.sqrt(maxR)) * 24)}%` } as React.CSSProperties} /><em>{curto(q)}</em></span>
          </li>); })}
      </ol>
    </>
  );
}
