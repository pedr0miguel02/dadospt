"use client";

/**
 * Os atos da 1.ª série do Diário da República, por dia, com filtros pelo tipo de ato e uma caixa
 * para procurar no sumário.
 */
import { useMemo } from "react";

import type { AtoDR } from "@/lib/diarioRepublica";
import { CampoEscolha, CampoProcura, PainelFiltros, type Escolhido } from "@/components/filtros/Filtros";
import { limparTexto, procurador, useFiltros } from "@/components/filtros/useFiltros";
import { TituloSeccao } from "@/components/TituloSeccao";

const INICIO = { q: "", ato: "", emissor: "", dia: "" };

const DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
function dia(iso: string) {
  const [a, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  const t = `${DIAS[dt.getUTCDay()]}, ${d} de ${MESES[m - 1]}`;
  return t[0].toUpperCase() + t.slice(1);
}

export function DiarioRepublica({ atos, grupos }: { atos: (AtoDR & { grupo: string })[]; grupos: { id: string; nome: string; n: number }[] }) {
  const { f, mudar, limpar, ativos } = useFiltros(INICIO);
  const filtro = f.ato;
  const setFiltro = (ato: string) => mudar({ ato });
  const visiveis = useMemo(() => {
    const acha = procurador(f.q);
    return atos.filter((a) => (!f.ato || a.grupo === f.ato) && (!f.emissor || a.emissor === f.emissor) && (!f.dia || a.data === f.dia) && (!f.q || acha(limparTexto(`${a.tipo} ${a.numero} ${a.emissor} ${a.sumario}`))));
  }, [atos, f]);
  const emissores = useMemo(() => { const m = new Map<string, number>(); for (const a of atos) if (a.emissor) m.set(a.emissor, (m.get(a.emissor) ?? 0) + 1); return [...m].sort((a, b) => a[0].localeCompare(b[0], "pt")); }, [atos]);
  const datas = useMemo(() => [...new Set(atos.map((a) => a.data))].sort().reverse(), [atos]);
  const nomes: Partial<Record<keyof typeof INICIO, string>> = { q: `«${f.q}»`, ato: grupos.find((g) => g.id === f.ato)?.nome, emissor: f.emissor, dia: f.dia && dia(f.dia) };
  const escolhidos: Escolhido[] = ativos.filter((k) => nomes[k]).map((k) => ({ chave: k, texto: nomes[k]!, tirar: () => mudar({ [k]: "" }) }));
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
          <figcaption>Diplomas publicados em cada dia</figcaption>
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
      <div className="dr-painel">
        <PainelFiltros
          rotulo="Filtrar os atos" escolhidos={escolhidos} aoLimpar={limpar}
          procura={<CampoProcura rotulo="Procurar no sumário" valor={f.q} exemplo="IRS, rendas, escolas…" aoMudar={(q) => mudar({ q })} />}
          conta={<b>{visiveis.length.toLocaleString("pt-PT", { useGrouping: "always" })} {visiveis.length === 1 ? "ato" : "atos"}</b>}
        >
          <CampoEscolha rotulo="Tipo de ato" valor={f.ato} opcoes={[{ valor: "", rotulo: "Todos" }, ...grupos.filter((g) => g.n > 0).map((g) => ({ valor: g.id, rotulo: g.nome, quantos: g.n }))]} aoMudar={setFiltro} />
          <CampoEscolha rotulo="Entidade" valor={f.emissor} opcoes={[{ valor: "", rotulo: "Todos" }, ...emissores.map(([e, n]) => ({ valor: e, rotulo: e, quantos: n }))]} aoMudar={(emissor) => mudar({ emissor })} />
          <CampoEscolha rotulo="Dia" valor={f.dia} opcoes={[{ valor: "", rotulo: "Todos" }, ...datas.map((d) => ({ valor: d, rotulo: dia(d) }))]} aoMudar={(d) => mudar({ dia: d })} />
        </PainelFiltros>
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
                  <a href={a.url} rel="noopener" className="dr-ato-nome">{a.tipo}{a.numero ? <> <span className="dr-num">n.º{"\u00a0"}{a.numero}</span></> : ""}</a>
                  {a.emissor && <span className="dr-emissor">{a.emissor}</span>}
                  {a.suplemento && <span className="dr-suplemento">Suplemento</span>}
                </div>
                <p className="dr-sumario">{a.sumario.replace(/(n\.(?:º|os)|artigos?) (?=\d)/g, "$1\u00a0")}</p>
              </li>
            ))}
          </ol>
        </section>
        );
      })}
    </div>
  );
}
