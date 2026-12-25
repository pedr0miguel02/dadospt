"use client";

/** A mercearia só com o que o país produz: cada produto é tudo o que Portugal consome dele num ano, e só está a cores a parte produzida cá. Quando se produz a mais, há mais do que um na prateleira. */
import { useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosCampo, num, pct, PRATOS } from "@/lib/campo";

import { LARGO, MERCEARIA } from "./Mercearia";

/** Um produto na prateleira: `g` é a produção em percentagem do que se consome; acima de 120 % aparece o que sobra, ao lado. */
function Artigo({ k, g, tudo }: { k: string; g: number; tudo: boolean }) {
  const n = g / 100, copias = !tudo && n >= 1.2 ? Math.ceil(n - 0.03) : 1, [x, w] = LARGO[k] ?? [0, 100];
  return (
    <span className="cmp-artigo" style={{ "--w": w, "--k": copias } as React.CSSProperties}>{Array.from({ length: copias }, (_, i) => {
      const p = tudo ? 1 : Math.max(0, Math.min(1, n - i));
      return <svg key={i} viewBox={`${x} 0 ${w} 100`} preserveAspectRatio="xMidYMax meet" aria-hidden="true">{i === 0 && <g className="cmp-falta">{MERCEARIA[k]}</g>}<g className="cmp-ha" style={{ clipPath: `inset(${((1 - p) * 100).toFixed(1)}% -5% -5% -5%)` }}>{MERCEARIA[k]}</g></svg>;
    })}</span>
  );
}
export function Mesa({ mesa }: Pick<DadosCampo, "mesa">) {
  const fim = Math.max(...PRATOS.map((p) => mesa[p.k].de + mesa[p.k].g.length - 1)), anos = Array.from({ length: fim - 1990 + 1 }, (_, i) => 1990 + i), [j, setJ] = useState(anos.length - 1), [sel, setSel] = useState("pao"), [tudo, setTudo] = useState(false), a = anos[j];
  // Cada balanço acaba num ano diferente: no fim da barra, vale o último valor conhecido
  const em = (k: string, ano: number) => { const s = mesa[k]; for (let i = Math.min(ano - s.de, s.g.length - 1); i >= 0; i--) if (s.g[i] !== null) return { v: s.g[i]!, a: s.de + i }; const i = s.g.findIndex((v) => v !== null); return { v: s.g[i]!, a: s.de + i }; };
  const e = PRATOS.find((p) => p.k === sel)!, s = mesa[sel], x = em(sel, a), pontos = s.g.flatMap((v, i) => (v === null ? [] : [[s.de + i, v] as const])), topo = Math.max(110, ...pontos.map((p) => p[1])) * 1.05, W = 420, H = 150, X = (ano: number) => 6 + ((ano - 1990) / (fim - 1990)) * (W - 12), Y = (v: number) => H - (v / topo) * H, come = s.c && [...s.c].reverse().find((v) => v !== null), medida = e.un === "litros" ? "litros" : "quilos", produz = num(x.v, x.v < 1 ? 1 : 0);
  const mudou = PRATOS.map((p) => { const o = mesa[p.k], i = o.g.findIndex((v) => v !== null), z = em(p.k, fim); return { k: p.k, n: p.n, ano: o.de + i, de: o.g[i]!, ate: z.v }; }).sort((p, q) => q.ate - q.de - (p.ate - p.de));
  return (
    <section className="cmp-heroi" data-fundo="coral" aria-labelledby="cmp-mesa">
      <TituloSeccao id="cmp-mesa" fonte="INE, balanços de aprovisionamento">Uma mercearia só com o que é nosso<Info sobre="a mercearia"><Ler>Cada artigo é tudo o que Portugal consome desse alimento num ano. A parte a cores é a que cá se produz e a sombra é a que vem de fora. Acima de 100 % produz‑se mais do que se gasta.</Ler>Cada artigo na prateleira é tudo o que Portugal consome desse alimento num ano; está a cores a parte que o país produz, e a sombra é a que vem de fora. É o grau de autoaprovisionamento do INE: a produção a dividir por tudo o que se consome cá, incluindo o que vai para a indústria e para os animais. Não quer dizer que se coma o que se produz, porque se vende e se compra ao mesmo tempo. A carne conta os animais criados cá, mesmo com ração importada.</Info></TituloSeccao>
      <p className="cmp-entrada">Se as fronteiras fechassem, o pão quase desaparecia e o azeite sobrava.</p>
      <div className="cmp-comandos"><Seletor legenda="Na loja" valor={tudo ? "t" : "n"} onMudar={(v) => setTudo(v === "t")} opcoes={[{ valor: "n", rotulo: "Só o que é nosso" }, { valor: "t", rotulo: "Tudo o que consumimos", curto: "Tudo o que há" }]} /><Correr anos={anos} k={j} setK={setJ} ms={420} /></div>
      <div className="cmp-mesa">
        <div className="cmp-loja">
          <div className="cmp-toldo" aria-hidden="true">{Array.from({ length: 15 }, (_, i) => <i key={i} />)}</div>
          <div className="cmp-prateleiras">{PRATOS.map((p, i) => { const y = em(p.k, a), fora = 100 - y.v; return (
            <button key={p.k} type="button" aria-pressed={p.k === sel} onClick={() => setSel(p.k)} style={{ "--i": i } as React.CSSProperties} aria-label={`${p.n}: Portugal produz ${pct(y.v)} do que consome`} data-dica={`${p.n}, ${y.a}\nProduz ${pct(y.v, y.v < 10 ? 1 : 0)} do que consome`}>
              <Artigo k={p.k} g={y.v} tudo={tudo} />
              <span className="cmp-etiqueta"><b>{tudo ? (fora > 0.5 ? pct(fora) : "0\u00a0%") : pct(y.v)}</b><span>{p.n}</span></span>
            </button>); })}</div>
          <p className="cmp-legenda">{tudo ? "Na etiqueta, a parte que vem de fora." : "Na etiqueta, quanto Portugal produz do que consome. A sombra é o que vem de fora."}</p>
        </div>
        <div className="cmp-ementa" aria-live="polite">
          <div className="cmp-ficha"><Artigo k={sel} g={Math.min(100, x.v)} tudo={false} /><div><h3>{e.n}</h3><b className="cmp-valor">{pct(x.v, x.v < 10 ? 1 : 0)}</b></div></div>
          <p className="cmp-frase">{x.v >= 101 ? <>Portugal produz mais do que consome: por cada 100 {medida} consumidos, produz {produz}.</> : x.v >= 99 ? <>Portugal produz tanto como consome.</> : <>De cada 100 {medida} consumidos em Portugal, {x.v < 40 ? "só " : ""}{produz} {produz === "1" ? "é produzido" : "são produzidos"} cá.</>}</p>
          <svg className="cmp-linha" viewBox={`0 -10 ${W + 46} ${H + 34}`} role="img" aria-label={`${e.n}, de 1990 a ${fim}`}><path d={`M0 ${Y(100)}H${W}`} className="cmp-cem" /><text x={W + 6} y={Y(100)} dominantBaseline="central">100 %</text><path d={`M${pontos.map(([ano, v]) => `${X(ano).toFixed(1)} ${Y(v).toFixed(1)}`).join("L")}`} className="cmp-l" /><circle cx={X(x.a)} cy={Y(x.v)} r={6.5} className="cmp-p" /><path d={`M0 ${H}H${W}`} className="cmp-eixo" /><text x={0} y={H + 18}>1990</text><text x={W} y={H + 18} textAnchor="end">{fim}</text>{pontos.map(([ano, v]) => <rect key={ano} x={X(ano) - 6} y={-10} width={13} height={H + 10} fill="transparent" data-dica={`${ano}: ${pct(v, 1)}`} onClick={() => setJ(ano - 1990)} />)}</svg>
          {come != null && e.un && <p className="cmp-come">Cada pessoa consome <b>{num(come, come < 10 ? 1 : 0)} {e.un}</b> por ano.</p>}
        </div>
        <div className="cmp-mudou"><h3>Desde {anos[0]}</h3><ol>{mudou.map((m) => <li key={m.k} data-sel={m.k === sel || undefined}><button type="button" onClick={() => setSel(m.k)} data-dica={`${m.n}: ${pct(m.de, 0)} em ${m.ano}, ${pct(m.ate, 0)} agora`}><span>{m.n}</span><i><em style={{ left: `${Math.min(m.de, m.ate) / 2.6}%`, width: `${Math.abs(m.ate - m.de) / 2.6}%` }} data-desce={m.ate < m.de || undefined} /><u style={{ left: `${m.de / 2.6}%` }} /><s style={{ left: `${m.ate / 2.6}%` }} data-desce={m.ate < m.de || undefined} /></i><b>{Math.round(m.ate - m.de) === 0 ? "" : m.ate > m.de ? "+" : "\u2212"}{num(Math.abs(m.ate - m.de))}</b></button></li>)}</ol><p>Pontos percentuais entre o primeiro ano e o mais recente. O traço fino marca os 100 %.</p></div>
      </div>
    </section>
  );
}
