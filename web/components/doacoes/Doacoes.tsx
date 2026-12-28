"use client";

/**
 * O património doado: cada ponto é uma doação, arrumada pelo valor numa escala que multiplica por dez de marca em marca (de cêntimos a
 * centenas de milhares de euros). Carregar num ponto conta o que foi, de quem e para quem; a lista filtra-se pelo mesmo tipo de bem.
 */
import { useMemo, useState } from "react";

import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { extenso } from "@/lib/dias";
import { type Doacao, type TipoBem, TIPOS_BEM } from "@/lib/doacoesTipos";
import { useLargura } from "@/lib/useLargura";

import "@/components/graficos/graficos.css";

const eur = (v: number) => (v > 0 && v < 10 ? `${v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 2, maximumFractionDigits: 2 })} €` : `${v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" })} €`);
const quem = (d: Doacao) => (d.pessoa ? "uma pessoa singular" : (d.para ?? "")), semAcentos = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const nomeTipo = (t: TipoBem) => TIPOS_BEM.find((x) => x.id === t)!;
const MARCAS: [number, string][] = [[0.01, "1 cêntimo"], [1, "1 €"], [100, "100 €"], [1000, "1 000 €"], [10000, "10 mil €"], [100000, "100 mil €"], [1000000, "1 milhão €"]];

export function Doacoes({ doacoes, frases }: { doacoes: Doacao[]; frases: React.ReactNode }) {
  const [tipo, setTipo] = useState<TipoBem | "">(""), [ano, setAno] = useState(""), [eleita, setEleita] = useState(() => doacoes.reduce((m, d, i) => (d.valor > doacoes[m].valor ? i : m), 0)), [texto, setTexto] = useState(""), [n, setN] = useState(15);
  const anos = useMemo(() => [...new Set(doacoes.map((d) => d.ano))].sort(), [doacoes]);
  const dentro = (d: Doacao) => (!tipo || d.tipo === tipo) && (!ano || String(d.ano) === ano), vistas = doacoes.map((d, i) => ({ d, i })).filter(({ d }) => dentro(d));
  const total = vistas.reduce((s, x) => s + x.d.valor, 0), somas = TIPOS_BEM.map((t) => { const l = doacoes.filter((d) => d.tipo === t.id && (!ano || String(d.ano) === ano)); return { ...t, n: l.length, v: l.reduce((s, d) => s + d.valor, 0) }; }), maxV = Math.max(1, ...somas.map((s) => s.v));
  const q = semAcentos(texto.trim()), lista = vistas.filter(({ d }) => !q || semAcentos(`${d.de} ${d.para ?? ""} ${d.fim ?? ""}`).includes(q)).sort((a, b) => b.d.valor - a.d.valor), e = doacoes[eleita];
  return (
    <div className="doa">
      <section aria-labelledby="doa-pontos">
        <TituloSeccao id="doa-pontos" ler={<>Cada ponto é uma doação: quanto mais à direita, maior o valor. A escala é logarítmica: um euro, cem, mil, dez mil. A cor indica o tipo de bem. Toque num ponto para ver a doação.</>}>Doações por valor{ano ? ` de ${ano}` : ""}</TituloSeccao>
        <div className="doa-comandos" data-sem-imagem><Seletor legenda="Ano" valor={ano} onMudar={setAno} opcoes={[{ valor: "", rotulo: "Todos" }, ...anos.map((a) => ({ valor: String(a), rotulo: String(a) }))]} /></div>
        <ul className="doa-tipos">
          {somas.map((s) => <li key={s.id}><button type="button" aria-pressed={tipo === s.id} className={tipo && tipo !== s.id ? "fora" : undefined} onClick={() => { setTipo(tipo === s.id ? "" : s.id); setN(15); }}><i style={{ background: s.cor }} /><span>{s.nome}</span><b>{eur(s.v)}</b><small>{s.n} {s.n === 1 ? "doação" : "doações"}</small><em><i style={{ width: `${(s.v / maxV) * 100}%`, background: s.cor }} /></em></button></li>)}
        </ul>
        <Pontos doacoes={doacoes} dentro={dentro} eleita={eleita} aoEleger={setEleita} />
        <article className="doa-ficha" style={{ "--c": nomeTipo(e.tipo).cor } as React.CSSProperties} aria-live="polite">
          <b>{eur(e.valor)}</b>
          <div><h3>{e.de} <span>para {quem(e)}</span></h3><p>{e.fim ? `${e.fim}. ` : ""}<small>{nomeTipo(e.tipo).nome}{e.data ? `, ${extenso(e.data)}` : ""}. Na lista de {e.ano}.</small></p></div>
        </article>
      </section>
      <section aria-labelledby="doa-lista">
        <TituloSeccao id="doa-lista">Lista de doações{tipo ? `: ${nomeTipo(tipo).nome.toLowerCase()}` : " completa"}{ano ? `, ${ano}` : ""}</TituloSeccao>
        <div className="doa-comandos" data-sem-imagem><label className="doa-procura"><span className="sr-only">Procurar</span><input type="search" placeholder="Procurar câmara, associação ou bem" value={texto} onChange={(x) => { setTexto(x.target.value); setN(15); }} /></label><span className="doa-conta">{lista.length} {lista.length === 1 ? "doação" : "doações"}, {eur(q ? lista.reduce((s, x) => s + x.d.valor, 0) : total)}</span></div>
        <ol className="doa-lista">
          {lista.slice(0, n).map(({ d, i }) => <li key={i}><i style={{ background: nomeTipo(d.tipo).cor }} data-dica={nomeTipo(d.tipo).nome} /><div><b>{d.de}</b> para {quem(d)}<p>{d.fim ?? nomeTipo(d.tipo).nome}</p></div><small>{d.ano}</small><strong>{eur(d.valor)}</strong></li>)}
        </ol>
        {lista.length > n && <button type="button" className="doa-mais" onClick={() => setN(n + 30)} data-sem-imagem>Mostrar mais</button>}
      </section>
      {frases}
    </div>
  );
}

