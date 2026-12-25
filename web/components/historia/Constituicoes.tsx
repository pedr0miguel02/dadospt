"use client";

/** As seis constituições: quanto tempo esteve cada uma em vigor, numa fita de 1820 a hoje. */
import { useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { AGORA, CONSTITUICOES, HOJE } from "@/lib/historia";

const CORES = ["#8db6fa", "#1764f2", "#0e9384", "#f2593d", "#55617a", "#ffc72e"], X = (a: number) => ((Math.min(a, AGORA) - 1820) / (HOJE + 1 - 1820)) * 100;
export function Constituicoes() {
  const [k, setK] = useState(5), c = CONSTITUICOES[k], anos = Math.floor(c.v.reduce((s, [a, b]) => s + Math.min(b, AGORA) - a, 0));
  return (
    <section className="hh-seccao" aria-labelledby="hh-constituicoes">
      <TituloSeccao id="hh-constituicoes" fonte="Assembleia da República">Dois séculos, seis constituições<Info sobre="as constituições"><Ler>Cada cor mostra os anos em que uma constituição esteve em vigor. Nos espaços vazios não havia constituição a funcionar: foram os regressos do poder absoluto, entre 1823 e 1834, os anos da ditadura militar, de 1926 a 1933, e os meses de governo provisório depois de 1910 e de 1974. As datas são as da Assembleia da República.</Ler></Info></TituloSeccao>
      <div className="hh-fita" role="group" aria-label="Constituições">{CONSTITUICOES.flatMap((x, i) => x.v.map(([a, b]) => <button key={a} type="button" aria-pressed={i === k} onClick={() => setK(i)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setK(i); }} style={{ left: `${X(a)}%`, width: `${X(b) - X(a)}%`, "--c": CORES[i] } as React.CSSProperties} aria-label={x.n} />))}{[1820, 1850, 1900, 1950, 2000].map((a) => <span key={a} style={{ left: `${X(a)}%` }}>{a}</span>)}</div>
      <div className="hh-constituicoes">
        <ol>{CONSTITUICOES.map((x, i) => <li key={x.a}><button type="button" aria-pressed={i === k} onClick={() => setK(i)}><i style={{ background: CORES[i] }} />{x.n}</button></li>)}</ol>
        <div key={k} aria-live="polite"><p className="hh-frase"><b>{anos} {anos === 1 ? "ano" : "anos"}</b> em vigor{c.v.length > 1 ? `, em ${c.v.length === 2 ? "duas" : "três"} vezes` : ""}</p><p>{c.x}</p></div>
      </div>
    </section>
  );
}
