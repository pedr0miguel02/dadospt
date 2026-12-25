"use client";

/** As lagoas e as albufeiras à mesma escala, vistas de cima. */
import { useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import type { Agua } from "@/lib/rios";

const km2 = (v: number) => `${v.toLocaleString("pt-PT", { maximumFractionDigits: v < 10 ? 1 : 0, minimumFractionDigits: v < 10 && v >= 0.95 ? 1 : 0 })} km²`;
const area = (v: number) => (v >= 0.95 ? km2(v) : `${Math.round(v * 100)} hectares`);
const curto = (n: string) => n.replace(/^Albufeira d[aoe]s? /, "").replace(/^Albufeira /, "");

export function Espelhos({ aguas }: { aguas: Agua[] }) {
  const [t, setT] = useState("albufeira"), l = aguas.filter((a) => a.t === t), k = t === "albufeira" ? 1 : 7;
  return (
    <section className="rio-espelhos" aria-labelledby="rio-espelhos">
      <TituloSeccao id="rio-espelhos" fonte="Agência Portuguesa do Ambiente, massas de água">Lagoas e albufeiras<Info sobre="as lagoas e as albufeiras"><Ler>São os lagos vistos de cima, todos à mesma escala e por ordem de tamanho. O número é a área.</Ler>As lagoas são as de águas públicas registadas pela Agência Portuguesa do Ambiente no continente. As albufeiras são as massas de água criadas por barragens, com mais de três quilómetros quadrados. As lagoas dos Açores não estão aqui: os seus limites não estão num serviço aberto que se possa ler.</Info></TituloSeccao>
      <div className="rio-espelhos-topo"><Seletor legenda="Mostrar" valor={t} onMudar={setT} opcoes={[{ valor: "albufeira", rotulo: "Albufeiras" }, { valor: "lagoa", rotulo: "Lagoas naturais" }]} /><p>{t === "albufeira" ? "Feitas por barragens, com braços que sobem pelos vales." : "Desenhadas sete vezes maiores do que as albufeiras, para se verem."}</p></div>
      <div className="rio-aguas" data-t={t} key={t}>
        <span className="rio-escala" aria-hidden="true"><i style={{ "--e": k === 1 ? 5 : 1 } as React.CSSProperties} /><small>{k === 1 ? "5 km" : "1 km"}</small></span>
        {l.map((a, i) => { const [x0, y0, x1, y1] = a.caixa, w = x1 - x0, h = y1 - y0; return (
          <figure key={a.id} data-sem-imagem={i > 14 ? "" : undefined} style={{ "--w": (w * k).toFixed(2), "--h": (h * k).toFixed(2), "--i": i } as React.CSSProperties} data-dica={`${a.n}\n${area(a.km2)}${a.b ? `\nBacia: ${a.b}` : ""}`}>
            <svg viewBox={`${x0} ${y0} ${w} ${h}`} aria-hidden="true"><path d={a.d} /></svg><figcaption>{curto(a.n)}<small>{area(a.km2)}</small></figcaption>
          </figure>); })}
      </div>
    </section>
  );
}
