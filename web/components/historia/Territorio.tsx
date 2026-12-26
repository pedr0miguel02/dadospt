"use client";

/** O continente a crescer para sul: as seis etapas da fronteira, de 1128 a 1297, e as cidades com o ano em que ficaram portuguesas. */
import { useEffect, useRef, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { CAIXA } from "@/components/relevo/MapaTerreno";
import { ETAPAS } from "@/lib/historia";

export function Territorio({ etapas, cidades }: { etapas: string[]; cidades: { a: number; n: string; x: number; y: number }[] }) {
  const [k, setK] = useState(5), ref = useRef<HTMLElement>(null), e = ETAPAS[k], ate = k === 5 ? 1300 : ETAPAS[k + 1].a - 1;
  // Da primeira vez que se vê, a fronteira desce sozinha
  useEffect(() => {
    const el = ref.current; if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return; let t = 0;
    const o = new IntersectionObserver(([x]) => { if (!x.isIntersecting) return; o.disconnect(); let i = 0; setK(0); t = window.setInterval(() => { i++; setK(i); if (i >= 5) clearInterval(t); }, 1300); }, { threshold: 0.4 }); o.observe(el);
    const pára = () => clearInterval(t); el.addEventListener("pointerdown", pára); return () => { o.disconnect(); clearInterval(t); el.removeEventListener("pointerdown", pára); };
  }, []);
  return (
    <section className="hh-territorio" data-fundo="amarelo" aria-labelledby="hh-territorio" ref={ref}>
      <div className="hh-territorio-texto">
        <h2 id="hh-territorio">Expansão do território até 1249<Info rotulo="Como se lê este gráfico"><Ler>A azul está o território português no ano escolhido. Mova a barra para mudar o ano.</Ler></Info></h2>
        <div className="hh-etapa" key={k} aria-live="polite"><p><b>{e.a}</b></p><h3>{e.t}</h3><p>{e.x}</p></div>
        <Correr anos={ETAPAS.map((x) => x.a)} k={k} setK={setK} ms={1700} rotulo="Etapa" />
        <p className="hh-nota">A expansão para sul decorreu em pouco mais de um século.<Info sobre="este mapa">Cada área mostra, com os concelhos atuais, a parte do continente que passou definitivamente para Portugal por volta desse ano. A fronteira real era incerta e avançou e recuou várias vezes. As cidades têm o ano da conquista definitiva; a data de Silves é discutida. As datas são as das obras de história medieval.</Info></p>
      </div>
      <svg viewBox={`${CAIXA.x - 6} ${CAIXA.y - 8} ${CAIXA.w + 14} ${CAIXA.h + 14}`} className="hh-etapas" role="img" aria-label={`Portugal em ${e.a}: ${e.t}`}>
        {etapas.map((d, i) => <path key={i} d={d} data-on={i <= k ? "" : undefined} data-nova={i === k ? "" : undefined} />)}
        {cidades.map((c) => { const dir = ["Moura", "Elvas", "Almeida", "Sabugal", "Évora", "Guimarães", "Viseu", "Mértola", "Tavira", "Faro"].includes(c.n); return <g key={c.n} data-on={c.a <= ate ? "" : undefined} transform={`translate(${c.x} ${c.y})`}><circle r="4" /><text x={dir ? 8 : -8} y="4.2" textAnchor={dir ? "start" : "end"}>{c.n}</text></g>; })}
      </svg>
    </section>
  );
}
