"use client";

/** Os pontos negros: os troços onde os acidentes graves se repetem, no mapa e numa lista de placas de estrada. */
import { useMemo, useState } from "react";

import { PontosMapa } from "@/components/geologia/PontosMapa";
import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { num, type PontoNegro, sinal } from "@/lib/estradas";

const junta = (l: (string | number)[]) => (l.length < 2 ? String(l[0] ?? "") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`);
export function Negros({ pontos, anos }: { pontos: PontoNegro[]; anos: number[] }) {
  const vias = useMemo(() => { const m = new Map<string, number[]>(); pontos.forEach((p, i) => m.set(p.v, [...(m.get(p.v) ?? []), i])); return [...m].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], "pt", { numeric: true })); }, [pontos]);
  const [via, setVia] = useState<string | null>(vias[0][0]), [todas, setTodas] = useState(false), eleitos = useMemo(() => (via ? vias.find((v) => v[0] === via)![1] : pontos.map((_, i) => i)), [via, vias, pontos]), coords = useMemo(() => pontos.map((p) => [p.lon, p.lat] as [number, number]), [pontos]);
  const lista = useMemo(() => [...eleitos].sort((a, b) => pontos[b].m - pontos[a].m || pontos[b].ac - pontos[a].ac), [eleitos, pontos]), soma = (f: (p: PontoNegro) => number) => eleitos.reduce((s, i) => s + f(pontos[i]), 0), mostra = todas ? vias : vias.slice(0, 16);
  return (
    <section className="est-negros" aria-labelledby="est-pontos">
      <TituloSeccao id="est-pontos">Pontos negros<Info sobre="os pontos negros"><Ler>Cada marca no mapa é um troço curto com vários acidentes no mesmo ano. As placas são as estradas, com o número de pontos negros de cada uma. Escolha uma placa para ver os seus pontos no mapa e na lista.</Ler>Um ponto negro é um troço de estrada com 200 metros, no máximo, onde num ano houve pelo menos cinco acidentes com vítimas e em que a soma dos indicadores de gravidade passa de 20. A ANSR publica-os para o Continente; a lista mais recente vai de {anos[0]} a {anos[anos.length - 1]}. O mesmo local pode constar da lista em vários anos.</Info></TituloSeccao>
      <div className="est-negros-corpo">
        <PontosMapa pontos={coords} camadas={[{ id: "todos", cor: "var(--tinta-3)", r: 6, ix: pontos.map((_, i) => i), opaco: 0.45 }, { id: "eleitos", cor: "#f2593d", r: 11, ix: eleitos }]} dica={(i) => `${pontos[i].v}, km ${pontos[i].t} (${pontos[i].a})\n${pontos[i].ac} acidentes, ${pontos[i].m === 0 ? "sem mortos" : pontos[i].m === 1 ? "1 morto" : `${pontos[i].m} mortos`}`} rotulo="Mapa dos pontos negros" aoEscolher={(i) => setVia(pontos[i].v)} />
        <div>
          <ul className="est-placas">{mostra.map(([v, l]) => <li key={v}><button type="button" data-tipo={sinal(v)} aria-pressed={v === via} onClick={() => setVia(v === via ? null : v)}>{v}<small>{l.length}</small></button></li>)}{vias.length > 16 && <li><button type="button" className="est-mais" onClick={() => setTodas(!todas)}>{todas ? "Ver menos" : `Mais ${vias.length - 16}`}</button></li>}</ul>
          <p className="est-soma" aria-live="polite"><b>{via ?? "Todas as estradas"}</b> {num(eleitos.length)} {eleitos.length === 1 ? "ponto negro" : "pontos negros"}, com {num(soma((p) => p.ac))} acidentes, {num(soma((p) => p.m))} {soma((p) => p.m) === 1 ? "morto" : "mortos"} e {num(soma((p) => p.g))} feridos graves</p>
          <ol className="est-trocos" tabIndex={0} aria-label="Lista dos pontos negros">{lista.map((i) => { const p = pontos[i]; return <li key={i}><strong>{p.v}, km {p.t.replace(" a ", " ao ")}</strong><span>{p.c}, {p.a}{p.r.length ? <em>Já era ponto negro em {junta(p.r)}</em> : null}</span><b>{num(p.ac)}<small>acidentes</small></b><b data-m={p.m > 0 || undefined}>{num(p.m)}<small>{p.m === 1 ? "morto" : "mortos"}</small></b></li>; })}</ol>
        </div>
      </div>
    </section>
  );
}
