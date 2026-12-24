"use client";

/**
 * Um mapa por concelho para as páginas com painel próprio: pinta cada concelho pela classe do valor (mais escuro, mais alto) ou por
 * uma cor dada, aproxima-se e afasta-se, e carregar num concelho escolhe-o. O desenho dos concelhos só se pede no navegador.
 */
import { useEffect, useMemo, useState } from "react";

import { MapaZoom } from "@/components/MapaZoom";
import { classesMapa } from "@/lib/escalaMapa";
import { geometria, type Geometria } from "@/lib/mapaTerritorio";

import "./graficos.css";

export function MapaValores({ valores, dica, rotulo, cor, classe, continente = false, nivel = "concelho", escolhido, aoEscolher, legenda }: {
  valores: Record<string, number | null | undefined>;
  /** O texto do balão, por baixo do nome do concelho. */
  dica: (codigo: string, v: number | null) => string;
  rotulo: string;
  cor?: (v: number) => string;
  /** A classe (0 a 4) de cada concelho, quando os limites têm de ser os mesmos em vários anos. */
  classe?: (codigo: string) => number | undefined;
  continente?: boolean;
  /** «nuts3» desenha as regiões de 2024 em vez dos concelhos. */
  nivel?: "concelho" | "nuts3";
  escolhido?: string | null;
  aoEscolher?: (codigo: string) => void;
  legenda?: React.ReactNode;
}) {
  const [geo, setGeo] = useState<Geometria | null>(null);
  useEffect(() => { let vivo = true; void geometria(nivel, null, continente).then((g) => { if (vivo) setGeo(g); }); return () => { vivo = false; }; }, [continente, nivel]);
  const classes = useMemo(() => {
    const l = Object.entries(valores).flatMap(([codigo, valor]) => (valor === null || valor === undefined ? [] : [{ codigo, valor }]));
    return cor || classe || !l.length ? null : classesMapa(l).porCodigo;
  }, [valores, cor, classe]);
  const eleito = geo && escolhido ? geo.formas.find((f) => f.codigo === escolhido) : null;
  return (
    <div className="mpv">
      {geo ? (
        <MapaZoom vista={geo.vista} max={9} role="group" aria-label={rotulo}>
          {geo.caixas.map((c) => <rect key={c.codigo} className="mapa-caixa" x={c.caixa[0]} y={c.caixa[1]} width={c.caixa[2]} height={c.caixa[3]} rx={6} aria-hidden="true" />)}
          {geo.formas.map((f) => {
            const v = valores[f.codigo] ?? null, k = classe ? classe(f.codigo) : classes?.get(f.codigo);
            return <path key={f.codigo} d={f.d} fillRule="evenodd" className={`mpv-area${v === null || (k === undefined && !cor) ? " vazia" : k === undefined ? "" : ` mapa-${k + 1}`}`} style={v !== null && cor ? { fill: cor(v) } : undefined} data-dica={`${f.nome}\n${dica(f.codigo, v)}`} onClick={() => aoEscolher?.(f.codigo)} />;
          })}
          {eleito && <path d={eleito.d} fillRule="evenodd" className="mpv-eleito" />}
        </MapaZoom>
      ) : <div className="mpv-espera" />}
      {legenda}
    </div>
  );
}
