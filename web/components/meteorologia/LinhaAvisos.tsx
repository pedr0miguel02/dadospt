"use client";

/**
 * Os avisos do IPMA numa linha do tempo: uma fila por área de aviso e uma barra por aviso, do início ao fim, com a
 * cor do nível. A linha vertical marca o momento atual (a hora do navegador). Ao passar o rato ou tocar numa
 * barra, o quadro dá o texto do aviso.
 */
import { useEffect, useMemo, useState } from "react";

import { NIVEIS_AVISO, type Aviso } from "@/lib/meteoClasses";

const DIA = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" });
const SEMANA = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", weekday: "long", day: "numeric" });
const HORA = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
const ORDEM = new Map(NIVEIS_AVISO.map((n) => [n.id, n.ordem]));
const quando = (iso: string) => HORA.format(new Date(iso)).replace(/\./g, "");
/** Meia-noite (em Lisboa) do dia de um instante, em milissegundos. */
function meiaNoite(t: number): number {
  const d = DIA.format(new Date(t));
  // A meia-noite de Lisboa é às 0 h ou à 1 h UTC (hora de inverno ou de verão)
  for (const h of [0, -1, 1]) {
    const m = Date.parse(`${d}T00:00:00Z`) + h * 3600000;
    if (DIA.format(new Date(m)) === d && DIA.format(new Date(m - 1)) !== d) return m;
  }
  return Date.parse(`${d}T00:00:00Z`);
}

export function LinhaAvisos({ avisos, lido }: { avisos: Aviso[]; lido: string }) {
  const [agora, setAgora] = useState(() => Date.parse(lido));
  useEffect(() => { setAgora(Date.now()); }, []);
  const [sel, setSel] = useState<number | null>(null);
  const inicio = meiaNoite(agora);
  const dias = 4;
  const fim = inicio + dias * 86400000;
  const validos = useMemo(() => avisos.map((a, i) => ({ ...a, i, t0: Date.parse(a.inicio), t1: Date.parse(a.fim) })).filter((a) => a.t1 > agora && a.t0 < fim), [avisos, agora, fim]);
  const areas = useMemo(() => {
    const m = new Map<string, typeof validos>();
    for (const a of validos) m.set(a.nome, [...(m.get(a.nome) ?? []), a]);
    return [...m.entries()].sort(([na, xa], [nb, xb]) => Math.max(...xb.map((x) => ORDEM.get(x.nivel) ?? 0)) - Math.max(...xa.map((x) => ORDEM.get(x.nivel) ?? 0)) || na.localeCompare(nb, "pt"));
  }, [validos]);
  const x = (t: number) => `${Math.max(0, Math.min(100, ((t - inicio) / (fim - inicio)) * 100))}%`;
  const contagem = NIVEIS_AVISO.map((n) => ({ ...n, n: validos.filter((a) => a.nivel === n.id).length })).filter((n) => n.n > 0).reverse();
  const a = sel !== null ? validos.find((v) => v.i === sel) : null;
  return (
    <div className="la">
      <div className="la-resumo">
        {contagem.length ? contagem.map((n) => (
          <span key={n.id} className="la-contagem"><i style={{ background: n.cor }} /><b>{n.n}</b> {n.n === 1 ? "aviso" : "avisos"} {n.id}{n.n === 1 ? "" : "s"}</span>
        )) : <span className="la-calmo">Sem avisos em vigor nem anunciados para os próximos dias.</span>}
      </div>
      {areas.length > 0 && (
        <div className="la-grelha">
          <div className="la-eixo" aria-hidden="true">
            {Array.from({ length: dias }, (_, k) => (
              <span key={k} style={{ left: x(inicio + k * 86400000), width: `${100 / dias}%` }}>
                {k === 0 ? "Hoje" : k === 1 ? "Amanhã" : SEMANA.format(new Date(inicio + k * 86400000 + 43200000)).replace(/-feira/, "").replace(/^./, (c) => c.toUpperCase())}
              </span>
            ))}
          </div>
          <ul className="la-filas">
            {areas.map(([nome, xs]) => (
              <li key={nome}>
                <span className="la-area">{nome}</span>
                <span className="la-pista">
                  {Array.from({ length: dias - 1 }, (_, k) => <i key={k} className="la-divisao" style={{ left: x(inicio + (k + 1) * 86400000) }} />)}
                  {xs.map((v) => {
                    const n = NIVEIS_AVISO.find((z) => z.id === v.nivel)!;
                    return (
                      <button
                        key={v.i}
                        type="button"
                        className={`la-barra la-${v.nivel}${sel === v.i ? " ativa" : ""}`}
                        style={{ left: x(v.t0), width: `calc(${x(v.t1)} - ${x(v.t0)})`, background: n.cor }}
                        onPointerEnter={() => setSel(v.i)}
                        onFocus={() => setSel(v.i)}
                        onClick={() => setSel(v.i)}
                        aria-label={`${nome}: ${n.rotulo.toLowerCase()}, ${v.tipo.toLowerCase()}, de ${quando(v.inicio)} a ${quando(v.fim)}`}
                      >
                        <span>{v.tipo}</span>
                      </button>
                    );
                  })}
                  <i className="la-agora" style={{ left: x(agora) }} aria-hidden="true" />
                </span>
              </li>
            ))}
          </ul>
          <div className="la-quadro" aria-live="polite">
            {a ? (
              <p>
                <b>{a.nome}</b>: {NIVEIS_AVISO.find((n) => n.id === a.nivel)!.rotulo.toLowerCase()} de {a.tipo.toLowerCase()}, de {quando(a.inicio)} a {quando(a.fim)}.
                {a.texto && <span className="la-texto"> {a.texto}</span>}
              </p>
            ) : <p className="la-ajuda">Passe o rato ou toque num aviso para ler o texto do IPMA. A linha fina marca o momento atual.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
