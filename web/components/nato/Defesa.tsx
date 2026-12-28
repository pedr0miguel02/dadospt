"use client";

/**
 * Meio século de despesa em defesa, país a país, em percentagem do PIB: todas as linhas lá estão, apagadas, e acendem-se as que se escolhem (até quatro,
 * mais Portugal). No ano debaixo do dedo, cada linha acesa mostra a bandeira e o valor.
 */
import { useEffect, useMemo, useRef, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { NOMES_NATO } from "@/lib/nato";

const TOPO = 8, CORES = ["#ff7c62", "#8db6fa", "#2fc9b8", "#d99bff"], MEDIA = "aliados";
const MOMENTOS: Record<number, string> = {
  1971: "Portugal combatia em Angola, na Guiné e em Moçambique e gastava, em proporção do PIB, mais do que os Estados Unidos.", 1974: "O ano do 25 de Abril, que levou ao fim da guerra colonial.", 1991: "O ano do fim da União Soviética.", 2002: "A NATO passa a usar uma definição mais estreita e a GNR deixa de estar incluída.",
  2014: "Na cimeira de Gales, os aliados comprometem‑se a aproximar‑se dos 2 % do PIB em dez anos.", 2025: "Na cimeira da Haia, a meta sobe para 3,5 % até 2035, mais 1,5 % em áreas ligadas à segurança.",
};
const pct = (v: number, ano: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: ano < 2008 ? 1 : 2, maximumFractionDigits: ano < 2008 ? 1 : 2 });

