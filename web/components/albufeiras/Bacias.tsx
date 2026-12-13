/**
 * As 15 bacias, de norte a sul, cada uma como um tubo de nível: a água à altura da percentagem
 * armazenada e um traço na média do mesmo mês desde 1990/91. No telemóvel, os tubos deitam-se.
 */
import { numero } from "@/lib/formato";
import type { BaciaBoletim } from "@/lib/albufeirasTipos";

/** O nome curto, como no mapa do boletim, para debaixo dos tubos. */
const CURTOS: Record<string, string> = { cavado: "Cávado", oeste: "Oeste", alentejo: "Alentejo", barlavento: "Barlavento", sotavento: "Sotavento" };

export function Bacias({ bacias, valores, mes }: { bacias: { id: string; nome: string }[]; valores: Record<string, BaciaBoletim>; mes: string }) {
  return (
    <ol className="ab-bacias">
      {bacias.map((b) => {
        const v = valores[b.id];
        if (!v) return null;
        const estado = v.atual === null ? "sem" : v.atual >= v.media ? "acima" : "abaixo";
        const texto = v.atual === null
          ? `${b.nome}: sem dados nesta semana; média de ${mes}: ${numero(v.media, 0)} %`
          : `${b.nome}: ${numero(v.atual, 1)} %, ${estado === "acima" ? "acima" : "abaixo"} da média de ${mes} (${numero(v.media, 1)} %)`;
        return (
          <li key={b.id} className="ab-bacia" data-estado={estado} style={{ "--p": `${v.atual ?? 0}%`, "--m": `${v.media}%` } as React.CSSProperties}>
            <span className="sr-only">{texto}</span>
            <span className="ab-bacia-valor" aria-hidden="true">
              {v.atual === null ? "s/ dados" : <>{numero(v.atual, 0)}<small>{" "}%</small></>}
            </span>
            <span className="ab-tubo" aria-hidden="true">
              <span className="ab-tubo-agua" />
              <span className="ab-tubo-media" />
            </span>
            <span className="ab-bacia-nome" aria-hidden="true"><span className="ab-nome-longo">{b.nome}</span><span className="ab-nome-curto">{CURTOS[b.id] ?? b.nome}</span></span>
          </li>
        );
      })}
    </ol>
  );
}
