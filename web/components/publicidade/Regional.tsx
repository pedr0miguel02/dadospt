"use client";

/** A parte dos órgãos regionais e locais: um jornal por campanha, arrumado pela percentagem que lhes coube, abaixo ou acima dos 25 % que a lei fixa. */
import { useMemo, useState } from "react";

import { Rolo } from "@/components/Rolo";
import { extenso, num, pct } from "@/lib/publicidade";

export type PontoRegional = [parte: number, valor: number, nome: string, entidade: string, ano: number];

/** 24,95 % já se escreve 25,0 %. */
const MINIMO = 24.95;
const FAIXAS: { nome: string; de: number; sim: boolean }[] = [{ nome: "0\u00a0%", de: -1, sim: false }, { nome: "Até 25\u00a0%", de: 0.05, sim: false }, { nome: "25 a 50\u00a0%", de: MINIMO, sim: true }, { nome: "50 a 75\u00a0%", de: 50, sim: true }, { nome: "75 a 100\u00a0%", de: 75, sim: true }];
const faixa = (p: number) => FAIXAS.reduce((r, f, k) => (p >= f.de ? k : r), 0);

export function Regional({ l, anos }: { l: PontoRegional[]; anos: number[] }) {
  const [ano, setAno] = useState<number | null>(null), [sel, setSel] = useState<number | null>(null);
  const ordem = useMemo(() => l.map((d, i) => ({ d, i, f: faixa(d[0]) })).sort((a, b) => b.d[1] - a.d[1]), [l]), dentro = (d: PontoRegional) => ano === null || d[4] === ano;
  const opcoes = [null, ...anos].map((a) => { const v = l.filter((d) => a === null || d[4] === a), s = v.filter((d) => d[0] >= MINIMO).length; return { a, n: v.length, s, p: (s / v.length) * 100 }; }), atual = opcoes.find((o) => o.a === ano)!, e = sel === null ? null : l[sel];
  const escolher = (x: React.MouseEvent) => { const i = (x.target as HTMLElement).closest<HTMLElement>("[data-i]")?.dataset.i; if (i !== undefined) setSel(sel === Number(i) ? null : Number(i)); };
  // A campanha escolhida abre por baixo da faixa em que está, junto ao dedo
  const ficha = (c: PontoRegional) => (
    <div className="pub-escolhida" aria-live="polite" data-sem-imagem="">
      <p><b>{c[2]}</b><span>{c[3]}, {c[4]}</span></p>
      <div aria-hidden="true"><u style={{ width: `${Math.min(100, c[0])}%` }} /><s /></div>
      <p>{c[0] < 0.05 ? "Nenhum valor" : <><b>{pct(c[0], 1)}</b> do valor</>} para órgãos regionais e locais, num total de <b>{extenso(c[1])}</b>.</p>
    </div>
  );
  const bloco = (sim: boolean) => (
    <section className="pub-lado" data-sim={sim || undefined}>
      <h3><strong><Rolo texto={num(sim ? atual.s : atual.n - atual.s)} /></strong><span>{sim ? <>{atual.s === 1 ? "campanha entregou" : "campanhas entregaram"} <b>25&nbsp;% ou mais</b> do valor a órgãos regionais e locais</> : <>{atual.n - atual.s === 1 ? "campanha entregou" : "campanhas entregaram"} <b>menos de 25&nbsp;%</b></>}</span></h3>
      {FAIXAS.map((f, k) => { if (f.sim !== sim) return null; const v = ordem.filter((x) => x.f === k), n = v.filter((x) => dentro(x.d)).length; return (
        <div key={f.nome} className="pub-faixa"><p>{f.nome}<b>{num(n)}</b></p><div role="img" aria-label={`${f.nome}: ${n} campanhas`} onClick={escolher}>{v.map((x) => <i key={x.i} data-i={x.i} data-fora={dentro(x.d) ? undefined : ""} data-sel={sel === x.i ? "" : undefined} />)}</div>{e && faixa(e[0]) === k && ficha(e)}</div>); })}
    </section>
  );
  return (
    <div className="pub-regional" data-sem-movimento="">
      <p className="pub-regra">A lei manda entregar a jornais e rádios regionais e locais, pelo menos, <b>25&nbsp;% do valor</b> de cada campanha de 5 000 euros ou mais. Cada folha é uma campanha<span data-sem-imagem="">: toque numa para a ver</span>.</p>
      <div className="pub-lei-anos" role="group" aria-label="Ano">{opcoes.map((o) => <button key={o.a ?? "todos"} type="button" aria-pressed={ano === o.a} aria-label={`${o.a ?? "Todos os anos"}: ${o.s} de ${o.n} campanhas com 25 % ou mais`} onClick={() => { setAno(o.a); setSel(null); }}><b>{pct(o.p)}</b><i aria-hidden="true"><u style={{ height: `${o.p}%` }} /></i><span>{o.a ?? "Todos"}</span></button>)}</div>
      <p className="pub-nota">Percentagem das campanhas de cada ano que chegaram aos 25&nbsp;%.</p>
      <div className="pub-lados">{bloco(false)}{bloco(true)}</div>
    </div>
  );
}
