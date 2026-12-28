"use client";

/** As bacias como folhas de árvore, todas à mesma escala: o contorno é o da bacia e as nervuras são os rios. */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type Bacia, kmTexto, type Rede, type RioMaior, traco } from "@/lib/rios";
import type { Guardada } from "@/lib/riosDados";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }).replace(/\s/g, "\u00a0");
const curto = (n: string) => n.replace("Ribeiras do ", "");
const GROSSO = [0, 0, 0, 0.5, 0.8, 1.25, 2, 2.9, 3.6];

/** «6 pontos percentuais acima da», «1 ponto percentual abaixo da», «Igual à». */
const diferenca = (d: number) => (d ? `${n0(Math.abs(d))} ${Math.abs(d) === 1 ? "ponto percentual" : "pontos percentuais"} ${d > 0 ? "acima" : "abaixo"} da` : "Igual à");

export function Bacias({ bacias, rios, rede, guardada, data }: { bacias: Bacia[]; rios: RioMaior[]; rede: Rede | null; guardada: Guardada["por"]; data: string | null }) {
  const [n, setN] = useState("Tejo"), b = bacias.find((x) => x.n === n)!, g = guardada[n];
  const nervuras = useMemo(() => {
    const m: Record<string, Record<number, string>> = {};
    if (rede) for (const t of rede.t) if (t.pt && t.b >= 0) { const k = rede.bacias[t.b], min = (bacias.find((x) => x.n === k)?.km2 ?? 0) > 9000 ? 4 : 3; if (t.o >= min) (m[k] ??= {})[t.o] = (m[k][t.o] ?? "") + traco(t); }
    return m;
  }, [rede, bacias]);
  const grandes = rios.filter((r) => r.b === n).slice(0, 6), max = grandes[0]?.km ?? 1;
  return (
    <section className="rio-bacias" aria-labelledby="rio-bacias">
      <TituloSeccao id="rio-bacias">Bacias hidrográficas<Info sobre="as bacias"><Ler>Cada folha é uma bacia: o terreno em que a água da chuva escoa para o mesmo rio. As nervuras são os rios. Todas as bacias estão à mesma escala.</Ler>Uma bacia hidrográfica é todo o terreno que escoa para o mesmo rio. As pequenas ribeiras que desaguam diretamente no mar estão agrupadas: do Oeste, do Alentejo e do Algarve. As folhas mostram apenas a parte portuguesa. Os rios são os da rede hidrográfica da Agência Portuguesa do Ambiente a partir da terceira ordem; nas bacias maiores, a partir da quarta.</Info></TituloSeccao>
      <div className="rio-folhas">
        {bacias.filter((x) => x.km2 > 250).map((x) => { const [x0, y0, x1, y1] = x.caixa, w = x1 - x0, h = y1 - y0; return (
          <button key={x.n} type="button" aria-pressed={x.n === n} onClick={() => setN(x.n)} data-dica={`${x.n}\n${n0(x.km2)} km²`} style={{ "--w": w.toFixed(1), "--h": h.toFixed(1) } as React.CSSProperties}>
            <svg viewBox={`${x0 - 1} ${y0 - 1} ${w + 2} ${h + 2}`} aria-hidden="true"><path d={x.d} className="rio-folha" /><g>{Object.entries(nervuras[x.n] ?? {}).map(([o, d]) => <path key={o} d={d} style={{ strokeWidth: GROSSO[Number(o)] }} />)}</g></svg><span>{curto(x.n)}</span>
          </button>); })}
      </div>
      <div className="rio-bacia" key={n}>
        <div><h3>{n.startsWith("Ribeiras") ? n : `Bacia do ${n}`}</h3>
          <p className="rio-bacia-km2"><Rolo texto={n0(b.km2)} sempre /> <small>km²</small></p>
          <p>{b.total ? <>Parte portuguesa: <b>{Math.round((b.km2 / b.total) * 100)} %</b> de uma bacia de {n0(b.total)} km². O resto fica em Espanha.</> : "Totalmente em Portugal."} Tem {kmTexto(b.km)} de rios e ribeiras.</p></div>
        {g ? <div className="rio-guardada"><h4>Água armazenada nas albufeiras</h4>
          <div className="rio-deposito" style={{ "--v": g.atual, "--m": g.media } as React.CSSProperties} role="img" aria-label={`${n0(g.atual)} % da capacidade; a média para esta altura é ${n0(g.media)} %`}><i /><u /><b>{n0(g.atual)} %</b></div>
          <p>{diferenca(Math.round(g.atual) - Math.round(g.media))} média para esta altura do ano, {n0(g.media)} %{data ? `. Medido a ${data}` : ""}.</p></div>
          : <div className="rio-guardada"><h4>Água armazenada nas albufeiras</h4><p>O boletim semanal da Agência Portuguesa do Ambiente não separa os valores desta bacia.</p></div>}
        {grandes.length > 0 && <div className="rio-maiores"><h4>Maiores rios</h4><ol>{grandes.map((r) => <li key={r.n}><span>{r.n}</span><i style={{ width: `${(r.km / max) * 100}%` }} /><b>{kmTexto(r.km)}</b></li>)}</ol></div>}
      </div>
    </section>
  );
}
