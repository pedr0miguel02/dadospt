"use client";

/** As campanhas eleitorais: uma linha por candidatura e um ponto por canal, na percentagem das presenças que o canal lhe deu. */
import { useState } from "react";

import { LogoCanal, temLogo } from "@/components/LogoCanal";
import { Seletor } from "@/components/Seletor";
import { SimboloPartido, temSimbolo } from "@/components/SimboloPartido";
import type { Campanha } from "@/lib/partidosTv";
import { num, pct } from "@/lib/partidosTv";
import { useVisto } from "@/lib/useVisto";

const POR_EXTENSO: Record<string, string> = { CH: "Chega", IL: "Iniciativa Liberal", L: "Livre", BE: "Bloco de Esquerda", CDU: "CDU (PCP e PEV)", AD: "AD (PSD e CDS‑PP)" };
const NOMES: Record<string, [string, string]> = { leg2025: ["Legislativas de 2025", "Legislativas"], pre2026: ["Presidenciais de 2026, 1.ª volta", "Presid., 1.ª"], pre2026b: ["Presidenciais de 2026, 2.ª volta", "Presid., 2.ª"] };

export function Campanhas({ l, cores }: { l: Campanha[]; cores: Record<string, string> }) {
  const [id, setId] = useState(l[0].id), [canal, setCanal] = useState<string | null>(null), c = l.find((x) => x.id === id)!, canais = Object.keys(c.canais), topo = Math.max(...Object.values(c.canais).flatMap(([, v]) => v)), max = topo > 45 ? 62 : topo > 25 ? 32 : 22, [ref, visto] = useVisto<HTMLDivElement>(0.12);
  const marcas = max > 40 ? [0, 20, 40, 60] : max > 25 ? [0, 10, 20, 30] : [0, 5, 10, 15, 20], n = c.linhas.length, partidos = c.linhas.some(temSimbolo);
  return (
    <>
      <div className="ptv-comandos" data-sem-imagem=""><Seletor legenda="Eleição" valor={id} onMudar={(v) => { setId(v); setCanal(null); }} opcoes={l.map((x) => ({ valor: x.id, rotulo: NOMES[x.id]?.[0] ?? x.nome, curto: NOMES[x.id]?.[1] }))} /></div>
      <p className="ptv-frase">{c.nome}. Noticiários de horário nobre, <b>{c.periodo.replace(" a ", "\u00a0a\u00a0")}</b>.</p>
      <div className="ptv-canais" role="group" aria-label="Canal">{canais.map((x) => <button key={x} type="button" aria-pressed={canal === x} onClick={() => setCanal(canal === x ? null : x)} data-texto={temLogo(x) ? undefined : ""}><LogoCanal canal={x} area={1700} largura={88} altura={33} /><small>{num(c.canais[x][0])}</small></button>)}</div>
      <div className="ptv-mesa" ref={ref} data-visto={visto || undefined} data-sem-movimento="" data-muitas={n > 14 || undefined}>
        <div className="ptv-regua" aria-hidden="true"><span /><div>{marcas.map((m) => <i key={m} style={{ left: `${(m / max) * 100}%` }}>{m === marcas.at(-1) ? pct(m, 0) : m}</i>)}</div><span /></div>
        <ul>
          {c.linhas.map((nome, k) => { const v = canais.map((x) => ({ x, v: c.canais[x][1][k] })), a = Math.min(...v.map((x) => x.v)), b = Math.max(...v.map((x) => x.v)), eleito = canal ? c.canais[canal][1][k] : null; return (
            <li key={nome} style={{ "--c": cores[nome] ?? "var(--tinta-3)", "--k": k } as React.CSSProperties}>
              <b>{partidos && <SimboloPartido sigla={nome} largura={38} altura={20} />}<span>{POR_EXTENSO[nome] ?? nome}</span></b>
              <div className="ptv-pista">{marcas.map((m) => <s key={m} style={{ left: `${(m / max) * 100}%` }} />)}<u style={{ left: `${(a / max) * 100}%`, width: `${((b - a) / max) * 100}%` }} />
                {v.map((x) => <i key={x.x} data-fora={canal && canal !== x.x ? "" : undefined} data-sel={canal === x.x ? "" : undefined} style={{ left: `${(x.v / max) * 100}%` }} data-dica={`${POR_EXTENSO[nome] ?? nome}, ${x.x}\n${pct(x.v)} das presenças`} />)}</div>
              <span>{eleito !== null ? pct(eleito) : a === b ? pct(a) : `${num(a, 1)} a ${num(b, 1)}`}</span>
            </li>); })}
        </ul>
      </div>
    </>
  );
}
