"use client";

/** Os países da União Europeia lado a lado numa estrada: o rasto da travagem de cada um é o número de mortos por 100 mil habitantes. */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { num } from "@/lib/estradas";

export function Travagem({ anos, paises }: { anos: number[]; paises: { c: string; n: string; v: (number | null)[] }[] }) {
  const [k, setK] = useState(anos.length - 1), maior = useMemo(() => Math.max(...paises.flatMap((p) => p.v.map((v) => v ?? 0))), [paises]);
  const ordem = useMemo(() => [...paises].filter((p) => p.v[k] !== null).sort((a, b) => a.v[k]! - b.v[k]! || a.n.localeCompare(b.n, "pt")).map((p) => p.c), [paises, k]), lugar = ordem.filter((c) => c !== "EU27_2020").indexOf("PT") + 1, pt = paises.find((p) => p.c === "PT")!, ue = paises.find((p) => p.c === "EU27_2020");
  return (
    <section className="est-travagem" aria-labelledby="est-europa">
      <TituloSeccao id="est-europa" fonte="Eurostat">Quem trava mais cedo<Info sobre="esta comparação"><Ler>Cada carro é um país e o rasto são as mortes na estrada por cada 100 mil habitantes: quanto mais cedo trava, melhor. O risco mais à frente é onde parava em 2000.</Ler>Cada rasto é o número de pessoas que morreram em acidentes de viação por cada 100 mil habitantes, no local ou nos 30 dias seguintes, segundo o Eurostat. Quanto mais curto, mais segura é a estrada. A escala é a mesma em todos os anos: o traço claro que passa para lá do carro mostra onde o rasto de cada país acabava em {anos[0]}.</Info></TituloSeccao>
      <p className="est-entrada" aria-live="polite">Em {anos[k]} morreram em Portugal <b>{num(pt.v[k]!, 1)}</b> pessoas por cada 100 mil habitantes{ue?.v[k] != null ? <>, contra <b>{num(ue.v[k]!, 1)}</b> na União Europeia</> : null}. É o {lugar}.º valor mais baixo entre {ordem.filter((c) => c !== "EU27_2020").length} países.</p>
      <Correr anos={anos} k={k} setK={setK} ms={650} />
      <ol className="est-pistas" style={{ "--n": paises.length } as React.CSSProperties}>
        {paises.map((p) => { const v = p.v[k], i = ordem.indexOf(p.c); return (
          <li key={p.c} data-pt={p.c === "PT" || undefined} data-ue={p.c === "EU27_2020" || undefined} data-fora={v === null || undefined} style={{ "--i": i < 0 ? paises.length - 1 : i, "--v": (v ?? 0) / maior, "--z": (p.v[0] ?? 0) / maior } as React.CSSProperties} data-dica={v === null ? undefined : `${p.n}, ${anos[k]}: ${num(v, 1)} mortos por 100 mil habitantes${p.v[0] === null ? "" : `\nEm ${anos[0]}: ${num(p.v[0], 1)}`}`}>
            <span>{p.n}</span><i><u /><em /><svg viewBox="0 0 46 22" aria-hidden="true"><path d="M3 5a4 4 0 0 1 4-4h31q6 2 6 10t-6 10H7a4 4 0 0 1-4-4z" fill="currentColor" /><path d="M30 4q6 1 6 7t-6 7zM13 4l-3 1v12l3 1z" fill="var(--vidro)" /></svg><b>{v === null ? "" : num(v, 1)}</b></i>
          </li>); })}
      </ol>
      <p className="est-nota est-antes"><i />Onde o rasto acabava em {anos[0]}</p>
    </section>
  );
}
