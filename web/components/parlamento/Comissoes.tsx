/**
 * As comissões parlamentares: os membros efetivos de cada grupo, quem preside e as reuniões.
 */
import type { ComissaoAR } from "@/lib/agendaAR";
import { DIAS_SEMANA, MESES, diaDaSemana } from "@/lib/calendario";
import { GrupoChip, SimboloGrupo } from "@/components/parlamento/SimboloGrupo";

const TIPO = { permanente: "Permanente", eventual: "Eventual", inquerito: "Inquérito" } as const;

function quando(dt: string): string {
  const d = dt.slice(0, 10);
  const [, m, dia] = d.split("-").map(Number);
  const hora = dt.length > 10 ? `, ${dt.slice(11, 16)}` : "";
  return `${DIAS_SEMANA[diaDaSemana(d)].replace("-feira", "")}, ${dia} de ${MESES[m - 1]}${hora}`;
}

export function Comissoes({ comissoes }: { comissoes: ComissaoAR[] }) {
  return (
    <ul className="cp-grelha">
      {comissoes.map((c) => {
        const total = Object.values(c.membros).reduce((a, b) => a + b, 0);
        return (
          <li key={c.id ?? c.nome} className="cp" data-tipo={c.tipo}>
            <div className="cp-topo">
              <span className="cp-tipo">{TIPO[c.tipo]}{c.tipo === "permanente" && c.numero ? `, ${c.numero}.ª` : ""}</span>
              <span className="cp-total">{total} membros</span>
            </div>
            <h3 className="cp-nome">{c.nome.replace(/^Comissão /, "").replace(/^./, (x) => x.toUpperCase())}</h3>
            <div className="cp-barra" role="img" aria-label={Object.entries(c.membros).map(([g, n]) => `${g}: ${n}`).join(", ")}>
              {Object.entries(c.membros).map(([g, n]) => (
                <span key={g} data-gp={g} style={{ flexGrow: n }} title={`${g}: ${n}`} />
              ))}
            </div>
            <p className="cp-grupos">
              {Object.entries(c.membros).map(([g, n]) => (
                <span key={g} data-gp={g}><SimboloGrupo sigla={g} />{g} {n}</span>
              ))}
            </p>
            <dl className="cp-factos">
              {c.presidente && (
                <div><dt>Presidente</dt><dd>{c.presidente.nome} <GrupoChip sigla={c.presidente.grupo} /></dd></div>
              )}
              <div><dt>Reuniões feitas</dt><dd>{c.reunioes}</dd></div>
              {c.proxima && <div><dt>Próxima reunião</dt><dd>{quando(c.proxima)}</dd></div>}
            </dl>
          </li>
        );
      })}
    </ul>
  );
}