function Pontos({ doacoes, dentro, eleita, aoEleger }: { doacoes: Doacao[]; dentro: (d: Doacao) => boolean; eleita: number; aoEleger: (i: number) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1100), estreito = W < 600, r = estreito ? 4 : 6.4, passo = r * 2 + (estreito ? 0.8 : 1.4), M = 16;
  const x = (v: number) => M + ((Math.log10(Math.max(v, 0.01)) + 2) / 8) * (W - 2 * M);
  // Colunas de pontos: cada um cai na coluna do seu valor e assenta em cima dos que já lá estão
  const { pos, alto } = useMemo(() => {
    const col = new Map<number, number>(), p: { i: number; cx: number; n: number }[] = [];
    [...doacoes.keys()].sort((a, b) => doacoes[a].tipo.localeCompare(doacoes[b].tipo)).forEach((i) => { const c = Math.round(x(doacoes[i].valor) / passo), n = col.get(c) ?? 0; col.set(c, n + 1); p.push({ i, cx: c * passo, n }); });
    // As pilhas dos bens sem valor (um cêntimo, um euro) repartem-se por colunas vizinhas, para não esmagar o resto do desenho
    const max = estreito ? 24 : 18, ate1 = Math.round(x(1.5) / passo), larg = new Map([...col].map(([c, n]) => [c, c <= ate1 ? Math.ceil(n / max) : 1]));
    for (const q of p) { const c = Math.round(q.cx / passo), k = larg.get(c)!; if (k > 1) { const fila = Math.floor(q.n / k); q.cx = (c + (q.n % k)) * passo; q.n = fila; } }
    return { pos: p, alto: Math.max(...p.map((q) => q.n)) + 1 };
  }, [doacoes, W]); // eslint-disable-line react-hooks/exhaustive-deps
  const A = alto * passo + 14;
  return (
    <div ref={caixa} className="doa-pontos">
      <svg data-denso width={W} height={A + 30} viewBox={`0 0 ${W} ${A + 30}`} role="group" aria-label="As doações por valor">
        {MARCAS.map(([v, t]) => <g key={v} className="marca"><line x1={x(v)} x2={x(v)} y1={0} y2={A + 6} /><text x={x(v)} y={A + 23} textAnchor={v === 0.01 ? "start" : v === 1000000 ? "end" : "middle"} dx={v === 0.01 ? -M : v === 1000000 ? M : 0}>{estreito ? ({ 0.01: "1 cênt.", 1: "1 €", 1000: "1 000 €", 100000: "100 mil €" } as Record<number, string>)[v] ?? "" : t}</text></g>)}
        <line x1={0} x2={W} y1={A + 0.5} y2={A + 0.5} className="chao" />
        {pos.map(({ i, cx, n }) => { const d = doacoes[i], f = !dentro(d); return <circle key={i} cx={Math.min(Math.max(cx, r), W - r)} cy={A - n * passo - r - 1} r={r} style={{ fill: nomeTipo(d.tipo).cor }} className={`${f ? "fora" : ""}${i === eleita ? " eleita" : ""}`} data-dica={f ? undefined : `${eur(d.valor)}\n${d.de} para ${quem(d)}\n${(d.fim ?? nomeTipo(d.tipo).nome).slice(0, 110)}`} onClick={() => { if (!f) aoEleger(i); }} />; })}
      </svg>
    </div>
  );
}
