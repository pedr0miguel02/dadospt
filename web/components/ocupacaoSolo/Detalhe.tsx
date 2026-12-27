"use client";

/** As classes detalhadas de uma classe: a área na primeira e na última edição e a diferença. */
import { useState } from "react";

import { Info, Ler } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { classe, type DadosSolo, ha, type IdSerie, ORDEM, pct, sinal } from "@/lib/ocupacaoSolo";
import { useVisto } from "@/lib/useVisto";

import { SERIES } from "./OcupacaoSolo";

export function Detalhe({ d, serie, trocar }: { d: DadosSolo; serie: IdSerie; trocar: (x: string) => void }) {
  const [c, setC] = useState(2), [ref, visto] = useVisto<HTMLUListElement>(0.06), s = d.series[serie], u = s.anos.at(-1)!, q = classe(c);
  const l = Object.entries(s.detalhe[u]).filter(([k]) => k.startsWith(`${c}.`)).map(([k, v]) => { const a = s.anos.find((y) => s.detalhe[y][k] !== undefined)!; return { k, v, a, x: s.detalhe[a][k] }; }).sort((x, y) => y.v - x.v), max = Math.max(...l.flatMap((o) => [o.v, o.x])), inicios = [...new Set(l.map((o) => o.a))];
  return (
    <section className="oso-seccao" aria-labelledby="classes-detalhadas">
      <TituloSeccao id="classes-detalhadas" fonte="Direção‑Geral do Território, Carta de Uso e Ocupação do Solo">
        Área de cada tipo de ocupação do solo em {u}
        <Info sobre="as classes detalhadas"><Ler>Escolha uma das nove classes para ver os tipos em que se divide. A barra cheia é a área em {u} e o traço vertical é a área na primeira carta da série. Se a barra passa o traço, a área aumentou.</Ler>Os nomes são os da Direção-Geral do Território. Na carta de 1995, alguns tipos estavam juntos. Nesses casos, a comparação começa em 2007.</Info>
      </TituloSeccao>
      <div className="oso-comandos"><ListaPendente rotulo="Classe" valor={String(c)} onMudar={(x) => setC(Number(x))} opcoes={ORDEM.map((x) => ({ valor: String(x), rotulo: classe(x).nome }))} /><Seletor legenda="Série de cartas" valor={serie} onMudar={trocar} opcoes={SERIES} /></div>
      <ul className="oso-detalhe" data-sem-movimento="" key={`${c}${serie}`} ref={ref} data-visto={visto || undefined} style={{ "--c": q.cor } as React.CSSProperties}>
        {l.map((o, i) => { const dif = o.x ? ((o.v - o.x) / o.x) * 100 : 0; return (
          <li key={o.k} style={{ "--k": i } as React.CSSProperties} data-dica={`${d.nomes[`${serie}.${o.k}`]}\n${o.a}: ${ha(o.x)} ha\n${u}: ${ha(o.v)} ha`}><b>{d.nomes[`${serie}.${o.k}`].replace(/^(Infraestruturas|SAF|Superfícies)(?= )/, (m) => (m === "SAF" ? "Superfície agroflorestal" : m))}</b><div><u style={{ width: `${(o.v / max) * 100}%` }} /><s style={{ left: `${(o.x / max) * 100}%` }} /></div><span>{ha(o.v)}{"\u00a0"}ha</span><small>{o.a === u ? "" : `${sinal(dif, pct(dif))}${inicios.length > 1 ? ` desde ${o.a}` : ""}`}</small></li>); })}
      </ul>
      {inicios.length === 1 && inicios[0] !== u && <p className="oso-nota">A percentagem à direita é a mudança entre {inicios[0]} e {u}.</p>}
    </section>
  );
}
