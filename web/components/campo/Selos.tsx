"use client";

/** Que região dá o quê: um selo por cultura, com o mapa pintado pela parte da colheita de cada região. */
import { useEffect, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type Cultura, num, pct } from "@/lib/campo";
import { geometria, type Geometria } from "@/lib/mapaTerritorio";

import { CULTURAS } from "./Alimentos";

const TONS = ["#eef0e2", "#cfdca0", "#a3bd5c", "#6d8f2e", "#3f5f14"], LIMITES = [5, 20, 40, 60], EM: Record<string, string> = { Norte: "no Norte", Centro: "no Centro", "Oeste e Vale do Tejo": "no Oeste e Vale do Tejo", "Grande Lisboa": "na Grande Lisboa", "Península de Setúbal": "na Península de Setúbal", Alentejo: "no Alentejo", Algarve: "no Algarve", "Açores": "nos Açores", Madeira: "na Madeira" };
const CODIGOS = ["11", "19", "1D", "1A", "1B", "1C", "15", "20", "30"];
export function Selos({ ano, regioes, lista }: { ano: number; regioes: string[]; lista: Cultura[] }) {
  const [geo, setGeo] = useState<Geometria | null>(null), [reg, setReg] = useState<number | null>(null);
  useEffect(() => { let vivo = true; void geometria("nuts2", "2024", false).then((g) => { if (vivo) setGeo(g); }); return () => { vivo = false; }; }, []);
  const ordem = reg === null ? lista : [...lista].sort((a, b) => b.r[reg] / b.t - a.r[reg] / a.t), [vx, vy, vw, vh] = geo?.vista ?? [0, 0, 100, 122];
  return (
    <section className="cmp-selos" aria-labelledby="cmp-regioes">
      <TituloSeccao id="cmp-regioes" fonte="INE, estatísticas da produção vegetal">Que terra dá o quê<Info sobre="estes selos"><Ler>Cada quadro é um produto. No mapa, quanto mais escura a região, maior a parte da colheita do país que vem de lá. A percentagem é a da região que mais colhe.</Ler>A colheita de {ano} em cada uma das nove regiões, segundo o INE. Quanto mais escura a região, maior a parte da colheita do país que vem de lá. Escolha uma região para pôr à frente o que ela mais dá.</Info></TituloSeccao>
      <div className="cmp-regioes"><button type="button" aria-pressed={reg === null} onClick={() => setReg(null)}>Todas</button>{regioes.map((r, i) => <button key={r} type="button" aria-pressed={reg === i} onClick={() => setReg(reg === i ? null : i)}>{r}</button>)}</div>
      <svg width={0} height={0} aria-hidden="true" className="cmp-moldes"><defs>{geo?.formas.map((f) => <path key={f.codigo} id={`cmp-r${f.codigo}`} d={f.d} fillRule="evenodd" />)}</defs></svg>
      <ol className="cmp-folha">{ordem.map((c) => { const i = c.r.indexOf(Math.max(...c.r)), q = reg ?? i, p = (c.r[q] / c.t) * 100; return (
        <li key={c.n} style={{ viewTransitionName: undefined }}><div className="cmp-selo"><div className="cmp-selo-mapa">{geo ? <svg viewBox={`${vx} ${vy} ${vw} ${vh}`} aria-hidden="true">{geo.formas.map((f) => { const j = CODIGOS.indexOf(f.codigo), v = j < 0 ? 0 : (c.r[j] / c.t) * 100; return <use key={f.codigo} href={`#cmp-r${f.codigo}`} fill={TONS[LIMITES.filter((l) => v >= l).length]} stroke={j === reg ? "#c43f22" : "#fff"} strokeWidth={j === reg ? 5 : 1.6} data-dica={j < 0 ? undefined : `${regioes[j]}: ${pct(v, v < 10 ? 1 : 0)} (${num(c.r[j])} t)`} />; })}</svg> : null}</div>
          <svg viewBox="0 0 24 24" className="cmp-selo-fruto" aria-hidden="true">{CULTURAS[c.n]}</svg><b>{c.n}</b><small>{num(c.t / 1000, c.t < 5000 ? 1 : 0)} mil t</small></div>
          <p><strong>{pct(p, p > 0 && p < 1 ? 1 : 0)}</strong> {EM[regioes[q]]}</p></li>); })}</ol>
      <ul className="cmp-tons">{TONS.map((t, i) => <li key={t}><i style={{ background: t }} />{i === 0 ? "Menos de 5 %" : i === 4 ? "60 % ou mais" : `${LIMITES[i - 1]} a ${LIMITES[i]} %`}</li>)}</ul>
    </section>
  );
}
