"use client";

/**
 * As centrais elétricas licenciadas: o mapa que se enche com os anos, os rotores à escala uns dos outros, a rodar, e as centrais de cada
 * concelho.
 */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosCentrais, type TipoCentral, TIPOS_CENTRAL } from "@/lib/geologiaTipos";
import { emLugar } from "@/lib/lugares";
import { useLargura } from "@/lib/useLargura";

import { PontosMapa } from "./PontosMapa";

import "@/components/graficos/graficos.css";
import { ListaEscolha } from "@/components/ListaEscolha";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" });
const TIPOS = Object.keys(TIPOS_CENTRAL) as TipoCentral[];
const mw = (v: number) => (v >= 1 ? `${v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })} MVA` : `${n0(v * 1000)} kVA`);

export function Centrais({ d, concelhos, frases }: { d: DadosCentrais; concelhos: { nome: string; ix: number[] }[]; frases: React.ReactNode }) {
  return <div className="cee"><Mapa d={d} /><Rotores d={d} /><PorConcelho d={d} concelhos={concelhos} />{frases}</div>;
}

function Mapa({ d }: { d: DadosCentrais }) {
  const anos = useMemo(() => { const m = Math.max(...d.pontos.map((p) => p[3] ?? 0)); return Array.from({ length: m - 1991 + 1 }, (_, i) => 1991 + i); }, [d]), u = anos.length - 1, [k, setK] = useState(u), [fora, setFora] = useState<TipoCentral[]>([]), ano = anos[k];
  const pontos = useMemo(() => d.pontos.map((p) => [p[0], p[1]] as [number, number]), [d]), tipo = (i: number) => d.centrais[d.pontos[i][2]].t;
  // As que não têm data de licença só entram no último ano
  const dentro = (i: number) => (d.pontos[i][3] ?? anos[u]) <= ano;
  const camadas = useMemo(() => TIPOS.filter((t) => !fora.includes(t)).flatMap((t) => { const l = d.pontos.flatMap((_, i) => (tipo(i) === t && dentro(i) ? [i] : [])), r = t === "eolica" ? 3.1 : t === "solar" ? 6 : 6.5; if (t !== "solar") return [{ id: t, cor: TIPOS_CENTRAL[t].cor, r, ix: l }]; const f = (i: number) => d.centrais[d.pontos[i][2]].funciona; return [{ id: "solar-lic", cor: "var(--geo-sol-claro)", r, ix: l.filter((i) => !f(i)) }, { id: "solar", cor: TIPOS_CENTRAL.solar.cor, r, ix: l.filter(f) }]; }), [d, ano, fora]); // eslint-disable-line react-hooks/exhaustive-deps
  const conta = (a: number) => Object.fromEntries(TIPOS.map((t) => { const s = new Set<number>(); d.pontos.forEach((p, i) => { if (tipo(i) === t && (p[3] ?? anos[u]) <= a) s.add(t === "eolica" ? i : p[2]); }); return [t, s.size]; })) as Record<TipoCentral, number>;
  const c = useMemo(() => conta(ano), [ano, d]); // eslint-disable-line react-hooks/exhaustive-deps
  const porAno = useMemo(() => anos.map((a) => TIPOS.map((t) => { const s = new Set<number>(); d.pontos.forEach((p, i) => { if (p[3] === a && tipo(i) === t) s.add(t === "eolica" ? i : p[2]); }); return s.size; })), [d, anos]); // eslint-disable-line react-hooks/exhaustive-deps
  const [caixa, W] = useLargura<HTMLDivElement>(560), A = 150, w = W / anos.length, mv = Math.max(...porAno.map((x) => x[0])), ms = Math.max(...porAno.map((x) => x[1]));
  return (
    <section aria-labelledby="cee-mapa">
      <TituloSeccao id="cee-mapa">{`Centrais licenciadas até ${ano}`}<Info sobre="este mapa"><Ler>Cada ponto é uma central ou, nos parques eólicos, um aerogerador. A cor indica a fonte de energia. Mova a barra para mudar o ano. As colunas são o número de licenças em cada ano.</Ler>Cada ponto pequeno é um aerogerador; os outros são centrais, ou blocos de painéis das centrais grandes. O ano é o da licença de exploração ou, se não estiver registada, o da licença de produção; as centrais sem nenhuma das datas só entram no último ano. O cadastro não inclui as centrais a gás natural nem os painéis em telhados, e pode conter aerogeradores antigos que já foram substituídos. Os dados são apenas do continente.</Info></TituloSeccao>
      <div className="cee-duas">
        <PontosMapa pontos={pontos} camadas={camadas} rotulo={`Centrais elétricas licenciadas até ${ano}`} dica={(i) => { const p = d.pontos[i], x = d.centrais[p[2]]; return `${x.n}\n${TIPOS_CENTRAL[x.t].um}${x.l ? `, ${x.l}` : ""}${x.mw ? `\n${mw(x.mw)} instalados` : ""}${p[3] ? `\nLicença de ${p[3]}` : ""}${!x.funciona && x.t === "solar" ? "\nSem licença de exploração registada" : ""}`; }} />
        <div>
          <ul className="cee-contas" aria-live="polite">{TIPOS.map((t) => <li key={t}><button type="button" aria-pressed={!fora.includes(t)} onClick={() => setFora(fora.includes(t) ? fora.filter((x) => x !== t) : [...fora, t])}><i style={{ background: TIPOS_CENTRAL[t].cor }} /><b><Rolo texto={n0(c[t])} sempre /></b><span>{TIPOS_CENTRAL[t].nome}</span></button></li>)}</ul>
          <Correr anos={anos} k={k} setK={setK} ms={420} />
          <div ref={caixa} className="cee-anos">
            {([[0, "Aerogeradores licenciados em cada ano", mv], [1, "Centrais solares licenciadas em cada ano", ms]] as const).map(([j, t, m]) => <figure key={j}><figcaption>{t}</figcaption><svg data-denso width={W} height={A + 4} viewBox={`0 0 ${W} ${A + 4}`} role="group" aria-label={t}>{anos.map((a, i) => { const v = porAno[i][j], h = (v / m) * (A - 26); return <g key={a} data-dica={`${a}\n${n0(v)} ${j ? "centrais solares" : "aerogeradores"}`} onClick={() => setK(i)} className={a > ano ? "depois" : undefined}><rect className="alvo" x={i * w} y={0} width={w} height={A} /><rect x={i * w + 1} y={A - 18 - h} width={Math.max(1, w - 2)} height={h} rx={2} style={{ fill: TIPOS_CENTRAL[TIPOS[j]].cor }} />{(i === 0 || i === u || (a % 10 === 0 && i < u - 3)) && <text x={i === 0 ? 0 : i === u ? W : i * w + w / 2} y={A} textAnchor={i === 0 ? "start" : i === u ? "end" : "middle"}>{a}</text>}</g>; })}</svg></figure>)}
          </div>
          <p className="cee-nota"><i style={{ background: "var(--geo-sol-claro)" }} />Centrais solares com licença de produção, mas sem licença de exploração registada.</p>
        </div>
      </div>
    </section>
  );
}

