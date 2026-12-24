"use client";

import { useMemo } from "react";

import Link from "@/components/Ligacao";
import { MapaZoom, type Lugar } from "@/components/MapaZoom";

export interface FormaLugar { codigo: string; nome: string; d: string; slug?: string; este?: boolean; fora?: boolean; c?: [number, number, number] }

/** O desenho de MapaLugar, com aproximação, os nomes que cabem e o nome do concelho junto ao cursor. */
export function MapaLugarVivo({ formas, vista, nome, alfinete, todos }: { formas: FormaLugar[]; vista: [number, number, number, number]; nome: string; alfinete: boolean; todos: boolean }) {
  const eu = formas.find((f) => f.este);
  const lugares = useMemo<Lugar[]>(() => formas.filter((f) => f.c && !f.este).map((f) => ({ nome: f.nome, x: f.c![0], y: f.c![1], r: f.c![2] })), [formas]);
  const u = vista[2] / 100;
  return (
    <MapaZoom vista={vista} max={6} lugares={lugares} role="group" aria-label={`Mapa: ${nome}`} style={{ aspectRatio: `${vista[2]} / ${vista[3]}` }}>
      {formas.map((f) => f.fora
        ? <path key={f.codigo} className="md-fora" d={f.d} fillRule="evenodd" data-dica={f.nome} />
        : f.este
          ? <path key={f.codigo} className="md-este" d={f.d} fillRule="evenodd" data-dica={f.nome} />
          : (
            <Link key={f.codigo} href={`/concelhos/${f.slug}`} className="md-ligacao" aria-label={f.nome} data-dica={f.nome}>
              <path className={`md-concelho${todos ? " md-todos" : ""}`} d={f.d} fillRule="evenodd" />
            </Link>
          ))}
      {eu?.c && (
        <g className="md-rotulo" transform={`translate(${eu.c[0]} ${eu.c[1]})`}>
          {alfinete && <><circle className="md-alfinete-halo" r={2.6 * u} /><circle className="md-alfinete-ponto" r={1.1 * u} strokeWidth={0.45 * u} /></>}
          <text className="md-nome mapa-zoom-fixo" fontSize={4.6 * u} strokeWidth={1.1 * u} y={alfinete ? -3.8 * u : 0} dy={alfinete ? 0 : "0.35em"}
            textAnchor={eu.c[0] < vista[0] + vista[2] * 0.22 ? "start" : eu.c[0] > vista[0] + vista[2] * 0.78 ? "end" : "middle"}>{eu.nome}</text>
        </g>
      )}
    </MapaZoom>
  );
}
