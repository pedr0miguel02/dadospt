"use client";

/**
 * A agenda da Assembleia da República, semana a semana: o Plenário (com a ordem do dia), as comissões,
 * a Conferência de Líderes e a agenda do Presidente da Assembleia. A semana de hoje escolhe-se no
 * navegador (pela data de Lisboa), para a página não ficar presa ao dia em que foi compilada.
 */
import { useEffect, useMemo, useState } from "react";

import type { EventoAR, TipoEventoAR } from "@/lib/agendaAR";
import { pontosAgrupados, type Ponto } from "@/lib/agendaPontos";
import { DIAS_SEMANA, MESES, diaDaSemana, hojeLisboa, somar } from "@/lib/calendario";

const NOME_TIPO: Record<TipoEventoAR, string> = {
  plenario: "Plenário",
  comissao: "Comissão",
  subcomissao: "Subcomissão",
  "grupo-trabalho": "Grupo de trabalho",
  "conferencia-lideres": "Conferência de Líderes",
  presidente: "Presidente da Assembleia",
};
const DIAS_CURTOS = ["dom.", "seg.", "ter.", "qua.", "qui.", "sex.", "sáb."];

/** A segunda-feira da semana de uma data. */
const segunda = (d: string) => somar(d, -((diaDaSemana(d) + 6) % 7));

function Plenario({ e }: { e: EventoAR }) {
  const pontos = pontosAgrupados(e.pontos ?? []);
  const visiveis = pontos.slice(0, 5);
  const resto = pontos.slice(5);
  const lista = (ps: Ponto[]) => (
    <ul className="ag-pontos">
      {ps.map((p, k) => (
        <li key={k} data-secao={p.secao ? "" : undefined}>
          {p.ref && <span className="ag-ref">{p.ref}</span>}
          <span>{p.titulo}</span>
        </li>
      ))}
    </ul>
  );
  return (
    <article className="ag-plenario">
      <header>
        <span className="ag-hora">{e.inicio ?? ""}</span>
        <span className="ag-plenario-nome">Plenário</span>
        {e.reuniao && <span className="ag-reuniao">{e.reuniao}</span>}
      </header>
      {pontos.length > 0 ? lista(visiveis) : <p className="ag-sem">A ordem do dia ainda não foi publicada.</p>}
      {resto.length > 0 && (
        <details className="ag-mais">
          <summary>Mais {resto.length} {resto.length === 1 ? "ponto" : "pontos"}</summary>
          {lista(resto)}
        </details>
      )}
    </article>
  );
}

function Outro({ e }: { e: EventoAR }) {
  return (
    <li className="ag-evento" data-tipo={e.tipo}>
      <span className="ag-hora">{e.inicio ?? "—"}</span>
      <span className="ag-evento-corpo">
        <span className="ag-evento-nome">{e.titulo}</span>
        <span className="ag-evento-detalhe">
          {e.tipo !== "comissao" && <span className="ag-tipo">{NOME_TIPO[e.tipo]}</span>}
          {e.reuniao && <span>{e.reuniao}</span>}
          {e.depois_do_plenario && <span>depois do Plenário</span>}
          {e.local && e.tipo === "presidente" && <span>{e.local}</span>}
        </span>
      </span>
    </li>
  );
}

export function AgendaSemana({ eventos, base }: { eventos: EventoAR[]; base: string }) {
  const [hoje, setHoje] = useState(base);
  useEffect(() => setHoje(hojeLisboa()), []);

  const semanas = useMemo(() => {
    const m = new Map<string, EventoAR[]>();
    for (const e of eventos) m.set(segunda(e.data), [...(m.get(segunda(e.data)) ?? []), e]);
    return [...m.entries()].sort(([a], [b]) => (a < b ? -1 : 1));
  }, [eventos]);
  const atual = segunda(hoje);
  // Abre na primeira semana que ainda tem alguma coisa por fazer (ao fim de semana, é a seguinte)
  const inicial = semanas.find(([, es]) => es.some((e) => e.data >= hoje))?.[0] ?? semanas.at(-1)?.[0];
  const [escolhida, setEscolhida] = useState<string | undefined>(undefined);
  const semana = escolhida ?? inicial;
  const doSemana = semanas.find(([s]) => s === semana)?.[1] ?? [];

  const nomeSemana = (s: string) => {
    if (s === atual) return "Esta semana";
    if (s === somar(atual, 7)) return "Próxima semana";
    if (s === somar(atual, -7)) return "Semana passada";
    const [, mm, dd] = s.split("-").map(Number);
    return `Semana de ${dd} de ${MESES[mm - 1]}`;
  };

  // Dias úteis da semana, mais o fim de semana se tiver alguma coisa
  const dias = Array.from({ length: 7 }, (_, k) => somar(semana ?? atual, k)).filter((d, k) => k < 5 || doSemana.some((e) => e.data === d));

  if (!semanas.length) return <p className="ag-sem">A Assembleia ainda não publicou a agenda dos próximos dias.</p>;

  return (
    <div className="ag">
      <div className="ag-semanas" role="tablist" aria-label="Semana">
        {semanas.map(([s, es]) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={s === semana}
            className="chip"
            aria-pressed={s === semana}
            onClick={() => setEscolhida(s)}
          >
            {nomeSemana(s)} <span className="ag-conta">{es.length}</span>
          </button>
        ))}
      </div>
      <ol className="ag-dias" style={{ "--n": dias.length } as React.CSSProperties}>
        {dias.map((d) => {
          const doDia = doSemana.filter((e) => e.data === d);
          const plenarios = doDia.filter((e) => e.tipo === "plenario");
          const outros = doDia.filter((e) => e.tipo !== "plenario");
          const [, mm, dd] = d.split("-").map(Number);
          return (
            <li key={d} className="ag-dia" data-hoje={d === hoje ? "" : undefined} data-passado={d < hoje ? "" : undefined} data-vazio={doDia.length ? undefined : ""}>
              <h3 className="ag-dia-cabeca">
                <span className="ag-dia-semana" title={DIAS_SEMANA[diaDaSemana(d)]}>{DIAS_CURTOS[diaDaSemana(d)]}</span>
                <span className="ag-dia-numero">{dd}</span>
                <span className="ag-dia-mes">{MESES[mm - 1].slice(0, 3)}.</span>
                {d === hoje && <span className="ag-hoje">Hoje</span>}
              </h3>
              {plenarios.map((e) => <Plenario key={`${e.id}-${e.inicio}`} e={e} />)}
              {outros.length > 0 && <ul className="ag-eventos">{outros.map((e) => <Outro key={`${e.id}-${e.titulo}-${e.inicio}`} e={e} />)}</ul>}
              {!doDia.length && <p className="ag-sem">Sem reuniões marcadas.</p>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
