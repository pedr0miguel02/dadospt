"use client";

/** O que cada partido tem e o que deve: dois quadrados com o mesmo canto, um com a área do ativo e outro com a do passivo. */
import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { SimboloPartido } from "@/components/SimboloPartido";
import { TituloSeccao } from "@/components/TituloSeccao";
import { curtoDe, type DadosContasPartidos, eur, simboloDe } from "@/lib/contasPartidos";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

export function Ativos({ d, ano, setAno }: { d: DadosContasPartidos; ano: number; setAno: (a: number) => void }) {
  const [ref, L] = useLargura<HTMLDivElement>(1160), [caixa, visto] = useVisto<HTMLUListElement>(0.1), lado = L < 640 ? 122 : 190;
  const l = d.partidos.filter((p) => p.contas[ano]?.bl).map((p) => ({ p, b: p.contas[ano].bl! })).sort((a, b) => b.b[0] - a.b[0]), max = Math.max(...d.partidos.flatMap((p) => Object.values(p.contas).flatMap((c) => (c.bl ? [c.bl[0], c.bl[2]] : []))));
  const s = (v: number) => (visto && v > 0 ? Math.max(2, Math.sqrt(v / max) * lado) : 0);
  return (
    <section className="cdp-seccao" aria-labelledby="ativo-e-passivo">
      <TituloSeccao id="ativo-e-passivo" fonte="Entidade das Contas e Financiamentos Políticos">
        Ativo e passivo dos partidos no fim de {ano}
        <Info sobre="o ativo e o passivo"><Ler>A área do quadrado azul é o ativo do partido e a do quadrado vermelho é o passivo. Os dois começam no mesmo canto. Quando o vermelho é maior do que o azul, o partido deve mais do que tem. Mova a barra dos anos para ver outro ano.</Ler>O ativo é tudo o que o partido tem: edifícios, dinheiro nos bancos e valores a receber. O passivo é tudo o que deve: a fornecedores, ao Estado, aos bancos e a outros. A diferença entre os dois chama-se fundos patrimoniais. Os partidos estão pela ordem do ativo. Os quadrados mais pequenos têm um tamanho mínimo, para se verem.</Info>
      </TituloSeccao>
      <Correr anos={d.anos} k={d.anos.indexOf(ano)} setK={(k) => setAno(d.anos[k])} ms={1300} />
      <div className="cdp-legenda"><span><i style={{ background: "var(--azulejo)" }} />Ativo</span><span><i style={{ background: "var(--s-es)" }} />Passivo</span></div>
      <div ref={ref}>
        <ul className="cdp-quadros" data-sem-movimento="" ref={caixa}>
          {l.map(({ p, b }) => { const a = s(b[0]), v = s(b[2]), m = Math.max(a, v); return (
            <li key={p.id} data-devedor={b[1] < 0 ? "" : undefined}>
              <div style={{ width: Math.max(m, 4), height: Math.max(m, 4) }} data-dica={`${p.nome}, ${ano}\nAtivo: ${eur(b[0])}\nPassivo: ${eur(b[2])}\nFundos: ${eur(b[1])}`}><i style={{ width: a, height: a }} /><u style={{ width: v, height: v }} /></div>
              <b><SimboloPartido sigla={simboloDe(p)} largura={30} altura={18} />{curtoDe(p)}</b>
              <span><i style={{ background: "var(--azulejo)" }} />{eur(b[0])}</span><span><i style={{ background: "var(--s-es)" }} />{eur(b[2])}</span>
            </li>); })}
        </ul>
      </div>
    </section>
  );
}
