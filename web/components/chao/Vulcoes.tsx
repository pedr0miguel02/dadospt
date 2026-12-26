"use client";

/** As erupções dos Açores desde que há gente a contá-las: os vulcões em fila, de oeste para leste, e cada um acende quando chega a sua vez. */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { type Erupcao, num } from "@/lib/chao";
import { useLargura } from "@/lib/useLargura";

/** O povoamento dos Açores foi autorizado em 1439. */
export const DESDE = 1439;
const ONDE: Record<string, string> = { "Sete Cidades": "São Miguel", Picos: "São Miguel", Fogo: "São Miguel", Furnas: "São Miguel" };
const ordinal = ["fraca", "fraca", "moderada", "moderada a forte", "forte", "muito forte", "muito forte"];
export function Vulcoes({ vulcoes, erupcoes }: { vulcoes: Record<string, [number, number, number]>; erupcoes: Erupcao[] }) {
  const l = useMemo(() => erupcoes.filter((e) => e[1] >= DESDE), [erupcoes]), [k, setK] = useState(() => Math.max(0, l.findIndex((e) => e[1] === 1957))), [ref, L] = useLargura<HTMLDivElement>(1200);
  const fila = useMemo(() => [...new Set(l.map((e) => e[0]))].map((n) => ({ n, h: vulcoes[n][0], lon: vulcoes[n][1] })).sort((a, b) => a.lon - b.lon), [l, vulcoes]);
  const estreito = L < 860, H = L < 700 ? 330 : 430, mar = H - 74, passo = L / fila.length, alt = (h: number) => (h > 0 ? 34 + (h / 2351) * (mar - 150) : 0), e = l[k], anos = l.map((x) => x[1]);
  const cone = (i: number, h: number) => { const x = (i + 0.5) * passo, a = alt(h), w = Math.min(passo * 1.25, 60 + a * 0.75), b = 9; return h > 0 ? `M${x - w / 2} ${mar}C${x - w * 0.22} ${mar - a * 0.24} ${x - w * 0.13} ${mar - a * 0.8} ${x - b} ${mar - a}Q${x} ${mar - a + 7} ${x + b} ${mar - a}C${x + w * 0.13} ${mar - a * 0.8} ${x + w * 0.22} ${mar - a * 0.24} ${x + w / 2} ${mar}Z` : `M${x - passo * 0.8} ${H}C${x - passo * 0.62} ${mar + 44} ${x - passo * 0.24} ${mar + 34} ${x - 7} ${mar + 18}h14C${x + passo * 0.24} ${mar + 34} ${x + passo * 0.62} ${mar + 44} ${x + passo * 0.8} ${H}Z`; };
  const q = fila.findIndex((v) => v.n === e[0]), qx = (q + 0.5) * passo, qy = e[4] ? mar + (fila[q].h > 0 ? 4 : 16) : mar - alt(fila[q].h), forca = 0.62 + (e[3] ?? 1) * 0.16, sx = e[4] && fila[q].h > 0 ? qx + passo * 0.44 : qx, contagem = l.filter((x) => x[0] === e[0]).length;
  return (
    <section className="gg-vulcoes" data-fundo="marinho" aria-labelledby="gg-vulcoes">
      <div className="gg-vulcoes-topo"><h2 id="gg-vulcoes">Erupções vulcânicas nos Açores<Info rotulo="Como se lê este gráfico"><Ler>Cada monte é um vulcão dos Açores, de oeste para leste. Na régua, cada ponto é uma erupção: mova a barra ou toque num ponto para ver qual foi. O vulcão em erupção fica destacado.</Ler></Info></h2>
        <div className="gg-vulcoes-frase" aria-live="polite"><p><b>{e[1]}</b></p><p>{e[0].startsWith("Banco") ? e[0] : ONDE[e[0]] ? `${e[0]}, em ${ONDE[e[0]]}` : e[0]}{e[4] ? ": erupção no fundo do mar" : ""}{e[5] ? `${e[4] ? ", " : ": "}${e[5]}` : ""}. {e[2] && e[2] !== e[1] ? `Durou até ${e[2]}. ` : ""}{e[3] !== null ? `Explosividade ${ordinal[e[3]]}. ` : ""}{contagem > 1 ? `Este vulcão teve ${contagem} erupções desde o povoamento.` : ""}<Info sobre="as erupções">Erupções confirmadas nos Açores desde 1439, quando o rei autorizou o povoamento, segundo o Programa Global de Vulcanismo da Smithsonian Institution, que reúne os registos históricos e as datações. As mais antigas têm datas aproximadas. A explosividade é o índice internacional, de 0 a 8. Os vulcões estão em fila de oeste para leste, com a altura proporcional à altitude do cimo. Os que não entram em erupção há mais tempo, como os das Flores, da Graciosa e da Madeira, não aparecem.</Info></p></div></div>
      <div className="gg-ilhas" ref={ref}>
        <svg width={L} height={H} role="img" aria-label={`Vulcões dos Açores: ${fila.map((v) => v.n).join(", ")}`}>
          <defs><radialGradient id="gg-clarao"><stop offset="0" stopColor="#ffc72e" stopOpacity="0.85" /><stop offset="0.35" stopColor="#f2593d" stopOpacity="0.5" /><stop offset="1" stopColor="#f2593d" stopOpacity="0" /></radialGradient></defs>
          <g key={k} transform={`translate(${sx} ${qy})`}>
            <circle r={90 * forca} fill="url(#gg-clarao)" className="gg-clarao" />
            {Array.from({ length: 9 }, (_, i) => <circle key={i} r={(9 + (i % 4) * 5) * forca} className="gg-fumo" style={{ "--dx": `${((i * 37) % 60) - 22}px`, "--dy": `${-(70 + ((i * 53) % 80)) * forca}px`, "--i": i } as React.CSSProperties} />)}
            {!e[4] && Array.from({ length: 12 }, (_, i) => <circle key={i} r={2.2 + (i % 3)} className="gg-lava" style={{ "--dx": `${(((i * 41) % 100) - 50) * forca}px`, "--dy": `${-(40 + ((i * 29) % 60)) * forca}px`, "--i": i } as React.CSSProperties} />)}
          </g>
          <rect y={mar} width={L} height={H - mar} className="gg-mar" />
          {fila.map((v, i) => <path key={v.n} d={cone(i, v.h)} className="gg-cone" data-aceso={v.n === e[0] ? "" : undefined} data-mar={v.h > 0 ? undefined : ""} onClick={() => { const j = l.findIndex((x, n) => n > k && x[0] === v.n); setK(j >= 0 ? j : l.findIndex((x) => x[0] === v.n)); }} data-dica={`${v.n}\n${v.h > 0 ? `${num(v.h)} m de altitude` : `${num(-v.h)} m abaixo do mar`}\n${l.filter((x) => x[0] === v.n).length} ${l.filter((x) => x[0] === v.n).length === 1 ? "erupção" : "erupções"} desde o povoamento`} />)}
          {!e[4] && <path d={`M${qx - 7} ${qy + 1}q7 7 14 0l${8 * forca} ${46 * forca}q-7-9-10-2t-9 1-9-4z`} className="gg-escorre" key={`l${k}`} />}
          <path d={`M0 ${mar}${Array.from({ length: Math.ceil(L / 32) }, () => "q8 -6 16 0t16 0").join("")}`} className="gg-onda" />
          {fila.map((v, i) => { const x = (i + 0.5) * passo, nome = v.n.replace("Banco D. João de Castro", "D. João de Castro").replace("Banco ", ""); return estreito ? (v.n === e[0] ? <text key={v.n} x={Math.max(60, Math.min(L - 60, x))} y={H - 14} textAnchor="middle" data-aceso="">{nome}</text> : null) : <text key={v.n} x={x} y={H - 14} textAnchor="middle" data-aceso={v.n === e[0] ? "" : undefined}>{nome}</text>; })}
        </svg>
      </div>
      <div className="gg-tempo" role="group" aria-label="Erupções por ano">{l.map((x, i) => <button key={i} type="button" aria-pressed={i === k} onClick={() => setK(i)} style={{ left: `${((x[1] - 1432) / (2026 - 1432)) * 100}%`, "--t": `${11 + (x[3] ?? 0) * 3.4}px` } as React.CSSProperties} data-dica={`${x[1]}\n${x[0]}`} aria-label={`${x[1]}, ${x[0]}`} />)}<span style={{ left: 0 }}>1439</span><span style={{ left: "46%" }}>1700</span><span style={{ right: 0 }}>hoje</span></div>
      <Correr anos={anos} k={k} setK={setK} ms={2100} rotulo="Erupção" />
    </section>
  );
}
