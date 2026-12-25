"use client";

/** Quem entrou e quem saiu, ano a ano: figuras de cinco mil pessoas acima e abaixo do chão. As que levam bengala saíram para a reforma. */
import { useState } from "react";

import { Info } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import type { Fluxo } from "@/lib/empregoPublicoTipos";
import { useAnimado } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

const CADA = 5000, n0 = (v: number) => Math.round(v).toLocaleString("pt-PT");
function Conta({ v, sinal = false }: { v: number; sinal?: boolean }) { const a = useAnimado(v); return <>{sinal && (v > 0 ? "+" : "−")}{n0(Math.abs(a))}</>; }

export function Portas({ fluxos, fonte }: { fluxos: Fluxo[]; fonte: React.ReactNode }) {
  const [k, setK] = useState(fluxos.length - 1), [ref, W] = useLargura<HTMLParagraphElement>(1160), [caixa, visto] = useVisto<HTMLDivElement>(0.3), f = fluxos[k], saldo = f.recrutados - f.definitivas;
  const largo = W >= 700, cw = W / fluxos.length, fig = largo ? 15 : Math.min(10.5, cw / 2 - 1.4), alto = fig * 2, passoX = fig + (largo ? 1.5 : 0.8), passoY = alto + 3, cima = Math.ceil(Math.max(...fluxos.map((x) => Math.round(x.recrutados / CADA))) / 2) * passoY + 8, baixo = Math.ceil(Math.max(...fluxos.map((x) => Math.round(x.definitivas / CADA))) / 2) * passoY + 6, faixa = 34, H = cima + faixa + baixo;
  const menos = fluxos.filter((x) => x.recrutados < x.definitivas).map((x) => x.ano);
  return (
    <section className="ep-portas" data-fundo="ceu" aria-labelledby="ep-portas">
      <div className="ep-portas-texto"><TituloSeccao id="ep-portas" ler={<>Cada figura são 5 mil pessoas e cada coluna é um ano. Por cima da faixa dos anos estão as que entraram para o Estado; por baixo, as que saíram de vez, e as vermelhas, com bengala, são as que saíram para a reforma. Quando a parte de cima é mais alta do que a de baixo, entraram mais do que saíram. Toque num ano para ver os números certos.</>}>Quem entra e quem sai</TituloSeccao>
        <p className="ep-abre">Em {menos.slice(0, -1).join(", ")} e {menos.at(-1)} houve mais saídas definitivas do que recrutamentos. Nos outros {fluxos.length - menos.length} anos foi ao contrário.<Info sobre="as entradas e saídas">Contam os novos recrutamentos, incluindo os contratos a prazo e os trabalhadores de entidades que passaram a contar como Estado, e as saídas definitivas: reformas, fim de contrato, rescisões e mortes. Quem só mudou de serviço não entra nestas contas. Um contrato a prazo que acaba e recomeça conta como uma saída e uma entrada.</Info></p></div>
      <dl className="ep-saldo" aria-live="polite"><div><dt>Entraram em {f.ano}</dt><dd><Conta v={f.recrutados} /></dd></div><div><dt>Saíram de vez</dt><dd><Conta v={f.definitivas} /></dd></div><div><dt>Destes, reformados</dt><dd><Conta v={f.reformas} /></dd></div><div data-saldo={saldo > 0 ? "mais" : "menos"}><dt>Diferença</dt><dd><Conta v={saldo} sinal /></dd></div></dl>
      <p className="ep-legenda ep-chave ep-chave-cima" ref={ref}><span><svg viewBox="0 0 24 48" aria-hidden="true"><use href="#ep-mulher" /></svg><b>Entraram</b></span><span>Cada figura são 5 mil pessoas</span></p>
      <div className="ep-fluxo" ref={caixa} data-visto={visto ? "" : undefined} style={{ height: H }}>
        <svg data-denso width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          {fluxos.map((x, i) => {
            const e = Math.round(x.recrutados / CADA), s = Math.round(x.definitivas / CADA), r = Math.round(x.reformas / CADA), x0 = i * cw + cw / 2 - passoX;
            const figura = (j: number, y: number, tipo: string, chave: string) => <use key={chave} href={tipo} x={x0 + (j % 2) * passoX} y={y} width={fig} height={alto} style={{ "--d": `${i * 45 + j * 28}ms` } as React.CSSProperties} />;
            return <g key={x.ano} data-aqui={i === k ? "" : undefined}><rect x={i * cw + 2} y={0} width={cw - 4} height={H} rx={12} />
              <g className="ep-entra">{Array.from({ length: e }, (_, j) => figura(j, cima - (Math.floor(j / 2) + 1) * passoY, j % 5 < 3 ? "#ep-mulher" : "#ep-homem", `e${j}`))}</g>
              <g className="ep-sai">{Array.from({ length: s }, (_, j) => figura(j, cima + faixa + 5 + Math.floor(j / 2) * passoY, j < r ? "#ep-bengala" : j % 5 < 3 ? "#ep-mulher" : "#ep-homem", `s${j}`))}</g></g>;
          })}
        </svg>
        <div className="ep-anos" role="radiogroup" aria-label="Ano" style={{ top: cima, height: faixa }}>{fluxos.map((x, i) => <button key={x.ano} type="button" role="radio" aria-checked={i === k} aria-label={`${x.ano}: entraram ${n0(x.recrutados)}, saíram ${n0(x.definitivas)}, dos quais ${n0(x.reformas)} reformados`} onClick={() => setK(i)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setK(i); }} style={{ "--alto": `${H}px`, "--sobe": `${cima}px` } as React.CSSProperties}>{largo ? x.ano : `’${String(x.ano).slice(2)}`}</button>)}</div>
      </div>
      <p className="ep-legenda ep-chave ep-chave-baixo"><span data-saiu=""><svg viewBox="0 0 24 48" aria-hidden="true"><use href="#ep-mulher" /></svg><b>Saíram</b></span><span data-reforma=""><svg viewBox="0 0 28 48" aria-hidden="true"><use href="#ep-bengala" /></svg><b>Saíram para a reforma</b></span></p>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
