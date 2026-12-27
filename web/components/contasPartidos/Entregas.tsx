"use client";

/** A entrega das contas: um quadrado por partido e por ano, que abre o documento. */
import { Info, Ler } from "@/components/Info";
import { SimboloPartido } from "@/components/SimboloPartido";
import { TituloSeccao } from "@/components/TituloSeccao";
import { curtoDe, type DadosContasPartidos, DOCUMENTOS, simboloDe } from "@/lib/contasPartidos";
import { useVisto } from "@/lib/useVisto";

const dia = (d: string) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}/${d.slice(0, 4)}`;

export function Entregas({ d }: { d: DadosContasPartidos }) {
  const [ref, visto] = useVisto<HTMLDivElement>(0.05), l = d.partidos.filter((p) => Object.keys(p.entrega).length).sort((a, b) => curtoDe(a).replace(/^\(/, "").localeCompare(curtoDe(b).replace(/^\(/, ""), "pt")), meio = Math.ceil(l.length / 2);
  return (
    <section className="cdp-seccao" aria-labelledby="entrega-das-contas">
      <TituloSeccao id="entrega-das-contas" fonte="Entidade das Contas e Financiamentos Políticos">
        Entrega das contas anuais
        <Info sobre="a entrega das contas"><Ler>Cada linha é um partido e cada coluna é o ano a que as contas dizem respeito. Um quadrado cheio é um ano com contas entregues, e abre o documento do partido. Um quadrado com uma cruz é um ano em que o partido não as entregou. Sem quadrado, o partido não está na lista desse ano.</Ler>Os partidos têm de entregar as contas de cada ano até 31 de maio do ano seguinte. A cor mais clara marca as contas que, segundo a Entidade das Contas, chegaram depois dessa data. Alguns partidos pediram para trocar o documento por uma versão corrigida. Nesse caso, os valores desta página são os da versão corrigida.</Info>
      </TituloSeccao>
      <div className="cdp-legenda"><span><i data-e="s" />Entregues</span><span><i data-e="t" />Entregues depois de 31 de maio</span><span><i data-e="n">×</i>Não entregues</span></div>
      <div className="cdp-entregas" ref={ref} data-visto={visto || undefined} data-sem-movimento="">
        {[l.slice(0, meio), l.slice(meio)].map((q, m) => (
          <table key={m}>
            <thead><tr><th scope="col"><span className="sr-only">Partido</span></th>{d.anos.map((a) => <th key={a} scope="col"><span aria-hidden="true">’{String(a).slice(2)}</span><span className="sr-only">{a}</span></th>)}</tr></thead>
            <tbody>{q.map((p, k) => (
              <tr key={p.id}><th scope="row" title={p.nome}><SimboloPartido sigla={simboloDe(p)} largura={32} altura={18} /><span>{curtoDe(p)}</span></th>
                {d.anos.map((a, j) => { const e = p.entrega[a], c = p.contas[a], at = { "--k": k + j } as React.CSSProperties; return <td key={a}>{!e ? null : e[0] === "n" ? <i data-e="n" style={at} data-dica={`${curtoDe(p)}, contas de ${a}\nNão entregues`}><span aria-hidden="true">×</span><span className="sr-only">Não entregues</span></i> : c && !c.prox ? <a href={DOCUMENTOS + c.doc} target="_blank" rel="noopener" data-e={e[1] ? "t" : "s"} style={at} aria-label={`Contas de ${a}: ${p.nome}`} data-dica={`${curtoDe(p)}, contas de ${a}\n${e[1] ? `Entregues a ${dia(e[1])}` : "Entregues"}${e[2] ? `\nVersão corrigida de ${dia(e[2])}` : ""}\nAbre o documento`} /> : <i data-e={e[1] ? "t" : "s"} style={at} data-dica={`${curtoDe(p)}, contas de ${a}\nEntregues`} />}</td>; })}
              </tr>))}</tbody>
          </table>))}
      </div>
    </section>
  );
}
