/**
 * Mapa da Europa da página /europa: Portugal a azul, os outros Estados-membros da UE a
 * cinzento-azulado e os restantes países mais claros. À entrada, Portugal aparece primeiro
 * e os outros países seguem-se por ordem de distância a Lisboa; no fim, uma onda passa pela
 * costa portuguesa. Ao passar o rato sobre um Estado-membro, aparece o nome; cada um abre a página do país.
 */
import { MapaZoom } from "@/components/MapaZoom";
import { EUROPA_ALTURA, EUROPA_LARGURA, EUROPA_PT_CENTRO, PAISES_MAPA } from "@/lib/mapaEuropa";
import { PAISES_UE } from "@/lib/paisesUE";

import { DicaMapa } from "./DicaMapa";

const PORTUGAL = "620";

export function MapaEuropa() {
  const pt = PAISES_MAPA.find((p) => p.id === PORTUGAL)!;
  const outros = PAISES_MAPA.filter((p) => p.id !== PORTUGAL);
  return (
    <figure className="mapa-europa">
      <DicaMapa>
        <MapaZoom
          className="me-svg"
          vista={`0 0 ${EUROPA_LARGURA} ${EUROPA_ALTURA}`}
          max={6}
                    aria-label="Mapa da Europa com Portugal assinalado a azul e os outros 26 Estados-membros da União Europeia a cinzento."
          focusable="false"
        >
          {outros.map((p) => {
            const caminho = (
              <path
                key={p.id}
                d={p.d}
                className={p.nome ? `me-ue${p.id === "470" ? " me-pequeno" : ""}` : "me-fora"}
                data-nome={p.nome ?? undefined}
                style={{ "--o": p.o } as React.CSSProperties}
              />
            );
            const ue = PAISES_UE.find((x) => x.numerico === p.id);
            return ue ? <a key={p.id} href={`/europa/${ue.slug}`} aria-label={ue.nome}>{caminho}</a> : caminho;
          })}
          <a href="/europa/portugal" aria-label="Portugal">
            <g className="me-portugal" style={{ transformOrigin: `${EUROPA_PT_CENTRO[0]}px ${EUROPA_PT_CENTRO[1]}px` }}>
              <path d={pt.d} className="me-halo" />
              <path d={pt.d} className="me-onda" />
              <path d={pt.d} className="me-pt" data-nome="Portugal" />
            </g>
          </a>
        </MapaZoom>
      </DicaMapa>
      <figcaption className="me-legenda" aria-hidden="true">
        <span><i className="me-chave-pt" />Portugal</span>
        <span><i className="me-chave-ue" />Outros Estados-{"\u2060"}membros da UE</span>
        <span><i className="me-chave-fora" />Fora da UE</span>
      </figcaption>
    </figure>
  );
}
