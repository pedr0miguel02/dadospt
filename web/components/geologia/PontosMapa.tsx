"use client";

/**
 * Milhares de pontos no mapa de Portugal sem milhares de elementos: cada camada é um só traço, com um ponto redondo por lugar. O mais
 * próximo do cursor (ou do dedo) destaca-se e mostra o balão.
 */
import { useMemo, useState } from "react";

import { MapaZoom } from "@/components/MapaZoom";
import { LUGARES_PONTOS } from "@/lib/lugaresMapa";
import { MAPA_TEMPO, ponto } from "@/lib/mapaTempo";

import "./pontos.css";

export interface CamadaPontos { id: string; cor: string; r: number; ix: number[]; opaco?: number }
export const noMapa = (lon: number, lat: number): [number, number] => ponto(lat < 34 ? "30" : lon < -20 ? "20" : "11", lat, lon);
/** Só o Continente (as camadas da DGEG não têm nada nas ilhas) ou o país todo, com `ilhas`. */
const CONTINENTE = [296, 8, 328, 622] as const, PAIS = [2, 8, 622, 622] as const;

export function PontosMapa({ pontos, camadas, dica, rotulo, escolhido, aoEscolher, children, filhosDica, ilhas = false }: {
  pontos: [number, number][]; camadas: CamadaPontos[]; dica: (i: number) => string; rotulo: string; escolhido?: number | null; aoEscolher?: (i: number) => void;
  /** Contornos por baixo dos pontos. */
  children?: React.ReactNode; filhosDica?: string; ilhas?: boolean;
}) {
  const xy = useMemo(() => pontos.map(([a, b]) => noMapa(a, b)), [pontos]), [perto, setPerto] = useState<number | null>(null), visiveis = useMemo(() => camadas.flatMap((c) => c.ix), [camadas]);
  const VISTA = ilhas ? PAIS : CONTINENTE;
  const d = useMemo(() => camadas.map((c) => c.ix.map((i) => `M${xy[i][0].toFixed(2)} ${xy[i][1].toFixed(2)}h0`).join("")), [camadas, xy]);
  const achar = (e: React.PointerEvent<SVGGElement>) => {
    const m = e.currentTarget.getScreenCTM(); if (!m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()), lim = (e.pointerType === "mouse" ? 11 : 20) / m.a; let melhor: number | null = null, dist = lim * lim;
    for (const i of visiveis) { const q = (xy[i][0] - p.x) ** 2 + (xy[i][1] - p.y) ** 2; if (q < dist) { dist = q; melhor = i; } }
    if (melhor !== perto) setPerto(melhor);
  };
  const marca = perto !== null && visiveis.includes(perto) ? perto : null;
  return (
    <div className="pmp">
      <MapaZoom vista={VISTA} max={16} lugares={LUGARES_PONTOS} role="group" aria-label={rotulo}>
        <path className="pmp-terra" d={MAPA_TEMPO.continente.d} />
        {ilhas && (["acores", "madeira"] as const).map((p) => { const [x, y, w, h] = MAPA_TEMPO[p].caixa; return <g key={p}><rect className="mapa-caixa" x={x} y={y} width={w} height={h} rx={6} /><path className="pmp-terra" d={MAPA_TEMPO[p].d} /></g>; })}
        <g onPointerMove={achar} onPointerDown={achar} onPointerLeave={() => setPerto(null)} onClick={() => { if (marca !== null) aoEscolher?.(marca); }} data-dica={marca !== null ? dica(marca) : filhosDica} style={marca !== null && aoEscolher ? { cursor: "pointer" } : undefined}>
          <rect className="pmp-alvo" x={VISTA[0]} y={VISTA[1]} width={VISTA[2]} height={VISTA[3]} />
          {children}
          {camadas.map((c, k) => <path key={c.id} className="pmp-pontos" d={d[k]} style={{ stroke: c.cor, "--r": c.r, opacity: c.opaco } as React.CSSProperties} />)}
          {[escolhido, marca].map((i, k) => i !== null && i !== undefined && xy[i] && <path key={k} className="pmp-marca" d={`M${xy[i][0]} ${xy[i][1]}h0`} />)}
        </g>
      </MapaZoom>
    </div>
  );
}
