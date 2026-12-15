"use client";

/**
 * Os atos da 1.ª série do Diário da República, por dia, com filtros pelo tipo de ato e uma caixa
 * para procurar no sumário.
 */
import { useMemo, useState } from "react";

import type { AtoDR } from "@/lib/diarioRepublica";
import { TituloSeccao } from "@/components/TituloSeccao";

const DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
function dia(iso: string) {
  const [a, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  const t = `${DIAS[dt.getUTCDay()]}, ${d} de ${MESES[m - 1]}`;
  return t[0].toUpperCase() + t.slice(1);
}
const semAcentos = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function DiarioRepublica({ atos, grupos }: { atos: (AtoDR & { grupo: string })[]; grupos: { id: string; nome: string; n: number }[] }) {
  const [filtro, setFiltro] = useState<string>("");
  const [procura, setProcura] = useState("");
  const visiveis = useMemo(() => {
    const q = semAcentos(procura.trim());
    return atos.filter((a) => (!filtro || a.grupo === filtro) && (!q || semAcentos(`${a.tipo} ${a.numero} ${a.emissor} ${a.sumario}`).includes(q)));
  }, [atos, filtro, procura]);
  const porDia = useMemo(() => {
    const m = new Map<string, typeof visiveis>();
    for (const a of visiveis) m.set(a.data, [...(m.get(a.data) ?? []), a]);
    return [...m.entries()];
  }, [visiveis]);

  // Todos os dias do primeiro ao último com atos (os dias sem Diário ficam vazios), empilhados pelo tipo de ato
  const calendario = useMemo(() => {
    const m = new Map<string, Record<string, number>>();
    for (const a of atos) { const r = m.get(a.data) ?? {}; r[a.grupo] = (r[a.grupo] ?? 0) + 1; m.set(a.data, r); }
    const datas = [...m.keys()].sort();
    if (datas.length < 3) return null;
    const dias: [string, Record<string, number> | null][] = [];
    for (let t = Date.parse(`${datas[0]}T12:00:00Z`); t <= Date.parse(`${datas.at(-1)}T12:00:00Z`); t += 86400000) {
      const d = new Date(t).toISOString().slice(0, 10);
      dias.push([d, m.get(d) ?? null]);
    }
    const max = Math.max(1, ...[...m.values()].map((r) => Object.values(r).reduce((t, v) => t + v, 0)));
    return { dias, max };
  }, [atos]);

  return (
    <div className="dr">
      {calendario && (
        <figure className="dr-calendario">
          <figcaption>Quantos atos saíram em cada dia</figcaption>
          <div className="dr-calendario-colunas">
            {calendario.dias.map(([d, r], k) => {
              const total = r ? Object.values(r).reduce((t, v) => t + v, 0) : 0;
              const dn = Number(d.slice(8));
              const rotulo = dn === 1 || k === 0 ? `${dn} ${(MESES[Number(d.slice(5, 7)) - 1]).replace(/^(.{3}).{2,}$/, "$1.")}` : String(dn);
              return r ? (
                <a key={d} href={`#dia-${d}`} className="dr-calendario-dia" title={`${dia(d)}: ${total} ${total === 1 ? "ato" : "atos"}`}>
                  <span className="dr-calendario-pilha" style={{ height: `${(total / calendario.max) * 100}%` }}>
                    {grupos.filter((g) => r[g.id]).map((g) => <i key={g.id} data-grupo={g.id} style={{ flexGrow: r[g.id] }} />)}
                  </span>
                  <small data-mes={dn === 1 || k === 0 || undefined}>{rotulo}</small>
                </a>
              ) : (
                <span key={d} className="dr-calendario-dia" data-vazio="" title={`${dia(d)}: sem 1.ª série`}>
                  <span className="dr-calendario-pilha" />
                  <small data-mes={dn === 1 || k === 0 || undefined}>{rotulo}</small>
                </span>
              );
            })}
          </div>
        </figure>
      )}
      <div className="dr-filtros">
        <div className="dr-chips" role="group" aria-label="Tipo de ato">
          <button type="button" className="chip" aria-pressed={!filtro} onClick={() => setFiltro("")}>Todos <small>{atos.length}</small></button>
          {grupos.filter((g) => g.n > 0).map((g) => (
            <button key={g.id} type="button" className="chip" aria-pressed={filtro === g.id} onClick={() => setFiltro(filtro === g.id ? "" : g.id)}>{g.nome} <small>{g.n}</small></button>
          ))}
        </div>
        <label className="dr-procura">
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
          <input type="search" value={procura} onChange={(e) => setProcura(e.target.value)} placeholder="Procurar no sumário (ex.: IRS, rendas, escolas)" aria-label="Procurar no sumário" />
        </label>
      </div>
      {porDia.length === 0 && <p className="dr-vazio">Nenhum ato com esse filtro.</p>}
      {porDia.map(([d, lista]) => {
        const numeros = [...new Set(lista.map((a) => a.diario).filter(Boolean))];
        const doDia = grupos.map((g) => ({ ...g, n: lista.filter((a) => a.grupo === g.id).length })).filter((g) => g.n > 0);
        return (
        <section key={d} id={`dia-${d}`} className="dr-dia" aria-label={dia(d)}>
          <header className="dr-cabecalho">
            <p className="dr-cabecalho-topo">
              <span className="dr-cabecalho-nome">Diário da República</span>
              <span>{numeros.length ? `n.º ${numeros.join(" e ")}, ` : ""}1.ª série</span>
            </p>
            <TituloSeccao base="dr-dia-titulo">{dia(d)}<small>{lista.length} {lista.length === 1 ? "ato" : "atos"}{lista.some((a) => a.suplemento) ? ", com suplemento" : ""}</small></TituloSeccao>
            <div className="dr-composicao" role="group" aria-label="Atos do dia por tipo (escolha um para filtrar)">
              {doDia.map((g) => (
                <button key={g.id} type="button" data-grupo={g.id} style={{ flexGrow: g.n }} title={`${g.nome}: ${g.n}`} aria-label={`${g.nome}: ${g.n}`} aria-pressed={filtro === g.id} onClick={() => setFiltro(filtro === g.id ? "" : g.id)}>
                  <span>{g.n}</span>
                </button>
              ))}
            </div>
            <ul className="dr-legenda" aria-hidden="true">
              {doDia.map((g) => <li key={g.id} data-grupo={g.id}>{g.nome}</li>)}
            </ul>
          </header>
          <ol className="dr-atos">
            {lista.map((a) => (
              <li key={a.id} data-grupo={a.grupo}>
                <div className="dr-ato-cabeca">
                  <a href={a.url} rel="noopener" className="dr-ato-nome">{a.tipo}{a.numero ? ` n.º ${a.numero}` : ""}</a>
                  {a.emissor && <span className="dr-emissor">{a.emissor}</span>}
                  {a.suplemento && <span className="dr-suplemento">Suplemento</span>}
                </div>
                <p className="dr-sumario">{a.sumario}</p>
              </li>
            ))}
          </ol>
        </section>
        );
      })}
    </div>
  );
}