function Rotores({ d }: { d: DadosCentrais }) {
  // Por períodos com aerogeradores que cheguem, o rotor do meio (metade é maior, metade é mais pequena)
  const l = useMemo(() => {
    const v = d.pontos.filter((p) => p[4] && p[3]).map((p) => ({ a: p[3]!, r: p[4]!, n: d.centrais[p[2]].n }));
    return ([[1991, 1995], [1996, 2000], [2001, 2003], [2004, 2006], [2007, 2009], [2010, 2012], [2013, 2016], [2017, 2020], [2021, 2023], [2024, 2030]] as const).flatMap(([a, b]) => { const x = v.filter((q) => q.a >= a && q.a <= b).sort((p, q) => p.r - q.r); if (!x.length) return []; const ate = Math.min(b, Math.max(...x.map((q) => q.a))), de = Math.max(a, Math.min(...x.map((q) => q.a))); return [{ nome: de === ate ? String(de) : `${de} a ${ate}`, r: x[Math.floor(x.length / 2)].r, max: x[x.length - 1], n: x.length }]; });
  }, [d]);
  // Cada rotor ocupa pelo menos o espaço do seu nome; a escala é a maior em que cabem todos
  const [caixa, W] = useLargura<HTMLDivElement>(1180), linhas = W < 480 ? 3 : W < 1100 ? 2 : 1, por = Math.ceil(l.length / linhas), vao = 12, nome = W < 480 ? 82 : 94, grupos = Array.from({ length: linhas }, (_, i) => l.slice(i * por, (i + 1) * por)), ocupa = (g: typeof l, e: number) => g.reduce((s, x) => s + Math.max(x.r * 2 * e + vao, nome), 0);
  const esc = useMemo(() => { let a = 0.05, b = 6; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (grupos.every((g) => ocupa(g, m) <= W)) a = m; else b = m; } return a; }, [W, l]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section aria-labelledby="cee-rotores">
      <TituloSeccao id="cee-rotores">Dimensão dos aerogeradores<Info sobre="os rotores"><Ler>Os rotores estão representados à mesma escala. Cada um corresponde à mediana dos licenciados nesses anos: metade tem pás maiores e metade tem pás mais pequenas. O diâmetro é o dobro do raio das pás que está no cadastro.</Ler></Info></TituloSeccao>
      <div ref={caixa} className="cee-rotores">
        {grupos.map((g, gi) => { let x = (W - ocupa(g, esc)) / 2; const rmax = Math.max(...g.map((q) => q.r)) * esc, H = rmax * 2 + 58; return (
          <svg key={gi} data-denso width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Diâmetro dos rotores em cada período">
            {g.map((q) => { const R = q.r * esc, larg = Math.max(R * 2 + vao, nome), cx = x + larg / 2, cy = 8 + rmax * 2 - R; x += larg; const pa = `M0 ${(-R).toFixed(1)}C${(R * 0.05).toFixed(1)} ${(-R * 0.6).toFixed(1)} ${(R * 0.1).toFixed(1)} ${(-R * 0.25).toFixed(1)} ${(R * 0.045).toFixed(1)} 0L${(-R * 0.045).toFixed(1)} 0C${(-R * 0.02).toFixed(1)} ${(-R * 0.35).toFixed(1)} ${(-R * 0.01).toFixed(1)} ${(-R * 0.7).toFixed(1)} 0 ${(-R).toFixed(1)}Z`; return (
              <g key={q.nome} data-dica={`${q.nome}\n${n0(q.r * 2)} metros de diâmetro\n${n0(q.n)} aerogeradores\nO maior tem ${n0(q.max.r * 2)} metros: ${q.max.n}`}>
                <circle className="disco" cx={cx} cy={cy} r={R} /><g transform={`translate(${cx} ${cy})`}><g className="pas" style={{ animationDuration: `${(2.2 + R / 14).toFixed(1)}s` }}>{[0, 120, 240].map((a) => <path key={a} d={pa} transform={`rotate(${a})`} />)}</g><circle className="cubo" r={Math.max(2.4, R * 0.065)} /></g>
                <text className="m" x={cx} y={H - 26} textAnchor="middle">{n0(q.r * 2)} m</text><text x={cx} y={H - 8} textAnchor="middle">{q.nome}</text>
              </g>); })}
          </svg>); })}
      </div>
    </section>
  );
}

