"use client";

/** A parte do valor contratado sem concurso que coube a empresas novas no ano depois de cada eleição: cada ponto é uma câmara. */
import { useMemo, useState } from "react";

import { percentagem } from "@/lib/euros";

import { mediana, usePartidos } from "./dados";
import { Espera } from "./Espera";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const euro = (x: number) => `${Math.round(x)}\u00a0€`;
interface Ponto { c: string; nome: string; ano: number; v: number; texto: string }

/** Um desvio na vertical, sempre igual para a mesma câmara e a mesma eleição, para os pontos não se taparem. */
const desvio = (p: Ponto) => ((Number(p.c) * 7919 + p.ano * 31) % 1000) / 1000;
const quartil = (o: number[], q: number) => { const k = (o.length - 1) * q, a = Math.floor(k), b = Math.ceil(k); return o[a] + (o[b] - o[a]) * (k - a); };

function Fila({ titulo, pontos }: { titulo: string; pontos: Ponto[] }) {
  const o = useMemo(() => pontos.map((p) => p.v).sort((a, b) => a - b), [pontos]);
  if (!o.length) return null;
  const med = mediana(o), q1 = quartil(o, 0.25), q3 = quartil(o, 0.75);
  return (
    <section className="ptd-fila" aria-label={titulo}>
      <h4>{titulo}<small>{n(pontos.length)} {pontos.length === 1 ? "caso" : "casos"}</small></h4>
      <div className="ptd-campo">
        <span className="ptd-caixa" style={{ left: `${q1}%`, width: `${q3 - q1}%` }} />
        {pontos.map((p) => <i key={`${p.c}${p.ano}`} data-dica={p.texto} style={{ left: `${p.v}%`, top: `${8 + desvio(p) * 84}%` }} />)}
        <span className="ptd-med" style={{ left: `${med}%` }}><b>{percentagem(med)}</b></span>
      </div>
      <p>De cada 100 € sem concurso, a câmara do meio deu <b>{euro(med)}</b> a empresas novas. Metade das câmaras está na faixa clara, entre {euro(q1)} e {euro(q3)}.</p>
    </section>
  );
}

export function Mudanca() {
  const [ref, d, erro] = usePartidos<HTMLDivElement>();
  const [ano, setAno] = useState<number | null>(null);
  const r = useMemo(() => {
    if (!d) return null;
    const todos = d.camaras.flatMap((c) => c.m.flatMap(([a, p, , , , , novas, , mudou], i) => (novas === null || mudou === null ? [] : [{ c: c.c, nome: c.n, ano: a, v: novas, mudou, texto: `${c.n}, ${a}\n${mudou ? `${d.p[c.m[i - 1]?.[1] ?? p][1]} → ${d.p[p][1]}` : `${d.p[p][1]} manteve a câmara`}\n${percentagem(novas)} do valor com empresas novas` }])));
    return { anos: [...new Set(todos.map((x) => x.ano))].sort(), todos };
  }, [d]);
  const destes = r?.todos.filter((x) => ano === null || x.ano === ano) ?? [];
  const lados = [1, 0].map((m) => destes.filter((x) => x.mudou === m));
  return (
    <div ref={ref}>
      {!r ? <Espera erro={erro} altura={420} /> : (
        <div className="ptd">
          <div className="es-opcoes ptd-anos" role="group" aria-label="Eleição">{[null, ...r.anos].map((a) => <button key={a ?? "t"} type="button" aria-pressed={ano === a} onClick={() => setAno(a)}>{a ?? "Todas"}</button>)}</div>
          <p className="ptd-dica">Cada ponto é uma câmara. Quanto mais à direita, maior a parte do dinheiro que foi para empresas novas. O traço é a câmara do meio: metade está à esquerda e metade à direita.</p>
          <Fila titulo="Câmaras que mudaram de partido" pontos={lados[0]} />
          <Fila titulo="Câmaras que mantiveram o partido" pontos={lados[1]} />
          <div className="ptd-eixo" aria-hidden="true"><span>0 %</span><span>25 %</span><span>50 %</span><span>75 %</span><span>100 %</span></div>
          <div className="ptd-eixo ptd-pontas" aria-hidden="true"><span>Nada para empresas novas</span><span>Tudo para empresas novas</span></div>
        </div>
      )}
    </div>
  );
}
