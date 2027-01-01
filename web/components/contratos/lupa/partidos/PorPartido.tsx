"use client";

/**
 * As câmaras de cada partido em quatro medidas. Cada ponto é uma câmara e o traço é a do meio (a mediana); em «Resumo», só as do meio, em barras.
 * As quatro medidas aparecem sempre juntas, com os partidos pela ordem do número de câmaras, e a dimensão do município pode escolher-se, porque
 * é ela que mais muda estes números.
 */
import { useMemo, useState } from "react";

import { percentagem } from "@/lib/euros";

import { cores } from "../CamarasEmpresa";
import { mediana, usePartidos } from "./dados";
import { Espera } from "./Espera";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const MEDIDAS = [
  { i: 3, nome: "Valor contratado sem concurso", nota: "por ajuste direto ou consulta prévia" },
  { i: 5, nome: "Valor da empresa que mais recebeu", nota: "em percentagem do que a câmara contratou" },
  { i: 6, nome: "Valor de empresas novas", nota: "sem concurso, no primeiro ano depois da eleição" },
  { i: 4, nome: "Contratos publicados fora do prazo", nota: "mais de 20 dias úteis depois da assinatura" },
] as const;
const DIMENSOES = [["Todos", 0, Infinity], ["Até 10 mil", 0, 10_000], ["10 a 50 mil", 10_000, 50_000], ["Mais de 50 mil", 50_000, Infinity]] as const;
/** Um desvio para cima ou para baixo, sempre igual para o mesmo concelho, para os pontos não se taparem. */
const desvio = (c: string) => ((Number(c) * 7919) % 100) / 100;

export function PorPartido() {
  const [ref, d, erro] = usePartidos<HTMLDivElement>();
  const [ano, setAno] = useState<number | null>(null);
  const [dim, setDim] = useState(0);
  const [todas, setTodas] = useState(true);
  const anos = useMemo(() => [...new Set(d?.camaras.flatMap((c) => c.m.map((m) => m[0])) ?? [])].sort(), [d]);
  const a = ano ?? anos[anos.length - 1];
  const linhas = useMemo(() => {
    if (!d) return [];
    const [, de, ate] = DIMENSOES[dim], por = new Map<number, { c: string; nome: string; m: (typeof d.camaras)[number]["m"][number] }[]>();
    for (const c of d.camaras) {
      const m = c.m.find((x) => x[0] === a);
      if (m && c.h >= de && c.h < ate) por.set(m[1], [...(por.get(m[1]) ?? []), { c: c.c, nome: c.n, m }]);
    }
    return [...por].sort((x, y) => y[1].length - x[1].length || d.p[x[0]][1].localeCompare(d.p[y[0]][1], "pt"));
  }, [d, a, dim]);
  return (
    <div ref={ref}>
      {!d ? <Espera erro={erro} altura={520} /> : (
        <div className="ptd">
          <div className="ptd-escolhas">
            <div><span>Câmaras eleitas em</span><div className="es-opcoes" role="group" aria-label="Câmaras eleitas em">{anos.map((x) => <button key={x} type="button" aria-pressed={x === a} onClick={() => setAno(x)}>{x}</button>)}</div></div>
            <div><span>Habitantes do município</span><div className="es-opcoes" role="group" aria-label="Habitantes do município">{DIMENSOES.map(([t], i) => <button key={t} type="button" aria-pressed={i === dim} onClick={() => setDim(i)}>{t}</button>)}</div></div>
            <div><span>O que se vê</span><div className="es-opcoes" role="group" aria-label="O que se vê"><button type="button" aria-pressed={todas} onClick={() => setTodas(true)}>Cada câmara</button><button type="button" aria-pressed={!todas} onClick={() => setTodas(false)}>Resumo</button></div></div>
          </div>
          <p className="ptd-dica">{todas ? "Cada ponto é uma câmara: quanto mais à direita, maior a percentagem. O traço é a câmara do meio do partido e o número à direita é o valor dela. Passe o rato ou toque num ponto para ver o município." : "Cada barra é o valor da câmara do meio do partido: metade das câmaras tem mais e metade tem menos."}</p>
          <div className="ptd-medidas">
            {MEDIDAS.map(({ i, nome, nota }) => {
              const grupos = linhas.map(([p, l]) => { const com = l.filter((x) => x.m[i] !== null); return { p, com, med: mediana(com.map((x) => x.m[i]!)) }; }).filter((g) => g.com.length > 0);
              const topo = todas ? Math.max(10, ...grupos.flatMap((g) => g.com.map((x) => x.m[i]!))) : Math.max(5, ...grupos.map((g) => g.med)), max = todas ? Math.min(Math.ceil(topo / 10) * 10, 100) : topo;
              return (
                <section key={nome} aria-label={nome}>
                  <h4>{nome}<small>{nota}</small></h4>
                  <ol>
                    {grupos.map(({ p, com, med }) => (
                      <li key={d.p[p][0]} style={cores(d.p[p])}>
                        <span title={d.p[p][2]}>{d.p[p][1]}<small>{n(com.length)}</small></span>
                        {todas ? (
                          <span className="ptd-pista">
                            {com.map((x) => <i key={x.c} data-dica={`${x.nome}\n${d.p[p][1]}, ${percentagem(x.m[i]!)}\n${n(x.m[2])} contratos no mandato`} style={{ left: `${(Math.min(x.m[i]!, max) / max) * 100}%`, top: `${14 + desvio(x.c) * 72}%` }} />)}
                            {com.length > 1 && <b style={{ left: `${(med / max) * 100}%` }} />}
                          </span>
                        ) : <span className="ptd-tubo" aria-hidden="true"><i style={{ width: `${Math.max((med / max) * 100, 0.6)}%` }} /></span>}
                        <strong>{percentagem(med)}</strong>
                      </li>
                    ))}
                  </ol>
                  {todas && <div className="ptd-eixo" aria-hidden="true"><span>0</span><span>{max} %</span></div>}
                </section>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
