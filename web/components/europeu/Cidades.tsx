"use client";

/**
 * O mesmo par de partidos em duas cidades: em cada 100 votações, quantas vezes votam da mesma forma no Parlamento Europeu e na
 * Assembleia da República. Escolhe-se um partido e os outros alinham-se, cada um com os seus dois pontos.
 */
import { useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { num, partidoPE, PARTIDOS_PE, pct, type SiglaPT } from "@/lib/europeu";
import type { ParCidades } from "@/lib/europeuDados";
import { useLargura } from "@/lib/useLargura";

import { Simbolo } from "./pecas";

const Estrelas = () => <svg viewBox="-21 -21 42 42" aria-hidden="true"><circle r={21} fill="#1557dd" />{Array.from({ length: 12 }, (_, i) => <circle key={i} cx={(17 * Math.sin((i * Math.PI) / 6)).toFixed(2)} cy={(-17 * Math.cos((i * Math.PI) / 6)).toFixed(2)} r={1.7} fill="#ffc72e" />)}</svg>;
const Coral = () => <svg viewBox="-21 -21 42 42" aria-hidden="true"><circle r={21} fill="#c93a20" /></svg>;

export function Cidades({ pares, desde }: { pares: ParCidades[]; desde: string }) {
  const [p, setP] = useState<SiglaPT>("PS"), [ref, L] = useLargura<HTMLDivElement>(1100), ss = PARTIDOS_PE.filter((x) => pares.some((q) => q.a === x.sigla || q.b === x.sigla)), eu = partidoPE(p);
  const linhas = pares.filter((q) => q.a === p || q.b === p).map((q) => ({ o: partidoPE(q.a === p ? q.b : q.a), pe: pct(...q.pe), ar: pct(...q.ar), q })).sort((x, y) => y.pe - x.pe), maior = [...linhas].sort((x, y) => Math.abs(y.pe - y.ar) - Math.abs(x.pe - x.ar))[0];
  return (
    <section className="eur-cidades" data-fundo="ceu" aria-labelledby="eur-duas">
      <TituloSeccao id="eur-duas" fonte="Parlamento Europeu e Assembleia da República, dados abertos">Votações em Bruxelas e em Lisboa<Info sobre="esta comparação"><Ler>Cada linha compara o partido escolhido com outro. O círculo azul é a percentagem de votações iguais no Parlamento Europeu e o vermelho a percentagem na Assembleia da República. Quanto mais afastados, maior a diferença entre as duas.</Ler>Para cada par de partidos, a percentagem das votações em que os dois votaram da mesma forma, desde {desde}, o início da legislatura na Assembleia da República. No Parlamento Europeu, a posição de um partido é a da maioria dos seus eurodeputados que votaram. Não estão incluídas as votações em que todos votaram igual. As votações não são do mesmo tipo: em Bruxelas e Estrasburgo são sobretudo alterações e pontos isolados de textos negociados entre grupos de 27 países; em Lisboa são sobretudo projetos de lei e de resolução inteiros, com o Governo de um lado e a oposição do outro.</Info></TituloSeccao>
      <div className="eur-escolha" role="radiogroup" aria-label="Partido" data-sem-imagem="">{ss.map((x) => <button key={x.sigla} type="button" role="radio" aria-checked={x.sigla === p} aria-label={x.nome} onClick={() => setP(x.sigla)}><Simbolo partido={x.sigla} altura={26} /></button>)}</div>
      <p className="eur-frase" aria-live="polite">Maior diferença {eu.do} é com {maior.o.o}: votam da mesma forma em <b>{Math.round(maior.pe)}&nbsp;%</b> das votações no Parlamento Europeu e em <b>{Math.round(maior.ar)}&nbsp;%</b> na Assembleia da República.</p>
      <div className="eur-eixo" aria-hidden="true" ref={ref}><span>Nunca</span><span>{L < 600 ? "Metade" : "Metade das vezes"}</span><span>Sempre</span></div>
      <ol className="eur-halteres">
        {ss.filter((x) => x.sigla !== p).map((x) => { const i = linhas.findIndex((l) => l.o.sigla === x.sigla), l = linhas[i]; return (
          <li key={x.sigla} style={{ "--l": i, "--pe": l.pe, "--ar": l.ar } as React.CSSProperties} aria-label={`${x.nome}: ${Math.round(l.pe)} % no Parlamento Europeu, ${Math.round(l.ar)} % na Assembleia da República`}>
            <Simbolo partido={x.sigla} altura={24} />
            <div><i /><span className="eur-ar" data-perto={Math.abs(l.pe - l.ar) < (L < 700 ? 18 : 6) || undefined} data-dica={`${eu.nome} e ${x.nome} na Assembleia da República\nVotaram igual em ${num(l.q.ar[0])} de ${num(l.q.ar[1])} votações`}><Coral /><b>{Math.round(l.ar)}</b></span><span className="eur-pe" data-perto={Math.abs(l.pe - l.ar) < (L < 700 ? 18 : 6) || undefined} data-dica={`${eu.nome} e ${x.nome} no Parlamento Europeu\nVotaram igual em ${num(l.q.pe[0])} de ${num(l.q.pe[1])} votações`}><Estrelas /><b>{Math.round(l.pe)}</b></span></div>
          </li>); })}
      </ol>
      <p className="eur-chave"><span><Estrelas />Parlamento Europeu</span><span><Coral />Assembleia da República</span><small>Vezes em cada 100 votações</small></p>
    </section>
  );
}