function PorConcelho({ d, concelhos }: { d: DadosCentrais; concelhos: { nome: string; ix: number[] }[] }) {
  const [con, setCon] = useState(concelhos[0].nome), porNome = useMemo(() => [...concelhos].sort((a, b) => a.nome.localeCompare(b.nome, "pt")), [concelhos]), aero = useMemo(() => { const m = new Map<number, number>(); for (const p of d.pontos) if (d.centrais[p[2]].t === "eolica") m.set(p[2], (m.get(p[2]) ?? 0) + 1); return m; }, [d]);
  const topo = useMemo(() => concelhos.map((c) => ({ nome: c.nome, v: c.ix.reduce((s, i) => s + (aero.get(i) ?? 0), 0) })).sort((a, b) => b.v - a.v).slice(0, 10), [concelhos, aero]), sol = useMemo(() => concelhos.map((c) => ({ nome: c.nome, v: c.ix.reduce((s, i) => s + (d.centrais[i].t === "solar" ? (d.centrais[i].ha ?? 0) : 0), 0) })).sort((a, b) => b.v - a.v).slice(0, 10), [concelhos, d]);
  const x = concelhos.find((c) => c.nome === con)!, l = x.ix.map((i) => ({ i, c: d.centrais[i] })).sort((a, b) => (b.c.mw ?? 0) - (a.c.mw ?? 0));
  const barras = (t: string, g: { nome: string; v: number }[], f: (v: number) => string, cor: string) => <figure><figcaption>{t}</figcaption><ol>{g.map((q) => <li key={q.nome}><button type="button" aria-pressed={q.nome === con} onClick={() => setCon(q.nome)}><span>{q.nome}</span><i><em style={{ width: `${(q.v / g[0].v) * 100}%`, background: cor }} /></i><b>{f(q.v)}</b></button></li>)}</ol></figure>;
  return (
    <section aria-labelledby="cee-concelho">
      <TituloSeccao id="cee-concelho">{`As centrais ${emLugar(con)}`}<Info sobre="as centrais de cada concelho"><Ler>Cada barra é um concelho: à esquerda, os que têm mais aerogeradores; à direita, os que têm mais painéis. Segue-se a lista das centrais do concelho escolhido.</Ler>Uma central que ocupa mais de um concelho é contada em todos. A área solar é a dos blocos de painéis, em hectares, e inclui as centrais que ainda não têm licença de exploração. A potência é a instalada, em MVA, quando está no cadastro.</Info></TituloSeccao>
      <div className="cee-topos">{barras("Mais aerogeradores", topo, n0, TIPOS_CENTRAL.eolica.cor)}{barras("Mais área de painéis solares licenciada", sol, (v) => `${n0(v)} ha`, TIPOS_CENTRAL.solar.cor)}</div>
      <label className="cee-lugar" data-sem-imagem><span>Concelho</span><ListaEscolha rotulo="Concelho" valor={con} onEscolher={setCon} opcoes={porNome.map((c) => ({ valor: c.nome, rotulo: c.nome }))} /></label>
      <ul className="cee-lista" aria-live="polite">{l.slice(0, 24).map(({ i, c }) => <li key={i}><i style={{ background: TIPOS_CENTRAL[c.t].cor }} /><div><b>{c.n}</b><span>{TIPOS_CENTRAL[c.t].um}{c.sub === "Mini-hidrica" ? ", mini-hídrica" : c.sub === "GasNatural" ? ", a gás natural" : ""}{aero.get(i) ? `, ${n0(aero.get(i)!)} aerogerador${aero.get(i) === 1 ? "" : "es"}` : ""}{c.mw ? `, ${mw(c.mw)}` : ""}{c.exp ?? c.lic ? `, ${c.exp ?? c.lic}` : ""}</span>{c.q && <small>{c.q}</small>}</div></li>)}</ul>
      {l.length > 24 && <p className="cee-nota">Outras {n0(l.length - 24)}, as mais pequenas.</p>}
    </section>
  );
}
