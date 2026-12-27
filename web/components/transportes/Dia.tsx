"use client";

/** O dia dos comboios: quantos estão em circulação a cada hora e o relógio que comanda o mapa. Arrasta-se para mudar a hora. */
import { useMemo, useRef } from "react";

import { Info, Ler } from "@/components/Info";
import { useLargura } from "@/lib/useLargura";

import { diaCurto, diaLongo, diaMes, hora } from "./tempo";

export type Modo = "vivo" | "parado" | "anda";
const A = 92, GRUPOS = ["urbano", "regional", "longo"] as const;
export const NOMES_GRUPO: Record<(typeof GRUPOS)[number], string> = { longo: "Longo curso", regional: "Regionais e InterRegionais", urbano: "Urbanos e Fertagus" };

export function Dia({ curvas, minuto, dia, hoje, modo, aAndar, aoMudar, aoDia, aoAgora, aoAndar, limites, ultimo }: {
  curvas: Record<(typeof GRUPOS)[number], number[]> | null;
  minuto: number; dia: string; hoje: string; modo: Modo; aAndar: boolean;
  aoMudar: (m: number) => void; aoDia: (d: number) => void; aoAgora: () => void; aoAndar: () => void;
  limites: { antes: boolean; depois: boolean };
  /** O último dia dos planos publicados */
  ultimo: string;
}) {
  const [ref, W] = useLargura<HTMLDivElement>(900), arrasta = useRef(false);
  const desenho = useMemo(() => {
    if (!curvas) return null;
    const n = curvas.urbano.length, soma = Array.from({ length: n }, (_, i) => GRUPOS.reduce((s, g) => s + curvas[g][i], 0)), max = Math.max(1, ...soma), x = (i: number) => (i / n) * W, y = (v: number) => A - (v / max) * (A - 12);
    let base = new Array<number>(n).fill(0);
    const areas = GRUPOS.map((g) => { const topo = base.map((b, i) => b + curvas[g][i]), d = `M0 ${y(base[0]).toFixed(1)}${topo.map((v, i) => `H${x(i).toFixed(1)}V${y(v).toFixed(1)}`).join("")}H${W}V${y(base[n - 1]).toFixed(1)}${[...base].reverse().map((v, i) => `V${y(v).toFixed(1)}H${x(n - 1 - i).toFixed(1)}`).join("")}Z`; base = topo; return { g, d }; });
    return { areas, soma, max, n };
  }, [curvas, W]);
  const px = (minuto / 1440) * W, i = desenho ? Math.min(desenho.n - 1, Math.floor((minuto / 1440) * desenho.n)) : 0, agora = desenho?.soma[i] ?? 0;
  const mudar = (e: React.PointerEvent<SVGSVGElement>) => { const b = e.currentTarget.getBoundingClientRect(); aoMudar(Math.max(0, Math.min(1439, ((e.clientX - b.left) / b.width) * 1440))); };
  const primeiro = desenho && !agora ? desenho.soma.findIndex((v, k) => k > i && v > 0) : -1;
  return (
    <div className="tr-dia">
      <div className="tr-dia-cabeca">
        <button type="button" className="tr-anda" onClick={aoAndar} aria-label={aAndar ? "Parar o tempo" : "Ver o dia a passar"}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{aAndar ? <path d="M7 5h4v14H7zM13 5h4v14h-4z" /> : <path d="M8 5v14l11-7z" />}</svg>
        </button>
        <p className="tr-relogio"><b>{hora(minuto)}</b><span aria-live={aAndar ? "off" : "polite"}>{desenho ? (agora ? <><strong>{agora}</strong> {agora === 1 ? "comboio" : "comboios"} em circulação</> : <>Sem comboios em circulação{primeiro > 0 ? `. O primeiro parte às ${hora((primeiro / desenho.n) * 1440)}` : ""}</>) : "A carregar os horários…"}
          <Info sobre="a posição dos comboios"><Ler>Cada ponto no mapa é um comboio no sítio em que devia estar a esta hora, segundo o horário publicado. O gráfico mostra quantos comboios estão em circulação ao longo do dia. Arraste a linha para mudar a hora ou use o botão para ver o dia a passar.</Ler>Os horários são os da CP e da Fertagus. A posição é calculada pelo horário: não mostra atrasos nem supressões. Entre duas estações, supõe‑se que o comboio segue pelo caminho mais curto e a uma velocidade regular.</Info></span></p>
        <div className="tr-dia-escolha">
          <button type="button" onClick={() => aoDia(-1)} disabled={!limites.antes} aria-label="Dia anterior"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" /></svg></button>
          <span aria-live="polite" aria-label={diaLongo(dia)}>{dia === hoje ? `Hoje, ${diaMes(dia)}` : diaCurto(dia)}</span>
          <button type="button" onClick={() => aoDia(1)} disabled={!limites.depois} aria-label="Dia seguinte"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" /></svg></button>
          <button type="button" className="tr-agora" onClick={aoAgora} aria-pressed={modo === "vivo"}>Agora</button>
        </div>
      </div>
      <div ref={ref} className="tr-dia-grafico">
        <svg width={W} height={A + 22} viewBox={`0 0 ${W} ${A + 22}`} role="slider" tabIndex={0} aria-label="Hora do dia" aria-valuemin={0} aria-valuemax={1439} aria-valuenow={Math.round(minuto)} aria-valuetext={`${hora(minuto)}, ${agora} comboios em circulação`}
          onPointerDown={(e) => { arrasta.current = true; e.currentTarget.setPointerCapture(e.pointerId); mudar(e); }} onPointerMove={(e) => { if (arrasta.current) mudar(e); }} onPointerUp={() => { arrasta.current = false; }} onPointerCancel={() => { arrasta.current = false; }}
          onKeyDown={(e) => { const d = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -60, PageUp: 60 }[e.key]; if (d) aoMudar(Math.max(0, Math.min(1439, minuto + d))); else if (e.key === "Home") aoMudar(0); else if (e.key === "End") aoMudar(1439); else return; e.preventDefault(); }}>
          {desenho?.areas.map((a) => <path key={a.g} d={a.d} data-g={a.g} />)}
          <line x1="0" x2={W} y1={A} y2={A} className="tr-dia-base" />
          {Array.from({ length: W < 560 ? 5 : 9 }, (_, k, h = (k * 24) / (W < 560 ? 4 : 8)) => <text key={k} x={Math.min(W - 1, Math.max(1, (h / 24) * W))} y={A + 17} textAnchor={h === 0 ? "start" : h === 24 ? "end" : "middle"}>{h}h</text>)}
          {desenho && <g transform={`translate(${px.toFixed(1)} 0)`} className="tr-dia-mao"><line y1="0" y2={A} /><circle cy={A - (agora / desenho.max) * (A - 12)} r="6.5" /></g>}
        </svg>
      </div>
      <ul className="tr-dia-chave">{[...GRUPOS].reverse().map((g) => <li key={g}><i data-g={g} />{NOMES_GRUPO[g]}</li>)}</ul>
      {dia > ultimo && <p className="tr-dia-nota">O plano publicado acaba a {diaLongo(ultimo)}. Depois desse dia, repete‑se a última semana do plano.</p>}
    </div>
  );
}
