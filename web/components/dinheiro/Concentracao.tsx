"use client";

/** Quanto do total fica nas 10, nas 100 e nas 1000 maiores entidades: cem quadrados, um por cada 1 % do valor. */
import { useState } from "react";

export function Concentracao({ partes, total, frase }: { partes: number[]; total: number; /** Com {p} no lugar da parte que fica nas 100 maiores. */ frase: string }) {
  const [em, setEm] = useState<number | null>(null);
  const grupos = [
    { nome: "As 10 maiores", ate: partes[0] }, { nome: "As 90 seguintes", ate: partes[1] }, { nome: "As 900 seguintes", ate: partes[2] },
    { nome: `As outras ${(total - 1000).toLocaleString("pt-PT", { useGrouping: "always" })}`, ate: 100 },
  ];
  const de = (i: number) => (i ? grupos[i - 1].ate : 0);
  const dec = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 });
  const cor = (q: number) => grupos.findIndex((g) => q < Math.round(g.ate));
  return (
    <div className="con">
      <div className="con-grelha" aria-hidden="true">
        {Array.from({ length: 100 }, (_, q) => {
          const g = Math.max(cor(q), 0);
          return <i key={q} className={`con-${g}${em !== null && em !== g ? " fora" : ""}`} style={{ "--con-n": q } as React.CSSProperties} onPointerEnter={() => setEm(g)} onPointerLeave={() => setEm(null)} data-dica={`${grupos[g].nome}: ${dec(grupos[g].ate - de(g))} % do valor`} />;
        })}
      </div>
      <div className="con-lado">
        <p className="con-frase">{frase.replace("{p}", `${dec(partes[1])} %`)}</p>
        <ul>
          {grupos.map((g, i) => (
            <li key={g.nome} className={em !== null && em !== i ? "fora" : undefined} onPointerEnter={() => setEm(i)} onPointerLeave={() => setEm(null)}>
              <i className={`con-${i}`} aria-hidden="true" /><span>{g.nome}</span><b>{dec(g.ate - de(i))} %</b>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
