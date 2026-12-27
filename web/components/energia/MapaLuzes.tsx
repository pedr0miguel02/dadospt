"use client";

/** O continente à noite: cada luz é um concelho. O tamanho é o consumo, a cor é o mês escolhido em relação à média do ano. */
import { useEffect, useMemo, useState } from "react";

import { MapaZoom } from "@/components/MapaZoom";
import { type EnergiaConcelhos, face, MES, porDia, PT } from "@/lib/energiaConcelhosTipos";
import { geometria, type Geometria } from "@/lib/mapaTerritorio";

import { NOMES_TONS, tomDe, TONS } from "./pecas";

type Centro = [string, string, number, number];

export function MapaLuzes({ d, k, lugar, setLugar, nomes }: { d: EnergiaConcelhos | null; k: number; lugar: string; setLugar: (c: string) => void; nomes: Record<string, string> }) {
  const [geo, setGeo] = useState<Geometria | null>(null), [centros, setCentros] = useState<Centro[]>([]);
  useEffect(() => { let vivo = true; void Promise.all([geometria("concelho", null, true), import("@/lib/rotulosConcelhos")]).then(([g, r]) => { if (vivo) { setGeo(g); setCentros(r.ROTULOS_CONCELHOS.map((x) => [x[0], x[1], x[2], x[3]] as Centro)); } }); return () => { vivo = false; }; }, []);
  // As maiores por baixo, para as pequenas ficarem à vista
  const luzes = useMemo(() => { if (!d || !centros.length) return []; const maior = Math.max(...Object.entries(d).filter(([c]) => c !== PT).map(([, x]) => x.d)); return centros.filter((c) => d[c[0]]).map((c) => ({ c: c[0], x: c[2], y: c[3], r: Math.sqrt(d[c[0]].d / maior) * 15 })).sort((a, b) => b.r - a.r); }, [d, centros]);
  // Uma margem à volta, para o brilho das luzes do litoral não ficar cortado
  const vista = useMemo(() => (geo ? ([geo.vista[0] - 16, geo.vista[1] - 6, geo.vista[2] + 22, geo.vista[3] + 12] as const) : null), [geo]);
  if (!geo) return <div className="enc-mapa enc-espera" />;
  const eleito = geo.formas.find((f) => f.codigo === lugar);
  return (
    <div className="enc-mapa" data-sem-movimento="" data-pronto={luzes.length ? "" : undefined}>
      <MapaZoom className="enc-svg" vista={vista!} max={9} role="group" aria-label={`Consumo de eletricidade em baixa tensão em ${MES[k]}, em cada concelho, em relação à média do ano`}>
        <defs>{TONS.map((c, i) => <radialGradient key={c} id={`enc-g${i}`}><stop offset="0" stopColor={c} stopOpacity={0.85} /><stop offset="0.28" stopColor={c} stopOpacity={0.34} /><stop offset="0.62" stopColor={c} stopOpacity={0.09} /><stop offset="1" stopColor={c} stopOpacity={0} /></radialGradient>)}</defs>
        <g className="enc-terra">{geo.formas.map((f) => <path key={f.codigo} d={f.d} fillRule="evenodd" />)}</g>
        <g className="enc-luzes" aria-hidden="true">{luzes.map((l) => { const v = d![l.c].i[k], t = tomDe(v), h = Math.max(0.55, Math.min(1.7, 1 + (v - 100) / 60)); return (
          <g key={l.c} transform={`translate(${l.x} ${l.y})`}><circle className="enc-halo" r={(l.r + 2.2) * 2.5} fill={`url(#enc-g${t})`} style={{ transform: `scale(${h.toFixed(3)})`, opacity: v < 100 ? 0.62 : 1 }} /><circle className="enc-luz" r={Math.max(0.5, l.r * 0.62)} style={{ fill: TONS[t] }} /></g>); })}</g>
        <g className="enc-alvos">{geo.formas.map((f) => { const x = d?.[f.codigo]; return <path key={f.codigo} d={f.d} data-dica={x ? `${nomes[f.codigo] ?? f.nome}\n${MES[k]}: ${face(x.i[k])} média do ano\nMédia do ano: ${porDia(x.d)} por dia` : f.nome} onClick={() => setLugar(f.codigo === lugar ? PT : f.codigo)} />; })}</g>
        {eleito && <path className="enc-eleito" d={eleito.d} />}
      </MapaZoom>
      <ul className="enc-tons" aria-label="Cores: consumo do mês em relação à média do ano">{TONS.map((c, i) => <li key={c}><i style={{ background: c }} />{NOMES_TONS[i]}</li>).reverse()}</ul>
    </div>
  );
}
