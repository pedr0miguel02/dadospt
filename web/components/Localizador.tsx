/**
 * Mapa pequeno de Portugal (distritos e regiões autónomas) com um distrito ou um concelho em
 * destaque, para as páginas de cada território. Desenhado no servidor, sem interação.
 */
import { compactar } from "@/lib/caminho";
import { FORMAS_DISTRITOS, REGIOES_MAPA, VISTA_PAIS } from "@/lib/mapaDistritos";

export function Localizador({ distrito, concelho, nome }: {
  /** Código do distrito em destaque (ou do distrito do concelho). */
  distrito: string;
  /** Desenho do concelho em destaque, no mesmo enquadramento. */
  concelho?: string;
  nome: string;
}) {
  return (
    <figure className="localizador">
      <svg viewBox={VISTA_PAIS.join(" ")} role="img" aria-label={`Localização de ${nome} no mapa de Portugal`}>
        {REGIOES_MAPA.map((r) => (
          <g key={`c-${r.codigo}`}>
            <rect className="localizador-caixa" x={r.caixa[0]} y={r.caixa[1]} width={r.caixa[2]} height={r.caixa[3]} rx={6} />
            <text className="localizador-caixa-nome" x={r.rotulo[0]} y={r.rotulo[1]}>{r.nomeCurto}</text>
          </g>
        ))}
        {[...FORMAS_DISTRITOS, ...REGIOES_MAPA].map((f) => (
          <path
            key={f.codigo}
            d={compactar(f.d)}
            fillRule="evenodd"
            className={`localizador-area${f.codigo === distrito ? (concelho ? " distrito" : " destaque") : ""}`}
          />
        ))}
        {concelho && <path d={compactar(concelho)} fillRule="evenodd" className="localizador-area destaque" />}
      </svg>
    </figure>
  );
}
