"use client";

/**
 * A nota da escola e a nota do exame dos mesmos alunos, numa sala de exame vista de cima: 100 carteiras, uma por cada 100 alunos, com a
 * cor de quem desceu, manteve ou subiu. As colunas dos anos, por baixo, servem para escolher o ano.
 */
import { useState } from "react";

import { ListaEscolha } from "@/components/ListaEscolha";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { emCem, n0, n1, type Nivel, type NivelExame, redondo } from "@/lib/examesTipos";
import { useLargura } from "@/lib/useLargura";

const PARTES = [{ id: "desceu", seta: "M0 -5V5M-3.6 1.4L0 5L3.6 1.4" }, { id: "igual", seta: "M-4 -2H4M-4 2H4" }, { id: "subiu", seta: "M0 5V-5M-3.6 -1.4L0 -5L3.6 -1.4" }] as const;

export function Sala({ d, nivel, prova, aoEscolher, opcoes }: { d: Nivel; nivel: NivelExame; prova: string; aoEscolher: (c: string) => void; opcoes: { valor: string; rotulo: string }[] }) {
  const l = d.interna[prova], [ano, setAno] = useState<number | null>(null), e = l.find((x) => x.ano === ano) ?? l[l.length - 1];
  const [caixa, W] = useLargura<HTMLDivElement>(700), cem = emCem(e.partes), v1 = (v: number) => n1(redondo(v, "s"));
  const col = W < 560 ? 10 : 20, lin = 100 / col, passo = (W - 24) / col, c = Math.min(passo * 0.8, 36), alt = col === 10 ? passo * 1.18 : passo * 1.62, Q = W < 560 ? 84 : 108, A = Q + 26 + lin * alt + 8;
  const estado = (i: number) => (i < cem[0] ? 0 : i < cem[0] + cem[1] ? 1 : 2), unidade = nivel === "s" ? "valores" : "níveis", baixou = redondo(e.exame, "s") - redondo(e.escola, "s");
  const a0 = l[0].ano, a1 = d.anoBase, anos = Array.from({ length: a1 - a0 + 1 }, (_, i) => a0 + i);
  return (
    <section aria-labelledby="exn-sala">
      <TituloSeccao id="exn-sala" ler={<>Uma sala de {nivel === "s" ? "exame" : "prova"} vista de cima, com 100 carteiras. Cada carteira é um em cada 100 alunos: vermelha com a seta para baixo se a nota {nivel === "s" ? "do exame" : "da prova"} foi inferior à da escola, cor de madeira se foi igual e azul se foi superior. {nivel === "s" ? "A nota da escola é a que o aluno levava na disciplina antes do exame, de 0 a 20, sem casas decimais; para a comparar, a do exame arredonda-se da mesma maneira. Entram os alunos que frequentaram a disciplina e para quem o exame contou para a concluir. De 2020 a 2023, a fonte não tem a nota da escola." : "Compara o nível dado pela escola no final do ano, de 1 a 5, com o nível da prova final. Entram os alunos que frequentaram o 9.º ano na escola."} As colunas em baixo mostram os outros anos: toque numa para a ver.</>}>{nivel === "s" ? "Nota da escola e nota do exame" : "Nota da escola e nota da prova final"}</TituloSeccao>
      <div className="exn-comandos" data-sem-imagem><label>{nivel === "s" ? "Exame" : "Prova"} <ListaEscolha rotulo="Disciplina" valor={prova} onEscolher={aoEscolher} opcoes={opcoes} /></label></div>
      <div className="exn-sala">
        <div ref={caixa} className="exn-planta">
          <svg width={W} height={A} viewBox={`0 0 ${W} ${A}`} data-denso data-sem-movimento role="img" aria-label={`Em cada 100 alunos, ${cem[0]} desceram, ${cem[1]} mantiveram e ${cem[2]} subiram`}>
            <rect width={W} height={A} rx={14} className="chao" />
            <rect x={W * 0.05} y={10} width={W * 0.9} height={Q - 10} rx={4} className="moldura" /><rect x={W * 0.05 + 5} y={15} width={W * 0.9 - 10} height={Q - 20} rx={2} className="quadro" />
            <g className="giz">
              <text x={W / 2} y={W < 560 ? 36 : 43} textAnchor="middle" className="t">{d.nomes[prova].length > 32 && W < 560 ? "Mat. Aplicada às Ciências Sociais" : d.nomes[prova]}, {e.ano}</text>
              <text x={W / 2} y={Q - (W < 560 ? 21 : 27)} textAnchor="middle" className="n"><tspan className="r">escola </tspan>{v1(e.escola)}<tspan className="r" dx={W < 560 ? 12 : 22}>{nivel === "s" ? "exame" : "prova"} </tspan>{v1(e.exame)}</text>
            </g>
            {Array.from({ length: 100 }, (_, i) => {
              const cx = 12 + passo * ((i % col) + 0.5), cy = Q + 20 + alt * (Math.floor(i / col) + 0.5), s = estado(i);
              return (
                <g key={i} transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)})`} className={`carteira ${PARTES[s].id}`} style={{ "--i": i } as React.CSSProperties}>
                  <rect x={-c * 0.27} y={c * 0.42} width={c * 0.54} height={c * 0.24} rx={c * 0.07} className="cadeira" />
                  <rect x={-c / 2} y={-c * 0.36} width={c} height={c * 0.68} rx={3} className="tampo" />
                  <path key={s} d={PARTES[s].seta} transform={`translate(0 ${-c * 0.02}) scale(${(c / 30).toFixed(2)})`} className="seta" />
                </g>
              );
            })}
          </svg>
        </div>
        <div className="exn-resultado">
          <p className="frase">Em {d.nomes[prova]}, a média foi de <b>{v1(e.escola)}</b> na escola e de <b>{v1(e.exame)}</b> n{nivel === "s" ? "o exame" : "a prova"}{Math.abs(baixou) >= 0.05 && <>: <b>{n1(Math.abs(baixou))}</b> {unidade} a {baixou < 0 ? "menos" : "mais"}</>}. São {n0(e.n)} alunos, em {e.ano}.</p>
          <ul>
            {(["desceu", "igual", "subiu"] as const).map((id, i) => <li key={id} className={id}><b><Rolo texto={String(cem[i])} sempre /></b><span>em 100 tiveram {i === 1 ? `${nivel === "s" ? "a mesma nota" : "o mesmo nível"}` : `${nivel === "s" ? "uma nota" : "um nível"} ${i === 0 ? "inferior" : "superior"}`} n{nivel === "s" ? "o exame" : "a prova"}</span></li>)}
          </ul>
          <div className="exn-anos" role="group" aria-label={"Escolher o ano"}>
            {anos.map((a) => { const x = l.find((z) => z.ano === a), t = x ? emCem(x.partes) : null; return (
              <button key={a} type="button" disabled={!x} aria-pressed={a === e.ano} onClick={() => setAno(a)} data-dica={x && t ? `${a}\nDesceram: ${t[0]} em 100\nMantiveram: ${t[1]}\nSubiram: ${t[2]}\nEscola: ${v1(x.escola)}, ${nivel === "s" ? "exame" : "prova"}: ${v1(x.exame)}` : `${a}\nSem dados`} aria-label={String(a)}>
                <span>{t ? <><i className="subiu" style={{ flexGrow: t[2] }} /><i className="igual" style={{ flexGrow: t[1] }} /><i className="desceu" style={{ flexGrow: t[0] }} /></> : null}</span><em>{String(a).slice(2)}</em>
              </button>); })}
          </div>
        </div>
      </div>
    </section>
  );
}
