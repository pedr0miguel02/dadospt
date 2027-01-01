"use client";

/** Um concurso aberto: o prazo, o que se compra, quem compra e o preço base. Abre para mostrar as especificações e os lotes. */
import { useState } from "react";

import { diasAte, faltam, tipoDe, type Concurso, type Lote } from "@/lib/concursosTipos";
import { euros } from "@/lib/euros";

const MES = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", month: "short" });
const LONGO = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" });
const data = (d: string) => new Date(`${d}T12:00:00Z`);
export const preco = (v: number) => (v < 1_000_000 ? `${v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: v % 1 ? 2 : 0 })} €` : euros(v));
const inteiro = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 })} €`;
let lotes: Promise<Record<string, Lote[]>> | null = null;
const lerLotes = () => (lotes ??= fetch("/dados/contratos/concursos-lotes.json").then((r) => (r.ok ? r.json() : Promise.reject())).catch(() => { lotes = null; return {}; }));
const CORES_FATOR = [1, 2, 5, 6, 0];

export function Linha({ c, hoje, esconder }: { c: Concurso; hoje: string; esconder?: boolean }) {
  const [ls, setLs] = useState<Lote[] | null>(null);
  const [todos, setTodos] = useState(false);
  const falta = diasAte(hoje, c.l);
  const t = tipoDe(c.t);
  const pesos = c.k.length > 1 && c.k.every((k) => k[1] !== null);
  return (
    <li data-sem-imagem={esconder ? "" : undefined}>
      <details className="co" onToggle={(e) => { if (e.currentTarget.open && c.nl && !ls) lerLotes().then((x) => setLs(x[c.n] ?? [])); }}>
        <summary>
          <span className={`co-prazo${falta <= 3 ? " perto" : ""}`}><b>{Number(c.l.slice(8))}</b><span>{MES.format(data(c.l)).replace(".", "")}{c.l.slice(0, 4) !== hoje.slice(0, 4) && ` ${c.l.slice(0, 4)}`}</span></span>
          <span className="co-texto">
            <b>{c.o || c.c[0]?.[1] || "Sem descrição"}</b>
            <span className="co-quem">{c.e[1]}</span>
            <span className="co-notas">
              <span><i className={`gc-ponto gc-${t.cor}`} />{t.nome}</span>
              <span className={falta <= 3 ? "co-perto" : undefined}>{faltam(falta)}</span>
              {c.r && <span>{c.r}</span>}
              {c.u && <span className="co-marca">Urgente</span>}
              {c.a && <span className="co-marca">Alterado</span>}
            </span>
          </span>
          <span className="co-valor">{c.v === null ? <small>sem preço base</small> : preco(c.v)}</span>
          <svg className="co-seta" viewBox="0 0 12 8" width="13" height="9" aria-hidden="true"><path d="m1.5 1.5 4.5 5 4.5-5" /></svg>
        </summary>
        <div className="co-ficha">
          <dl>
            <div><dt>Propostas até</dt><dd>{LONGO.format(data(c.l))}</dd></div>
            <div><dt>Anunciado a</dt><dd>{LONGO.format(data(c.p)).replace(/^[^,]+, /, "")}, com {diasAte(c.p, c.l).toLocaleString("pt-PT", { useGrouping: "always" })} dias para responder</dd></div>
            <div><dt>Preço base</dt><dd>{c.v === null ? "O anúncio não o indica" : `${inteiro(c.v)}, sem IVA`}</dd></div>
            <div><dt>Procedimento</dt><dd>{c.m}{c.u ? " urgente" : ""}{c.q ? ", para um acordo-quadro" : ""}</dd></div>
            {c.c.length > 0 && <div><dt>Objeto (CPV)</dt><dd>{c.c.map(([k, d]) => <span key={k} className="co-cpv">{d} <small>{k}</small></span>)}</dd></div>}
            {c.a && <div><dt>Alteração</dt><dd>Este anúncio altera o {c.a[0]}{c.a[1] && <>, de {LONGO.format(data(c.a[1])).replace(/^[^,]+, /, "")}</>}</dd></div>}
            <div><dt>Anúncio</dt><dd>{c.n}</dd></div>
          </dl>
          {c.k.length > 0 && (
            <div className="co-criterio">
              <p>{c.k.length === 1 ? (c.k[0][0] === "Preço" ? "É escolhida a proposta com o preço mais baixo, que é o único critério." : `Critério para escolher a proposta: ${c.k[0][0].toLowerCase()}.`) : pesos ? "Peso de cada critério na escolha da proposta" : `Critérios para escolher a proposta: ${c.k.map((k) => k[0].toLowerCase()).join(", ").replace(/, ([^,]*)$/, " e $1")}. O peso muda de lote para lote.`}</p>
              {pesos && <div className="co-pesos">{c.k.map(([f, p], i) => <span key={f} className={`gc-${CORES_FATOR[i] ?? 0}`} style={{ flexGrow: p! }}><i /><b>{p!.toLocaleString("pt-PT", { useGrouping: "always" })} %</b><small>{f}</small></span>)}</div>}
            </div>
          )}
          {c.nl > 0 && (
            <div className="co-lotes">
              <p><b>{c.nl.toLocaleString("pt-PT", { useGrouping: "always" })} {c.nl === 1 ? "lote" : "lotes"}</b></p>
              {ls && ls.length > 0 && (
                <ol>{ls.slice(0, todos ? undefined : 8).map(([num, nome, v]) => <li key={num}><span>{num}</span><span>{nome || `Lote ${num}`}</span><b>{v === null ? "" : inteiro(v)}</b></li>)}</ol>
              )}
              {ls && ls.length > 8 && !todos && <button type="button" className="co-mais-lotes" onClick={() => setTodos(true)}>Ver os {ls.length.toLocaleString("pt-PT", { useGrouping: "always" })} lotes</button>}
            </div>
          )}
          {c.b && <p className="co-aviso">Anúncio lido no Portal BASE, que não indica os critérios de escolha nem os lotes. Estão no anúncio do Diário da República.</p>}
          <p className="co-ligacoes">
            {c.d && <a href={c.d} rel="noopener">Anúncio no Diário da República</a>}
            {c.s && <a href={c.s} rel="noopener nofollow">Peças do procedimento</a>}
            {c.h ? <a href={c.h}>Contratos desta câmara</a> : c.e[2] === 1 && <a href={`/contratos/entidades?nif=${c.e[0]}`}>Contratos desta entidade</a>}
          </p>
        </div>
      </details>
    </li>
  );
}
