"use client";

/**
 * O estado do mar previsto pelo IPMA ao longo da costa, de norte para sul, e nas ilhas: cada ponto tem uma onda
 * desenhada com a altura prevista (a mesma escala em todos), o período, a direção da ondulação e a temperatura
 * da água. Escolhe-se o dia (hoje e os dois seguintes).
 */
import { aPartirDe, useDesdeHoje } from "@/lib/useDesdeHoje";
import { useEffect, useRef, useState } from "react";

import { Seletor } from "@/components/Seletor";
import { ANGULO_RUMO, RUMOS } from "@/lib/meteoClasses";
import type { DiaMar, LocalTempo } from "@/lib/meteorologia";

import { corTemp } from "@/lib/ceus";
import { rotuloDia } from "./Previsao";

const metros = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 });
const ORDEM = ["Viana do Castelo", "Porto", "Figueira da Foz", "Lisboa", "Sines", "Sagres", "Faro", "Funchal", "Porto Santo", "Ponta Delgada", "Horta", "Santa Cruz das Flores"];
const nome = (n: string) => n.replace(/, [Cc]osta$/, "");

/** Uma onda com a altura (0 a 1) dada, repetida para poder deslizar. */
/**
 * Duas cristas desfasadas, desenhadas em píxeis e deslocadas pelo compositor (sem redesenhar a cada fotograma):
 * a amplitude segue a altura das ondas (numa escala fixa, até 5 m) e o comprimento segue o período.
 */
const LARGURA_ONDA = 1400;
function Onda({ altura, periodo }: { altura: number; periodo: number | null }) {
  const a = 2 + Math.sqrt(Math.min(Math.max(altura, 0), 5) / 5) * 12;
  const comp = Math.round(60 + Math.min(periodo ?? 8, 16) * 6);
  const crista = (base: number, amp: number, desvio: number) => {
    const partes: string[] = [];
    for (let x = -desvio; x <= LARGURA_ONDA + comp; x += comp) partes.push(`Q${x + comp / 4} ${base - amp} ${x + comp / 2} ${base} T${x + comp} ${base}`);
    return `M${-desvio} ${base} ${partes.join(" ")} V30 H${-desvio} Z`;
  };
  const estilo = { "--comp": `${comp}px` } as React.CSSProperties;
  return (
    <div className="mr-onda" aria-hidden="true">
      <svg className="mr-onda-tras" width={LARGURA_ONDA} height={30} viewBox={`0 0 ${LARGURA_ONDA} 30`} style={estilo}><path d={crista(13, a * 0.7, comp / 2)} /></svg>
      <svg width={LARGURA_ONDA} height={30} viewBox={`0 0 ${LARGURA_ONDA} 30`} style={estilo}><path d={crista(17, a, 0)} /></svg>
    </div>
  );
}

export function EstadoMar({ datas: datasLidas, locais, valores: valoresLidos }: { datas: string[]; locais: LocalTempo[]; valores: Record<string, DiaMar[]> }) {
  const { datas, valores } = aPartirDe(datasLidas, valoresLidos, useDesdeHoje(datasLidas));
  const [escolhido, setK] = useState(0);
  const k = Math.min(escolhido, datas.length - 1);
  // As ondas só se mexem enquanto a secção está à vista
  const raiz = useRef<HTMLDivElement>(null);
  const [visivel, setVisivel] = useState(false);
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisivel(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const lista = [...locais].sort((a, b) => ORDEM.indexOf(nome(a.nome)) - ORDEM.indexOf(nome(b.nome)));
  const grupos = [
    { titulo: "Costa do continente", itens: lista.filter((l) => !["20", "30"].includes(l.regiao)) },
    { titulo: "Madeira e Açores", itens: lista.filter((l) => ["20", "30"].includes(l.regiao)) },
  ];
  return (
    <div className="mr" ref={raiz} data-visivel={visivel || undefined}>
      <Seletor legenda="Dia" opcoes={datas.map((d, i) => ({ valor: String(i), rotulo: rotuloDia(d, i) }))} valor={String(k)} onMudar={(v) => setK(Number(v))} />
      <div className="mr-colunas">
        {grupos.map((g) => (
          <div key={g.titulo} className="mr-grupo">
            <p className="mr-titulo">{g.titulo}</p>
            <ol className="mr-costa">
              {g.itens.map((l) => {
                const d = valores[l.id]?.[k];
                if (!d) return null;
                const [min, max, pmin, pmax, dir, , amax] = d;
                return (
                  <li key={l.id}>
                    <div className="mr-cabeca">
                      <span className="mr-nome">{nome(l.nome)}</span>
                      <b className="mr-altura">{min !== null && max !== null && metros(min) !== metros(max) ? `${metros(min)} a ${metros(max)}` : max !== null ? metros(max) : "—"}&nbsp;m</b>
                    </div>
                    <p className="mr-valores">
                      {pmin !== null && pmax !== null && <span>ondas a cada {Math.round(pmin) === Math.round(pmax) ? Math.round(pmax) : `${Math.round(pmin)} a ${Math.round(pmax)}`}&nbsp;s</span>}
                      {RUMOS[dir] && (
                        <span className="mr-dir">
                          {ANGULO_RUMO[dir] !== undefined && <i className="pv-seta" aria-hidden="true" style={{ rotate: `${ANGULO_RUMO[dir] + 180}deg` }} />}
                          de {RUMOS[dir]}
                        </span>
                      )}
                      {amax !== null && <span className="mr-agua" style={{ "--cor": corTemp(amax) } as React.CSSProperties}>água a {Math.round(amax)}&nbsp;°C</span>}
                    </p>
                    <Onda altura={max ?? 0} periodo={pmax} />
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </div>
      <p className="mr-nota">A altura das ondas é a altura significativa (a média do terço mais alto); o período é o tempo entre ondas.</p>
    </div>
  );
}
