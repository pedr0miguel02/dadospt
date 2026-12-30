"use client";

/** As forças portuguesas no estrangeiro: um círculo por lugar, com a área proporcional aos militares previstos, e a lista das missões do lugar escolhido. */
import { useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { DESTACADAS, FONTES, LUGARES, QUEM, raioDefesa, type Quem } from "@/lib/defesa";

const n = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" });
export interface Ponto { x: number; y: number }
export function Destacadas({ terra, portugal, pontos, vista }: { terra: string; portugal: string; pontos: Ponto[]; vista: [number, number] }) {
  const [k, setK] = useState(0), totais = LUGARES.map((l) => l.m.reduce((s, x) => s + x[2], 0)), l = LUGARES[k], raio = raioDefesa, ordem = LUGARES.map((_, i) => i).sort((a, b) => totais[b] - totais[a]);
  const cor = (i: number): Quem => LUGARES[i].m.reduce((a, b) => (b[2] > a[2] ? b : a))[0];
  return (
    <section className="df-destacadas" aria-labelledby="destacadas">
      <TituloSeccao id="destacadas">Forças no estrangeiro<Info sobre="as forças no estrangeiro"><Ler>Cada círculo é um lugar e a área é proporcional ao número de militares previstos. A cor indica a organização com mais militares nesse lugar. Escolha um círculo ou um nome para ver as missões.</Ler>São as Forças Nacionais Destacadas aprovadas para 2025, a edição mais recente. Os números são máximos previstos: muitas missões duram poucos meses e nem todos os militares estão fora ao mesmo tempo. A posição dos círculos é aproximada, para não ficarem uns em cima dos outros.</Info></TituloSeccao>
      <p className="df-abre">Para 2025 estavam previstos {n(DESTACADAS.militares)} militares em {DESTACADAS.missoes} missões, com {DESTACADAS.navios} navios, {DESTACADAS.aeronaves} aeronaves e {DESTACADAS.veiculos} veículos táticos.</p>
      <ul className="df-quem">{(Object.keys(QUEM) as Quem[]).map((q) => <li key={q} data-q={q}><i style={{ flexGrow: QUEM[q].militares }} /><b>{n(QUEM[q].militares)}</b><span>{QUEM[q].nome}</span></li>)}</ul>
      <div className="df-mundo">
        <div className="df-mapa"><svg viewBox={`0 0 ${vista[0]} ${vista[1]}`} role="group" aria-label="Mapa dos lugares com militares portugueses">
          <path d={terra} className="df-terra" /><path d={portugal} className="df-pt" />
          {ordem.map((i, j) => <g key={i} role="button" tabIndex={0} aria-pressed={i === k} aria-label={`${LUGARES[i].nome}: ${totais[i]} militares`} data-q={cor(i)} data-sel={i === k ? "" : undefined} onClick={() => setK(i)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setK(i); } }} transform={`translate(${pontos[i].x} ${pontos[i].y})`} style={{ "--i": j } as React.CSSProperties}><circle r={raio(totais[i]) + 9} className="df-alvo" /><circle r={raio(totais[i])} className="df-bola" />{totais[i] > 90 && <text textAnchor="middle" dy="0.35em">{totais[i]}</text>}</g>)}
        </svg></div>
        <div className="df-missoes" aria-live="polite"><div key={k}><h3>{l.nome}<b>{n(totais[k])}</b></h3><ul>{l.m.toSorted((a, b) => b[2] - a[2]).map(([q, nome, v]) => <li key={nome} data-q={q}><i aria-hidden="true" /><span>{nome}<small>{QUEM[q].nome}</small></span><b>{v}</b></li>)}</ul></div></div>
      </div>
      <ul className="df-lugares">{ordem.map((i) => <li key={i}><button type="button" aria-pressed={i === k} onClick={() => setK(i)}>{LUGARES[i].nome}<b>{totais[i]}</b></button></li>)}</ul>
      <p className="org-fonte">Fonte: Estado‑Maior‑General das Forças Armadas, <a href={FONTES.destacadas}>Forças Nacionais Destacadas 2025</a></p>
    </section>
  );
}
