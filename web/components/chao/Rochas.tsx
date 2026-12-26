"use client";

/** As rochas do continente como pedras numa bancada: o tamanho de cada uma é a área que ocupa. Ao escolher uma, o mapa mostra onde está. */
import { useEffect, useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { type Caixa, MapaZoom } from "@/components/MapaZoom";
import { CAIXA } from "@/components/relevo/MapaTerreno";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosGeologia, type MapaGeologia, num, pedirMapa, ROCHAS } from "@/lib/chao";

import { Texturas } from "./Texturas";

const VISTA: Caixa = [CAIXA.x + 2, CAIXA.y - 4, CAIXA.w - 2, CAIXA.h + 8];
/** Dez contornos de pedra diferentes, em caixas de 100 por 80. */
const PEDRAS = ["M12 52C4 34 16 14 38 9s46-4 56 18-2 42-24 48-50 0-58-23z", "M8 46C6 24 22 6 48 8s48 12 45 38-26 30-48 29S10 68 8 46z", "M14 58C2 44 10 20 30 12s52-8 62 14-4 40-22 47-44 0-56-15z", "M6 40C8 18 30 4 54 7s44 20 40 42-28 26-52 26S4 62 6 40z", "M10 50C6 28 20 8 46 6s50 16 48 40-24 28-46 30S14 72 10 50z", "M16 60C4 48 6 22 28 11s56-3 64 20-8 38-28 44-36-3-48-15z", "M9 44C10 20 34 8 56 9s40 22 36 42-30 24-50 24S8 66 9 44z", "M12 54C2 38 14 14 36 8s54 2 58 26-12 38-34 42-38-6-48-22z", "M8 48C4 26 24 8 50 8s46 18 43 40-26 28-48 27S12 70 8 48z", "M14 56C4 40 12 16 34 10s50 0 58 20-6 40-26 45-42-3-52-19z"];
export function Rochas({ d, lugares }: { d: DadosGeologia; lugares: Record<string, { nome: string; slug: string }> }) {
  const [mapa, setMapa] = useState<MapaGeologia | null>(null), [sel, setSel] = useState(4);
  useEffect(() => { let v = true; pedirMapa().then((m) => { if (v) setMapa(m); }).catch(() => {}); return () => { v = false; }; }, []);
  const tot = d.unidades.reduce((s, u) => s + u.km2, 0), areas = useMemo(() => ROCHAS.map((_, i) => d.unidades.filter((u) => u.r === i).reduce((s, u) => s + u.km2, 0)), [d]), max = Math.max(...areas), ordem = areas.map((a, i) => ({ a, i })).sort((x, y) => y.a - x.a);
  const r = ROCHAS[sel], onde = useMemo(() => d.concelhos.map(([c, l]) => ({ c, p: l.filter(([i]) => d.unidades[i].r === sel).reduce((s, [, p]) => s + p, 0) })).sort((a, b) => b.p - a.p).slice(0, 3), [d, sel]);
  return (
    <section className="gg-seccao" aria-labelledby="gg-rochas">
      <TituloSeccao id="gg-rochas">Tipos de rocha do território<Info sobre="as rochas"><Ler>Cada desenho é uma família de rochas e o seu tamanho corresponde à área que ocupa. Toque numa para ver a sua localização no mapa.</Ler>As unidades do mapa geológico juntaram-se em dez famílias, pela rocha que nelas domina. O tamanho de cada pedra é a área que a família ocupa no continente; as mais raras têm um tamanho mínimo, para serem visíveis. Os desenhos imitam o aspeto de cada rocha.</Info></TituloSeccao>
      <div className="gg-rochas">
        <div className="gg-pedras">{ordem.map(({ a, i }) => { const w = Math.max(0.24, Math.sqrt(a / max)); return (
          <button key={i} type="button" aria-pressed={i === sel} onClick={() => setSel(i)} style={{ "--w": w.toFixed(3) } as React.CSSProperties}>
            <svg viewBox="0 0 100 82" aria-hidden="true"><Texturas id={`ggp${i}`} /><path d={PEDRAS[i]} fill={`url(#ggp${i}-${ROCHAS[i].k})`} style={{ "--e": (0.42 / w).toFixed(2) } as React.CSSProperties} /><path d={PEDRAS[i]} className="gg-pedra-sombra" /></svg>
            <span>{ROCHAS[i].nome}</span><b>{num((a / tot) * 100, a / tot < 0.02 ? 1 : 0)} %</b></button>); })}</div>
        <div className="gg-onde">
          <MapaZoom vista={VISTA} max={10} role="img" aria-label={`Onde há ${r.nome.toLowerCase()} no continente`}>{mapa && <><path d={mapa.contorno} className="gg-base" />{d.unidades.map((u, i) => (u.r === sel ? <path key={i} d={mapa.unidades[i]} className="gg-mancha" fill={r.cor} stroke={r.tinta} data-dica={`${u.n}\n${num(u.km2)} km²`} /> : null))}</>}</MapaZoom>
          <div aria-live="polite"><h3>{r.nome}</h3><p>{r.como}</p><p className="gg-onde-lista">Ocupa mais espaço em {onde.map((o, i) => <span key={o.c}>{i === 1 ? ", " : i === 2 ? " e " : ""}<Link href={`/concelhos/${lugares[o.c]?.slug}`}>{lugares[o.c]?.nome}</Link> ({num(o.p)} %)</span>)}.</p></div>
        </div>
      </div>
    </section>
  );
}
