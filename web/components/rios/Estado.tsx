"use client";

/** O estado ecológico de cada troço de rio, no mapa e bacia a bacia. */
import { useEffect, useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { MapaZoom } from "@/components/MapaZoom";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosEstado, lerLinha } from "@/lib/rios";

import { VISTA } from "./Gota";

export const CLASSES = ["Sem avaliação", "Excelente", "Bom", "Razoável", "Medíocre", "Mau"];
export interface ResumoEstado { n: string; c: number[] }

export function Estado({ contorno, resumo, anos }: { contorno: string; resumo: ResumoEstado[]; anos: string }) {
  const [d, setD] = useState<DadosEstado | null>(null), [cl, setCl] = useState<number | null>(null), [bac, setBac] = useState<number | null>(null);
  useEffect(() => { let v = true; fetch("/dados/rios/estado.json").then((r) => r.json()).then((x) => { if (v) setD(x as DadosEstado); }).catch(() => {}); return () => { v = false; }; }, []);
  const linhas = useMemo(() => d?.massas.map(([c, b, km, n, l]) => ({ c, b, km, n, d: l.map((s) => lerLinha(s, 2).map(([x, y], i) => `${i ? "L" : "M"}${(x / 20).toFixed(1)} ${(y / 20).toFixed(1)}`).join("")).join("") })), [d]);
  const tot = [1, 2, 3, 4, 5].map((c) => resumo.reduce((t, r) => t + r.c[c], 0)), soma = tot.reduce((a, b) => a + b, 0), f = bac === null ? null : resumo[bac];
  const v = f ? [1, 2, 3, 4, 5].map((c) => f.c[c]) : tot, s = f ? v.reduce((a, b) => a + b, 0) : soma, bom = Math.round(((v[0] + v[1]) / s) * 100);
  return (
    <section className="rio-estado" aria-labelledby="rio-estado">
      <TituloSeccao id="rio-estado" fonte="Agência Portuguesa do Ambiente, planos de gestão de região hidrográfica">Estado ecológico dos rios<Info sobre="o estado ecológico"><Ler>Cada risco no mapa é um troço de rio e a cor é o seu estado, do azul, excelente, ao vermelho, mau. Em cada barra, quanto maior a parte verde e azul, melhor o estado da bacia.</Ler>A Diretiva-Quadro da Água obriga a avaliar cada troço de rio com base nos peixes, insetos e plantas existentes, na química da água e nas alterações das margens. Estas avaliações são as do terceiro ciclo dos planos de gestão das regiões hidrográficas, com dados de {anos}. Nos troços muito alterados e nos artificiais, avalia-se o potencial ecológico, com as mesmas classes.</Info></TituloSeccao>
      <div className="rio-estado-grelha">
        <MapaZoom vista={VISTA} max={12} role="img" aria-label="Mapa do estado ecológico dos rios do continente" className="rio-estado-mapa">
          <path d={contorno} className="rio-terra" />
          {linhas?.map((x, i) => <path key={i} d={x.d} className="rio-massa" data-c={x.c} data-apagada={(cl !== null && cl !== x.c) || (f && x.b !== bac) ? "" : undefined} data-dica={`${x.n}\n${CLASSES[x.c]}`} />)}
        </MapaZoom>
        <div className="rio-estado-lado">
          <p className="rio-estado-frase" aria-live="polite">{f ? `${f.n}: ` : "No continente, "}<b>{bom} %</b> dos troços de rio têm um estado bom ou excelente.</p>
          <div className="rio-classes">{[1, 2, 3, 4, 5].map((c) => <button key={c} type="button" data-c={c} aria-pressed={cl === c} onClick={() => setCl(cl === c ? null : c)}><i /><span>{CLASSES[c]}</span><b>{v[c - 1]}</b></button>)}</div>
          <ol className="rio-estado-bacias">{resumo.map((r, i) => ({ r, i, t: r.c.slice(1).reduce((a, b) => a + b, 0) })).filter((x) => x.t >= 8).sort((a, b) => (b.r.c[1] + b.r.c[2]) / b.t - (a.r.c[1] + a.r.c[2]) / a.t).map(({ r, i, t }) => (
            <li key={r.n}><button type="button" aria-pressed={bac === i} onClick={() => setBac(bac === i ? null : i)}><span>{r.n}</span><span className="rio-barra">{[1, 2, 3, 4, 5].map((c) => (r.c[c] ? <i key={c} data-c={c} style={{ width: `${(r.c[c] / t) * 100}%` }} data-dica={`${r.n}\n${CLASSES[c]}: ${r.c[c]} de ${t} troços`} /> : null))}</span><b>{Math.round(((r.c[1] + r.c[2]) / t) * 100)} %</b></button></li>))}</ol>
          <p className="rio-nota">A percentagem é a dos troços em bom ou excelente estado.</p>
        </div>
      </div>
    </section>
  );
}
