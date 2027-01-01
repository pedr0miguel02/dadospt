"use client";

/**
 * As empresas com mais valor em cada mandato de uma câmara, com uma fita a ligar as que se mantêm de um mandato para o seguinte, e quanto
 * mudou no ano depois de cada eleição. A mesma regra serve para todos os partidos.
 */
import { useState } from "react";

import { Info, Ler } from "@/components/Info";
import { euros, percentagem } from "@/lib/euros";
import type { MandatoCamara } from "@/lib/mandatosTipos";

import { cores } from "./CamarasEmpresa";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const LINHAS = 6, ALTURA = 74;
const chaveDe = (e: MandatoCamara["e"][number]) => e[0] ?? e[1];

export function Mandatos({ lista, desde, onAbrir }: { lista: MandatoCamara[]; desde: number; onAbrir: (t: "e" | "m", k: string) => void }) {
  const [foco, setFoco] = useState<string | null>(null);
  const [aberta, setAberta] = useState<number | null>(null);
  if (lista.length < 2) return null;
  const periodo = (m: MandatoCamara, i: number) => `${i === 0 ? Math.max(m.ano, desde) : m.ano}–${lista[i + 1]?.ano ?? "hoje"}`;
  const col = 100 / lista.length, meia = col * 0.055;
  const fitas = lista.slice(0, -1).flatMap((m, i) => m.e.flatMap((e, a) => { const b = lista[i + 1].e.findIndex((x) => chaveDe(x) === chaveDe(e)); return b < 0 ? [] : [{ k: chaveDe(e), i, a, b }]; }));
  const ja = new Map<string, number>();
  for (const m of lista) for (const e of m.e) ja.set(chaveDe(e), (ja.get(chaveDe(e)) ?? 0) + 1);
  const mudaram = lista.filter((m) => m.m);
  return (
    <section className="gv" aria-label="As empresas de cada mandato">
      <div className="sn-cabeca">
        <h4>Empresas com mais valor em cada mandato<Info sobre="os mandatos"><Ler>Cada coluna é um mandato, com a cor do partido que presidia à câmara. As empresas estão por ordem do valor contratado. Uma fita liga a mesma empresa em dois mandatos seguidos. Toque num nome para abrir a ficha.</Ler>Um contrato conta para o executivo em funções na data da assinatura. Os contratos assinados até 30 dias depois de uma eleição contam para o mandato anterior, porque a câmara nova ainda não tomou posse. Inclui todos os procedimentos, mas apenas os contratos com uma única empresa vencedora. O primeiro mandato só tem contratos a partir de {desde}.</Info></h4>
        <p>{fitas.length === 0 ? "Nenhuma empresa está entre as seis maiores em dois mandatos seguidos." : <><b>{n(new Set(fitas.map((f) => f.k)).size)}</b> {new Set(fitas.map((f) => f.k)).size === 1 ? "empresa está" : "empresas estão"} entre as seis maiores em dois ou mais mandatos seguidos.</>}{[...ja.values()].some((q) => q > 1) && " As que aparecem em mais do que um mandato têm fundo de cor."}</p>
      </div>
      <div className="mdt" style={{ "--n": lista.length, "--h": `${LINHAS * ALTURA}px` } as React.CSSProperties}>
        <svg className="mdt-fitas" viewBox={`0 0 100 ${LINHAS * ALTURA}`} preserveAspectRatio="none" aria-hidden="true">
          {fitas.map((f) => {
            const x0 = col * (f.i + 1) - meia, x1 = col * (f.i + 1) + meia, y0 = f.a * ALTURA + ALTURA / 2, y1 = f.b * ALTURA + ALTURA / 2, m = (x0 + x1) / 2;
            return <path key={`${f.k}${f.i}`} d={`M${x0},${y0}C${m},${y0} ${m},${y1} ${x1},${y1}`} className={foco ? (foco === f.k ? "foco" : "fora") : undefined} />;
          })}
        </svg>
        <ol>
          {lista.map((m, i) => (
            <li key={m.ano} style={cores(m.p)}>
              <header><b>{m.p[1]}</b><span>{periodo(m, i)}</span><small>{euros(m.v)} em <span>{n(m.n)} contratos</span></small></header>
              <ol>
                {m.e.map((e) => {
                  const k = chaveDe(e);
                  return (
                    <li key={k} data-fora={(foco && foco !== k) || undefined} data-repete={(ja.get(k) ?? 0) > 1 || undefined} onPointerEnter={(x) => { if (x.pointerType === "mouse") setFoco(k); }} onPointerLeave={() => setFoco(null)}>
                      <span>{e[0] ? <button type="button" onClick={() => onAbrir("m", e[0]!)} onFocus={() => setFoco(k)} onBlur={() => setFoco(null)}>{e[1]}</button> : e[1]}</span>
                      <small>{euros(e[3])}{m.v > 0 && <>, {percentagem((e[3] / m.v) * 100)}<span> do total</span></>}</small>
                    </li>
                  );
                })}
              </ol>
            </li>
          ))}
        </ol>
      </div>
      {mudaram.length > 0 && (
        <div className="mdt-depois">
          <h5>Empresas novas no ano depois de cada eleição<Info sobre="as empresas novas"><Ler>A barra inteira é o valor contratado sem concurso no ano depois da posse. A parte cheia é a que coube a empresas novas.</Ler>Uma empresa é nova quando a câmara não tinha nenhum contrato com ela nos três anos anteriores. São considerados os ajustes diretos e as consultas prévias, com pelo menos 20 contratos no ano. Uma percentagem alta tem muitas explicações: obras novas, fundos europeus ou fornecedores que deixaram de responder.</Info></h5>
          <ul>
            {mudaram.map((m) => {
              const x = m.m!, p = x.v ? (100 * x.nv) / x.v : 0, antes = lista[lista.indexOf(m) - 1]?.p, ver = aberta === m.ano;
              return (
                <li key={m.ano}>
                  <p><b>{m.ano}</b>{antes && <span className="mdt-partidos"><i style={cores(antes)} />{m.mudou === 0 ? `${m.p[1]} manteve a câmara` : m.mudou === null ? "um grupo de cidadãos depois de outro" : <>{antes[1]} para <i style={cores(m.p)} />{m.p[1]}</>}</span>}</p>
                  <span className="mdt-pista" aria-hidden="true"><i style={{ width: `${p}%` }} /></span>
                  <p className="mdt-valor"><b>{percentagem(p)}</b><small>{n(x.novas)} {x.novas === 1 ? "empresa nova" : "empresas novas"}</small></p>
                  {x.e.length > 0 && <div className="sn-abrir"><button type="button" aria-expanded={ver} data-sem-imagem="" onClick={() => setAberta(ver ? null : m.ano)}>{ver ? "Fechar" : "Ver as maiores"}</button>{ver && <ul className="prv-nomes">{x.e.map((e) => <li key={chaveDe(e)}>{e[0] ? <button type="button" onClick={() => onAbrir("m", e[0]!)}>{e[1]}</button> : e[1]}<small>{euros(e[3])} em {n(e[2])} {e[2] === 1 ? "contrato" : "contratos"}</small></li>)}</ul>}</div>}
                </li>
              );
            })}
          </ul>
          <p className="gv-nota"><a href="/contratos/camaras#lp-mudanca">Ver o que acontece no conjunto das câmaras</a></p>
        </div>
      )}
    </section>
  );
}
