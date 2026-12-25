"use client";

/**
 * As votações finais, uma a uma: escolhe-se um texto e a sala inteira vota, com os portugueses em destaque. Os textos mais recentes
 * vêm com a página; a lista completa (/dados/parlamento/europeu-textos.json) só se pede quando o leitor procura ou filtra.
 */
import { useEffect, useMemo, useRef, useState } from "react";

import { Info } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosEuropeu, type Eurodeputado, maioria, NOME_GRUPO, NOME_TIPO, num, ORDEM_GRUPOS, PARTIDOS_PE, SENTIDO, type TextoVotado, urlAta, urlDoc } from "@/lib/europeu";
import { dataLonga } from "@/lib/periodos";
import { salaDaVotacao } from "@/lib/salaEuropeia";

import { Simbolo } from "./pecas";

const chave = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const VOTOS = ["F", "A", "C"] as const, PAGINA = 8;
type Filtro = "todos" | "lei" | "divididos" | "renhidas" | "censura";
const dividiu = (t: TextoVotado, meps: Eurodeputado[]) => new Set(PARTIDOS_PE.map((p) => maioria(meps.flatMap((m, i) => (m.partido === p.sigla ? [t[8][i]] : [])))).filter(Boolean)).size > 1;

export function Textos({ iniciais, total, meps, grupos }: { iniciais: TextoVotado[]; total: number; meps: Eurodeputado[]; grupos: DadosEuropeu["grupos"] }) {
  const [todos, setTodos] = useState<TextoVotado[] | null>(null), [sel, setSel] = useState<TextoVotado>(iniciais[0]), [q, setQ] = useState(""), [filtro, setFiltro] = useState<Filtro>("todos"), [mostrar, setMostrar] = useState(PAGINA), [falhou, setFalhou] = useState(false), pedido = useRef(false), topo = useRef<HTMLDivElement>(null);
  const pedir = () => { if (pedido.current) return; pedido.current = true; setFalhou(false); void fetch(`/dados/parlamento/europeu-textos.json?v=${process.env.NEXT_PUBLIC_DIA ?? ""}`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setTodos).catch(() => { pedido.current = false; setFalhou(true); }); };
  useEffect(() => { const t = setTimeout(pedir, 2500); return () => clearTimeout(t); }, []);
  const lista = useMemo(() => { const ps = chave(q).split(/\s+/).filter(Boolean); return (todos ?? iniciais).filter((t) => (filtro === "todos" || (filtro === "lei" ? t[3] === "lei" : filtro === "censura" ? t[3] === "censura" : filtro === "renhidas" ? Math.abs(t[4] - t[5]) <= 40 : dividiu(t, meps))) && ps.every((p) => chave(t[1]).includes(p))); }, [todos, iniciais, q, filtro, meps]);
  const sala = useMemo(() => salaDaVotacao(grupos, sel[9], sel[8], meps), [grupos, sel, meps]), tot = { F: sel[4], C: sel[5], A: sel[6] }, soma = tot.F + tot.C + tot.A;
  const deles = (v: "F" | "A" | "C") => PARTIDOS_PE.map((p) => ({ p, n: meps.filter((m, i) => m.partido === p.sigla && sel[8][i] === v).length })).filter((x) => x.n), faltaram = [...sel[8]].filter((x, i) => x === "-" && !meps[i].ate).length;
  const escolher = (t: TextoVotado) => { setSel(t); const r = topo.current?.getBoundingClientRect(); if (r && r.top < 0) topo.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }, doc = sel[2] ? urlDoc(sel[2]) : null;
  return (
    <section className="eur-textos" aria-labelledby="eur-votos">
      <TituloSeccao id="eur-votos" fonte="Parlamento Europeu (dados abertos)">Como votaram os portugueses<Info sobre="estas votações">Estão aqui as {num(total)} votações nominais de um texto inteiro (uma resolução, uma lei, um acordo) desde julho de 2024. As de alterações e pontos soltos, que são muitas mais, entram nas outras contas da página. Cada ponto é um eurodeputado que votou. Uma lei europeia precisa também do acordo do Conselho, onde estão os governos; uma resolução é uma posição política, sem força de lei.</Info></TituloSeccao>
      <div className="eur-voto" ref={topo}>
        <div className="eur-voto-sala">
          <svg viewBox="0 0 1000 510" role="img" aria-label={`${sel[4]} votos a favor, ${sel[5]} contra e ${sel[6]} abstenções`}>
            {sala.map((s, i) => <circle key={i} data-v={s.v} data-pt={s.m !== undefined || undefined} cx={s.x.toFixed(1)} cy={s.y.toFixed(1)} r={(s.r * (s.m === undefined ? 0.84 : 1.3)).toFixed(1)} style={{ "--i": Math.round(s.x / 12) } as React.CSSProperties} data-dica={s.m === undefined ? NOME_GRUPO[s.g].nome : `${meps[s.m].nome}, ${meps[s.m].partido}\n${SENTIDO[s.v!].nome}`} />)}
          </svg>
          <p className="eur-conta" data-ok={sel[7] || undefined}><b>{sel[4]}</b><span>–</span><b>{sel[5]}</b><small>{sel[7] ? "Aprovado" : "Rejeitado"}{sel[6] ? `, com ${sel[6]} ${sel[6] === 1 ? "abstenção" : "abstenções"}` : ""}</small></p>
        </div>
        <div className="eur-voto-texto" aria-live="polite">
          <p className="eur-voto-data">{NOME_TIPO[sel[3]]}, {dataLonga(sel[0])}</p>
          <h3>{sel[1]}</h3>
          <ul>{VOTOS.map((v) => { const d = deles(v); return d.length ? <li key={v} data-v={v}><span>{SENTIDO[v].nome}</span><div>{d.map((x) => <span key={x.p.sigla} className="eur-votou" data-dica={`${x.p.nome}: ${meps.filter((m, i) => m.partido === x.p.sigla && sel[8][i] === v).map((m) => m.nome).join(", ")}`}><Simbolo partido={x.p.sigla} altura={20} />{x.n > 1 && <b>{x.n}</b>}</span>)}</div></li> : null; })}</ul>
          <p className="eur-voto-notas">{faltaram ? `${faltaram === 1 ? "Um português não votou" : `${faltaram} portugueses não votaram`}. ` : ""}<span data-sem-imagem=""><a href={urlAta(sel[0])}>Ata das votações do dia (PDF)</a>{doc && <>, <a href={doc}>texto votado</a></>}</span></p>
          <div className="eur-grupos" role="img" aria-label="Como votou cada grupo">{ORDEM_GRUPOS.map((g) => { const c = sel[9][grupos.indexOf(g)], n = c[0] + c[1] + c[2]; return n ? <div key={g} data-dica={`${NOME_GRUPO[g].nome}\n${c[0]} a favor, ${c[1]} contra, ${c[2]} ${c[2] === 1 ? "abstenção" : "abstenções"}`}><span>{NOME_GRUPO[g].curto}</span><i>{(["F", "A", "C"] as const).map((v) => { const x = c["FCA".indexOf(v)]; return x ? <u key={v} data-v={v} style={{ width: `${(100 * x) / n}%` }} /> : null; })}</i></div> : null; })}</div>
        </div>
      </div>
      <div className="eur-procura" data-sem-imagem="">
        <input type="search" value={q} onFocus={pedir} onChange={(e) => { setQ(e.target.value.slice(0, 60)); setMostrar(PAGINA); pedir(); }} placeholder="Procurar: Ucrânia, pescas, Mercosul…" aria-label="Procurar uma votação" />
        <Seletor legenda="Mostrar" valor={filtro} onMudar={(v) => { setFiltro(v as Filtro); setMostrar(PAGINA); pedir(); }} opcoes={[{ valor: "todos", rotulo: "Todas" }, { valor: "lei", rotulo: "Leis" }, { valor: "divididos", rotulo: "Partidos divididos" }, { valor: "renhidas", rotulo: "Renhidas" }, { valor: "censura", rotulo: "Censura à Comissão" }]} />
      </div>
      <ol className="eur-lista" data-sem-imagem="">
        {lista.slice(0, mostrar).map((t) => <li key={`${t[0]}${t[1]}${t[4]}`}><button type="button" aria-pressed={t === sel || (t[0] === sel[0] && t[1] === sel[1] && t[4] === sel[4])} onClick={() => escolher(t)}>
          <time dateTime={t[0]}>{dataLonga(t[0])}</time><strong>{t[1]}</strong>
          <span className="eur-mini" aria-label={`${t[4]} a favor, ${t[5]} contra, ${t[6]} abstenções`}><b data-ok={t[7] || undefined}>{t[4]}–{t[5]}</b><i>{VOTOS.map((v) => { const x = t[v === "F" ? 4 : v === "C" ? 5 : 6]; return x ? <u key={v} data-v={v} style={{ width: `${(100 * x) / (t[4] + t[5] + t[6])}%` }} /> : null; })}</i></span>
        </button></li>)}
      </ol>
      {falhou && !todos && <p className="eur-aviso" data-sem-imagem="">Não foi possível carregar a lista completa. <button type="button" onClick={pedir}>Tentar de novo</button></p>}
      {!lista.length && <p className="eur-aviso" data-sem-imagem="">{todos ? "Nenhuma votação com estas escolhas." : "A procurar…"}</p>}
      {(lista.length > mostrar || !todos) && lista.length > 0 && <button type="button" className="botao-secundario eur-mais" data-sem-imagem="" onClick={() => { pedir(); setMostrar((m) => m + 16); }}>Mostrar mais</button>}
      <p className="sr-only">Votaram {soma} eurodeputados.</p>
    </section>
  );
}
