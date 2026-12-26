"use client";

/** O quadro azul da página de cada concelho: a previsão do IPMA, a contar do dia de hoje em Lisboa. */
import { CEUS, corTemp } from "@/lib/ceus";
import { ANGULO_RUMO, ceuDoTipo, RUMOS, VENTO } from "@/lib/meteoClasses";
import type { DiaPrevisao } from "@/lib/meteorologia";
import { useDesdeHoje } from "@/lib/useDesdeHoje";

import { IconeTempo } from "./IconeTempo";

const SEMANA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", weekday: "long" });
const DIA_CURTO = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", day: "numeric", month: "long" });
const grau = (v: number | null) => (v === null ? "—" : `${Math.round(v)}°`.replace("-", "−"));

export function PrevisaoConcelho({ nome, dias: lidos, tipos }: { nome: string; dias: { data: string; d: DiaPrevisao }[]; tipos: Record<string, string> }) {
  const dias = lidos.slice(useDesdeHoje(lidos.map((x) => x.data)));
  const hoje = dias[0]?.d;
  if (!hoje) return null;
  const [c1, c2, brilho] = CEUS[ceuDoTipo(hoje[3])];
  const validos = dias.flatMap(({ d }) => (d ? [d] : []));
  const tmin = Math.min(...validos.flatMap((d) => (d[0] !== null ? [d[0]] : [])));
  const tmax = Math.max(...validos.flatMap((d) => (d[1] !== null ? [d[1]] : [])));
  const pos = (v: number) => ((v - tmin) / Math.max(tmax - tmin, 1)) * 100;
  return (
    <div className="ptc" style={{ "--ceu-1": c1, "--ceu-2": c2, "--brilho": brilho } as React.CSSProperties}>
      <div className="ptc-hoje">
        <h3 className="ptc-local">{nome}</h3>
        <p className="ptc-quando">Hoje, {DIA_CURTO.format(new Date(`${dias[0].data}T12:00:00Z`))}</p>
        <div className="ptc-grande">
          <IconeTempo ceu={ceuDoTipo(hoje[3])} titulo={tipos[String(hoje[3])]} tamanho={68} />
          <p className="ptc-max">{grau(hoje[1])}</p>
          <p className="ptc-min">mín. {grau(hoje[0])}</p>
        </div>
        <p className="ptc-descricao">{tipos[String(hoje[3])]}</p>
        <p className="ptc-extra">
          {hoje[2] !== null && <span>Chuva {Math.round(hoje[2])}&nbsp;%</span>}
          {VENTO[hoje[4]] && (
            <span>
              Vento {VENTO[hoje[4]]}
              {RUMOS[hoje[5]] && <> de {RUMOS[hoje[5]]} <i className="ptc-seta" aria-hidden="true" style={{ rotate: `${(ANGULO_RUMO[hoje[5]] ?? 0) + 180}deg` }} /></>}
            </span>
          )}
        </p>
      </div>
      <ol className="ptc-dias" aria-label="Previsão para os próximos dias">
        {dias.map(({ data, d }, k) => d && (
          <li key={data}>
            <span className="ptc-dia">{k === 0 ? "Hoje" : k === 1 ? "Amanhã" : SEMANA.format(new Date(`${data}T12:00:00Z`)).replace(/-feira$/, "").replace(/^./, (l) => l.toUpperCase())}</span>
            <IconeTempo ceu={ceuDoTipo(d[3])} titulo={tipos[String(d[3])]} tamanho={30} />
            <span className="ptc-prob">{d[2] !== null && d[2] >= 20 ? `${Math.round(d[2])}\u00a0%` : ""}</span>
            <span className="ptc-tmin">{grau(d[0])}</span>
            <span className="ptc-barra" aria-hidden="true">
              {d[0] !== null && d[1] !== null && (
                <i style={{ left: `${pos(d[0])}%`, width: `${Math.max(pos(d[1]) - pos(d[0]), 4)}%`, background: `linear-gradient(to right, ${corTemp(d[0])}, ${corTemp(d[1])})` }} />
              )}
            </span>
            <span className="ptc-tmax">{grau(d[1])}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
