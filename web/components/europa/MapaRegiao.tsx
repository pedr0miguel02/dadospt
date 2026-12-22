/**
 * O país na sua região, como num atlas: o mar, a quadrícula, os vizinhos com o nome, o país a azul e a
 * capital marcada. Os vizinhos da UE levam à página de cada um. No canto, o lugar do país na Europa.
 * Fronteiras e capitais: Natural Earth (domínio público), em lib/mapasPaises.ts.
 */
import { MapaZoom } from "@/components/MapaZoom";
import { FORMAS_PAISES } from "@/lib/formasPaises";
import { EUROPA_ALTURA, EUROPA_LARGURA, PAISES_MAPA } from "@/lib/mapaEuropa";
import { MAPA_ALTURA, MAPA_LARGURA, MAPAS_PAISES } from "@/lib/mapasPaises";
import { temSatelite } from "@/lib/paises";
import { PAISES_UE, type PaisUE } from "@/lib/paisesUE";

import { VistasRegiao } from "./VistasRegiao";

const slugPorNome = new Map(PAISES_UE.map((p) => [p.nome, p.slug]));

export function MapaRegiao({ pais, capital }: { pais: PaisUE; capital: string | null }) {
  const m = MAPAS_PAISES[pais.codigo];
  if (!m) return null;
  const ilhas = FORMAS_PAISES[pais.codigo]?.ilhas ?? [];
  // O nome da capital à direita do ponto, ou à esquerda quando não cabe
  const capDireita = m.capital ? m.capital[0] < MAPA_LARGURA - 90 : true;
  return (
    <figure className="pp-regiao">
      <Quadro codigo={pais.codigo} nome={pais.nome} satelite={temSatelite(pais.codigo)}>
        <MapaZoom vista={`0 0 ${MAPA_LARGURA} ${MAPA_ALTURA}`} max={6} role="group" aria-label={`Mapa ${pais.de} e dos países vizinhos`}>
          <defs>
            <linearGradient id="pp-relevo" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="var(--pp-terra-1)" />
              <stop offset="1" stopColor="var(--pp-terra-2)" />
            </linearGradient>
            <filter id="pp-sombra-pais" x="-10%" y="-10%" width="120%" height="120%">
              <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#0b1a4a" floodOpacity="0.28" />
            </filter>
          </defs>
          <rect className="pp-mar" width={MAPA_LARGURA} height={MAPA_ALTURA} />
          <path className="pp-quadricula" d={m.quadricula} />
          {m.vizinhos.map((v, k) => {
            const forma = <path className={v.ue ? "pp-viz pp-viz-ue" : "pp-viz"} d={v.d} />;
            const slug = v.ue && v.nome ? slugPorNome.get(v.nome) : undefined;
            return slug ? (
              <a key={k} href={`/europa/${slug}`} className="pp-viz-ligacao" aria-label={v.nome ?? undefined}>
                <title>{v.nome}</title>
                {forma}
              </a>
            ) : (
              <g key={k}>{forma}</g>
            );
          })}
          {/* Nas vistas de satélite: a volta do país escurecida, para o país sobressair */}
          <path className="pp-sat-veu" d={`M0 0H${MAPA_LARGURA}V${MAPA_ALTURA}H0Z${m.pais}`} fillRule="evenodd" />
          <path className="pp-pais" d={m.pais} fill="url(#pp-relevo)" filter="url(#pp-sombra-pais)" />
          {m.vizinhos.filter((v) => v.rotulo).map((v, k) => (
            <text key={k} className="pp-viz-nome" x={v.rotulo![0]} y={v.rotulo![1]} textAnchor="middle">{v.nome}</text>
          ))}
          {m.capital && (
            <g className="pp-capital" transform={`translate(${m.capital[0]} ${m.capital[1]})`}>
              <circle className="pp-capital-halo" r="9" />
              <circle className="pp-capital-ponto" r="4" />
              {capital && (
                <text x={capDireita ? 9 : -9} y="4" textAnchor={capDireita ? "start" : "end"}>{capital}</text>
              )}
            </g>
          )}
        </MapaZoom>
        <svg className="pp-regiao-europa" viewBox={`0 0 ${EUROPA_LARGURA} ${EUROPA_ALTURA}`} role="img" aria-label={`Localização ${pais.de} na Europa`}>
          {PAISES_MAPA.map((p) => (
            <path key={p.id} d={p.d} className={p.id === pais.numerico ? "pp-loc-pais" : p.nome ? "pp-loc-ue" : "pp-loc-fora"} />
          ))}
        </svg>
      </Quadro>
      {ilhas.length > 0 && (
        <div className="pp-ilhas">
          {ilhas.map((i) => (
            <figure key={i.nome}>
              <svg viewBox={`-6 -6 ${i.largura + 12} ${i.altura + 12}`} role="img" aria-label={i.nome}>
                <path className="pp-terra" d={i.d} fill="url(#pp-relevo)" />
              </svg>
              <figcaption>{i.nome}</figcaption>
            </figure>
          ))}
        </div>
      )}
      <figcaption className="pp-regiao-nota">
        {ilhas.length > 0 ? `${ilhas.map((i) => i.nome).join(" e ")} noutra escala. ` : ""}Toque num país vizinho da UE para abrir a sua página.
        {temSatelite(pais.codigo) && " Imagens de satélite: NASA Earth Observatory (Blue Marble e Black Marble)."}
      </figcaption>
    </figure>
  );
}

/** O quadro do mapa: com as imagens de satélite, as três vistas; sem elas, só o desenho. */
function Quadro({ codigo, nome, satelite, children }: { codigo: string; nome: string; satelite: boolean; children: React.ReactNode }) {
  if (!satelite) return <div className="pp-regiao-quadro">{children}</div>;
  return <VistasRegiao codigo={codigo} nome={nome}>{children}</VistasRegiao>;
}