export function Defesa({ anos, pib, estimados }: { anos: number[]; pib: Record<string, (number | null)[]>; estimados: number[] }) {
  const paises = useMemo(() => Object.keys(pib).filter((c) => c.length === 2).sort((a, b) => (a === "PT" ? -1 : b === "PT" ? 1 : NOMES_NATO[a].localeCompare(NOMES_NATO[b], "pt"))), [pib]);
  // Cada país escolhido fica com a sua cor enquanto lá estiver
  const [lugares, setLugares] = useState<(string | null)[]>(["US", null, null, null]), [k, setK] = useState(anos.length - 1), [perto, setPerto] = useState<string | null>(null), [visto, setVisto] = useState(false), [w, setW] = useState(1100), caixa = useRef<HTMLDivElement>(null), [vez, setVez] = useState<string[]>(["US"]);
  const fim = anos.length - 1, ano = anos[k], pequeno = w < 620, h = pequeno ? 380 : 520, m = { e: 2, d: pequeno ? 4 : 40, c: 14, b: 30 };
  useEffect(() => { const c = caixa.current; if (!c) return; const ro = new ResizeObserver(() => setW(c.clientWidth)), io = new IntersectionObserver(([x]) => { if (x.isIntersecting) { setVisto(true); io.disconnect(); } }, { threshold: 0.3 }); ro.observe(c); io.observe(c); return () => { ro.disconnect(); io.disconnect(); }; }, []);
  const X = (i: number) => m.e + (i / fim) * (w - m.e - m.d), Y = (v: number) => m.c + (1 - v / TOPO) * (h - m.c - m.b);
  const riscos = useMemo(() => Object.fromEntries(Object.entries(pib).map(([c, l]) => [c, l.map((v, i) => (v === null ? "" : `${i && l[i - 1] !== null ? "L" : "M"}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`)).join("")])), [pib, w, h]); // eslint-disable-line react-hooks/exhaustive-deps
  // Já com quatro, o mais antigo dá o lugar (e a cor) ao novo
  const troca = (c: string) => { if (c === "PT") return; if (lugares.includes(c)) { setLugares(lugares.map((x) => (x === c ? null : x))); setVez(vez.filter((x) => x !== c)); return; } const livre = lugares.indexOf(null), i = livre >= 0 ? livre : lugares.indexOf(vez[0]); setLugares(lugares.map((x, j) => (j === i ? c : x))); setVez([...(livre >= 0 ? vez : vez.slice(1)), c]); };
  const cor = (c: string) => (c === "PT" ? "#ffc72e" : c === MEDIA ? "#fff" : lugares.includes(c) ? CORES[lugares.indexOf(c)] : "#fff"), acesas = ["PT", MEDIA, ...lugares.filter((x): x is string => !!x)], comPerto = perto && !acesas.includes(perto) ? [...acesas, perto] : acesas;
  const pelo = (cx: number, cy: number, rato: boolean) => {
    const r = caixa.current!.getBoundingClientRect(), i = Math.max(0, Math.min(fim, Math.round(((cx - r.left - m.e) / (r.width - m.e - m.d)) * fim))); setK(i);
    let melhor: string | null = null, dist = rato ? 9 : 15; for (const c of paises) { const v = pib[c][i]; if (v === null) continue; const q = Math.abs(Y(v) - (cy - r.top)); if (q < dist) { dist = q; melhor = c; } } setPerto(melhor); return melhor;
  };
  // As etiquetas do ano escolhido, afastadas umas das outras para não se taparem
  const alto = pequeno ? 25 : 29, etiquetas = comPerto.flatMap((c) => { const v = pib[c][k]; return v === null ? [] : [{ c, v, y: Y(v), ey: Y(v) }]; }).sort((a, b) => a.y - b.y);
  for (let n = 0; n < 24; n++) for (let i = 1; i < etiquetas.length; i++) { const f = alto - (etiquetas[i].ey - etiquetas[i - 1].ey); if (f > 0) { etiquetas[i].ey += f / 2; etiquetas[i - 1].ey -= f / 2; } }
  const baixo = h - m.b - (pequeno ? 58 : 82), sobra = (etiquetas.at(-1)?.ey ?? 0) - baixo; if (sobra > 0) for (const e of etiquetas) e.ey -= sobra;
  const esquerda = X(k) > w * (pequeno ? 0.5 : 0.7), passo = pequeno ? 10 : 5, momento = MOMENTOS[ano] ?? null, nomeDe = (c: string) => (c === MEDIA ? (ano < 2014 ? "Aliados da Europa" : "Europa e Canadá") : NOMES_NATO[c]);
  const todos = paises.flatMap((c) => { const v = pib[c][k]; return v === null ? [] : [{ c, v }]; }).sort((a, b) => b.v - a.v);
  return (
    <section className="nt-defesa" data-fundo="marinho" aria-labelledby="defesa">
      <TituloSeccao id="defesa">Despesa em defesa desde 1949<Info sobre="estes números"><Ler>Cada linha é um país e a altura é a despesa em defesa em percentagem do PIB. A linha amarela é Portugal e a tracejada é o conjunto da Europa e do Canadá. Escolha até quatro países para os destacar.</Ler>É a despesa em defesa em percentagem do PIB, nos números publicados pela NATO, que podem diferir dos do Governo. De 1971 a 2013 são dos comunicados anuais da época. A definição mudou em 2004 (aplicada desde 2002) e deixou de incluir forças como a GNR; o PIB também foi revisto várias vezes. Por isso, a comparação entre países no mesmo ano é fiável, mas a comparação entre anos muito distantes exige cautela. A linha tracejada é a média dos aliados da Europa e, desde 2014, da Europa e do Canadá.</Info></TituloSeccao>
      <p className="org-abre">Entre 1970 e 1974, nos últimos anos da guerra colonial, a despesa em defesa foi, em média, 6,9 % do PIB, mais do que em qualquer outro aliado. Em {anos[fim]} são {pct(pib.PT[fim]!, anos[fim])} %.</p>
      <div className="nt-grafico" ref={caixa} role="slider" tabIndex={0} aria-label="Percorrer os anos" aria-valuemin={anos[0]} aria-valuemax={anos[fim]} aria-valuenow={ano} aria-valuetext={`${ano}: ${etiquetas.map((e) => `${nomeDe(e.c)} ${pct(e.v, ano)}\u00a0%`).join(", ")}`}
        onPointerDown={(e) => { const c = pelo(e.clientX, e.clientY, e.pointerType === "mouse"); if (c && e.pointerType === "mouse") troca(c); }} onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) pelo(e.clientX, e.clientY, e.pointerType === "mouse"); }} onPointerLeave={() => setPerto(null)}
        onKeyDown={(e) => { const s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (s) { e.preventDefault(); setK(Math.max(0, Math.min(fim, k + s))); } }}>
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" data-visto={visto ? "" : undefined}>
          {[0, 2, 4, 6].map((v) => <g key={v} className="nt-regua" data-zero={v === 0 ? "" : undefined}><line x1={0} x2={w - (pequeno ? 0 : 34)} y1={Y(v)} y2={Y(v)} />{v > 0 && <text x={w} y={Y(v) + (pequeno ? -5 : 4.5)} textAnchor="end">{v} %</text>}</g>)}
          {anos.map((a, i) => (a % passo === 0 && a < 2025 ? <text key={a} x={X(i)} y={h - 8} textAnchor="middle" className="nt-eixo">{a}</text> : null))}
          {paises.map((c) => <path key={c} d={riscos[c]} className="nt-fio" />)}
          {comPerto.toReversed().map((c) => <path key={c} d={riscos[c]} pathLength={c === MEDIA ? undefined : 1} className="nt-risco" data-pt={c === "PT" ? "" : undefined} data-media={c === MEDIA ? "" : undefined} data-perto={c === perto && !acesas.includes(c) ? "" : undefined} style={{ stroke: cor(c) }} />)}
          <line x1={X(k)} x2={X(k)} y1={0} y2={h - m.b} className="nt-cursor" />{etiquetas.map((e) => <circle key={e.c} cx={X(k)} cy={e.y} r={e.c === "PT" ? 7 : 5} className="nt-no" style={{ fill: cor(e.c) }} />)}
        </svg>
        <div className="nt-etiquetas" data-esquerda={esquerda ? "" : undefined} style={{ transform: `translateX(${X(k)}px)` }}><p className="nt-ano">{ano}{estimados.includes(ano) && <small>estimativa</small>}</p>{etiquetas.map((e) => <p key={e.c} style={{ transform: `translateY(${e.ey}px)`, "--c": cor(e.c) } as React.CSSProperties} data-pt={e.c === "PT" ? "" : undefined}>{e.c === MEDIA ? <i /> : <BandeiraPais pais={e.c} largura={pequeno ? 18 : 22} redonda />}<b>{pct(e.v, ano)} %</b><span>{nomeDe(e.c)}</span></p>)}</div>
      </div>
      <p className="nt-escolha" data-sem-imagem="">Escolha até quatro países para comparar com Portugal.</p>
      <div className="nt-paises">{paises.map((c) => { const v = pib[c][k], sim = c === "PT" || lugares.includes(c); return <button key={c} type="button" aria-pressed={sim} disabled={c === "PT"} onClick={() => troca(c)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setPerto(c); }} onPointerLeave={() => setPerto(null)} style={{ "--c": cor(c) } as React.CSSProperties}><BandeiraPais pais={c} largura={26} redonda /><span>{NOMES_NATO[c]}</span><b>{v === null ? "–" : `${pct(v, ano)}\u00a0%`}</b></button>; })}</div>
      <p className="nt-momento" key={momento ?? "nada"}>{momento ? <><b>{ano}.</b> {momento}</> : <><b>{ano}.</b> País com a despesa mais alta em percentagem do PIB: {todos.slice(0, 3).map((x) => `${NOMES_NATO[x.c]} (${pct(x.v, ano)}\u00a0%)`).join(", ")}. Portugal ficou em {todos.filter((x) => x.v > (pib.PT[k] ?? 0)).length + 1}.º de {todos.length}.</>}</p>
      <p className="org-fonte">Fonte: NATO, <a href="https://www.nato.int/en/what-we-do/introduction-to-nato/defence-expenditures-and-natos-5-commitment">Defence Expenditure of NATO Countries</a> e comunicados anuais desde 1971</p>
    </section>
  );
}
