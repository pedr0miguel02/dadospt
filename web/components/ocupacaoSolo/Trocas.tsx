"use client";

/** O que cada classe perdeu e ganhou entre a primeira e a última edição, com a cor da classe para onde foi ou de onde veio. */
import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { classe, CLASSES, ha, type IdSerie, ORDEM, type Serie, sinal } from "@/lib/ocupacaoSolo";
import { useVisto } from "@/lib/useVisto";

import { SERIES } from "./OcupacaoSolo";

export function Trocas({ s, serie, trocar }: { s: Serie; serie: IdSerie; trocar: (x: string) => void }) {
  const [ref, visto] = useVisto<HTMLDivElement>(0.15), M = s.mudou, a = s.anos[0], b = s.anos.at(-1)!;
  const l = ORDEM.map((c) => ({ c, perdeu: CLASSES.map((x) => (x.c === c ? 0 : M[c - 1][x.c - 1])), ganhou: CLASSES.map((x) => (x.c === c ? 0 : M[x.c - 1][c - 1])) })).map((x) => ({ ...x, P: x.perdeu.reduce((t, v) => t + v, 0), G: x.ganhou.reduce((t, v) => t + v, 0) })).sort((x, y) => y.P + y.G - x.P - x.G), max = Math.max(...l.flatMap((x) => [x.P, x.G]));
  const lado = (v: number[], c: number, dir: boolean) => [...CLASSES].map((x) => ({ x, v: v[x.c - 1] })).filter((o) => o.v / max > 0.002).sort((p, q) => q.v - p.v).map((o) => <i key={o.x.c} style={{ width: `${(o.v / max) * 100}%`, background: o.x.cor }} data-dica={dir ? `De ${o.x.nome.toLowerCase()} para ${classe(c).nome.toLowerCase()}\n${ha(o.v)} ha entre ${a} e ${b}` : `De ${classe(c).nome.toLowerCase()} para ${o.x.nome.toLowerCase()}\n${ha(o.v)} ha entre ${a} e ${b}`} />);
  return (
    <section className="oso-seccao" aria-labelledby="mudancas-de-classe">
      <TituloSeccao id="mudancas-de-classe" fonte="Direção‑Geral do Território, Carta de Uso e Ocupação do Solo">
        Área que cada classe perdeu e ganhou entre {a} e {b}
        <Info sobre="as mudanças de classe"><Ler>Para a esquerda está a área que a classe perdeu, com as cores das classes que ficaram no seu lugar. Para a direita está a área que ganhou, com as cores das classes que lá estavam antes. O número à direita é a diferença entre o que ganhou e o que perdeu.</Ler>Os valores resultam da comparação, quadrado a quadrado, da primeira e da última carta da série. Uma área que mudou e voltou à classe inicial não conta.</Info>
      </TituloSeccao>
      <div className="oso-comandos"><Seletor legenda="Série de cartas" valor={serie} onMudar={trocar} opcoes={SERIES} /></div>
      <div className="oso-trocas" data-sem-movimento="" ref={ref} data-visto={visto || undefined}>
        <div className="oso-trocas-topo" aria-hidden="true"><span /><b>Perdeu</b><b>Ganhou</b><span>Diferença</span></div>
        <ul>{l.map((x) => { const q = classe(x.c), dif = x.G - x.P; return (
          <li key={x.c}><b><i style={{ background: q.cor }} />{q.nome}</b><div data-lado="p">{lado(x.perdeu, x.c, false)}<small>{ha(x.P)}</small></div><div data-lado="g">{lado(x.ganhou, x.c, true)}<small>{ha(x.G)}</small></div><strong>{sinal(dif, ha(Math.abs(dif)))}{"\u00a0"}ha</strong></li>); })}</ul>
      </div>
    </section>
  );
}
