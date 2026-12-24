"use client";

/**
 * Histograma: quantos (concelhos, dias) há em cada intervalo de valores. Cada coluna é um intervalo redondo e a altura é a contagem. Duas
 * agulhas marcam o valor do meio e o do país; o item em destaque pinta a coluna dele. Carregar numa coluna diz quem está lá dentro.
 */
import { useMemo, useState } from "react";

import { intervalos, noEixo, passoRedondo, pedeLog, quantil, type Intervalo, type Item } from "@/lib/distribuicao";
import { useLargura } from "@/lib/useLargura";

import "./distribuicao.css";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }).replace(/\s/g, "\u00a0");

export function Histograma({ itens, formatar, comUnidade, nomeItens, umItem, rotulo, referencia, destaque = null, cor, nomear = true, aoEscolher, passoMinimo = 0, colunas }: {
  itens: Item[];
  formatar: (v: number) => string;
  comUnidade: (v: number) => string;
  /** «concelhos», «dias» e o singular. */
  nomeItens: string;
  umItem: string;
  rotulo: string;
  /** Um valor assinalado além do do meio (o do país, o do dia escolhido). */
  referencia?: { nome: string; v: number } | null;
  destaque?: string | null;
  /** A cor de cada coluna (as classes do mapa ao lado, por exemplo). */
  cor?: (meio: number) => string;
  /** Diz os nomes de quem está em cada coluna (nos dias não faz sentido). */
  nomear?: boolean;
  aoEscolher?: (id: string) => void;
  passoMinimo?: number;
  colunas?: number;
}) {
  const [cx, W] = useLargura<HTMLDivElement>(1160), [aberta, setAberta] = useState<number | null>(null), pe = W < 700;
  const alvo = colunas ?? (pe ? 14 : 26), vs = useMemo(() => itens.map((i) => i.v), [itens]), log = useMemo(() => pedeLog(vs), [vs]);
  const { ints, med } = useMemo((): { ints: Intervalo[]; med: number } => {
    const o = [...vs].sort((a, b) => a - b), med = quantil(o, 0.5);
    if (!log) return { ints: intervalos(itens, alvo, passoMinimo), med };
    // Numa escala logarítmica, limites 1, 1,5, 2, 3, 5 e 7 vezes cada potência de dez: colunas parecidas e números que se leem
    const lim = Array.from({ length: 14 }, (_, k) => [1, 1.5, 2, 3, 5, 7].map((m) => m * 10 ** (k - 4))).flat(), a = Math.max(0, lim.findIndex((l) => l > o[0]) - 1), b = lim.findIndex((l) => l > o[o.length - 1]);
    return { ints: Array.from({ length: b - a }, (_, i) => ({ de: lim[a + i], ate: lim[a + i + 1], itens: itens.filter((x) => x.v >= lim[a + i] && x.v < lim[a + i + 1]) })), med };
  }, [itens, vs, log, alvo, passoMinimo]);
  const n = ints.length, max = Math.max(1, ...ints.map((i) => i.itens.length)), A = pe ? 210 : 290, topo = 56, larg = W / n, folga = Math.min(3, larg * 0.12), y = (v: number) => topo + (1 - v / max) * (A - topo);
  const x = (v: number) => { const i = Math.max(0, Math.min(n - 1, ints.findIndex((q) => v < q.ate) < 0 ? n - 1 : ints.findIndex((q) => v < q.ate))), q = ints[i]; return (i + Math.min(1, Math.max(0, (v - q.de) / (q.ate - q.de || 1)))) * larg; };
  // Os limites dos intervalos, espaçados para os números não se tocarem
  const maior = Math.abs(ints[n - 1].ate), eixo = (v: number) => noEixo(v, maior, formatar), letras = Math.max(...ints.map((i) => eixo(i.de).length), eixo(ints[n - 1].ate).length), cada = Math.max(1, Math.ceil((letras * 7.2 + 16) / larg)), noFim = Math.ceil((letras * 7.2 * 1.5 + 12) / larg), passoY = Math.max(1, passoRedondo(max, 3));
  const onde = destaque ? ints.findIndex((q) => q.itens.some((i) => i.id === destaque)) : -1, sel = aberta !== null ? ints[aberta] : null, xm = x(med), xr = referencia ? x(referencia.v) : null, 
    // Cada etiqueta vira-se para o lado de fora; se mesmo assim se tocam, a do país desce uma linha
    letra = (t: string) => t.length * 7.1 + 14, lm = letra(`O do meio ${comUnidade(med)}`), lr = referencia ? letra(`${referencia.nome} ${comUnidade(referencia.v)}`) : 0, esqM = xr !== null ? (xr >= xm ? xm > lm : W - xm < lm) : xm > W * 0.62, esqR = xr !== null && (xr >= xm ? W - xr < lr : xr > lr),
    [am, bm] = esqM ? [xm - lm, xm] : [xm, xm + lm], [ar, br] = xr === null ? [0, 0] : esqR ? [xr - lr, xr] : [xr, xr + lr], emCima = xr !== null && am < br && ar < bm, /* A que passa por cima da outra agulha fica na linha de cima, e essa agulha começa por baixo dela */ passa = xr !== null && ar < xm + 4 && br > xm - 4,
    // Os números da altura ficam do lado em que as colunas são mais baixas
    perto = Math.max(1, Math.ceil(96 / larg)), alta = (l: Intervalo[]) => Math.max(0, ...l.map((q) => q.itens.length)), dir = alta(ints.slice(0, perto)) > alta(ints.slice(-perto));
  const etiqueta = (px: number, linha: number, nome: string, v: number, classe: string, dir: boolean) => { return <g className={`dst-ref ${classe}`}><line x1={px} x2={px} y1={linha ? 26 : 6} y2={A} /><text x={px + (dir ? -8 : 8)} y={linha ? 36 : 16} textAnchor={dir ? "end" : "start"}>{nome} <tspan>{comUnidade(v)}</tspan></text></g>; };
  return (
    <div className="dst dst-hist" ref={cx}>
      <svg data-denso className="dst-desenho" width={W} height={A + 26} viewBox={`0 0 ${W} ${A + 26}`} role="group" aria-label={rotulo}>
        {Array.from({ length: Math.floor(max / passoY) }, (_, i) => (i + 1) * passoY).map((v) => <g key={v} className="dst-marca h"><line x1={0} x2={W} y1={y(v)} y2={y(v)} /><text x={dir ? W - 2 : 2} y={y(v) - 5} textAnchor={dir ? "end" : "start"}>{n0(v)}{v + passoY > max ? ` ${nomeItens}` : ""}</text></g>)}
        <line className="dst-chao" x1={0} x2={W} y1={A} y2={A} />
        {ints.map((q, i) => {
          const c = q.itens.length, h = A - y(c), r = Math.min(9, (larg - folga) / 2, h);
          return (
            <g key={q.de} className="dst-coluna" data-aberta={aberta === i || undefined} data-destaque={i === onde || undefined} style={{ "--i": i, "--c": cor?.((q.de + q.ate) / 2) } as React.CSSProperties} role="button" tabIndex={c ? 0 : -1} aria-label={`De ${formatar(q.de)} a ${comUnidade(q.ate)}: ${n0(c)} ${c === 1 ? umItem : nomeItens}`}
              data-dica={`De ${formatar(q.de)} a ${comUnidade(q.ate)}\n${c ? `${n0(c)} ${c === 1 ? umItem : nomeItens}` : `Nenhum ${umItem}`}${nomear && c && c <= 4 ? `: ${q.itens.map((x) => x.nome).join(", ")}` : ""}`} onClick={() => setAberta(aberta === i || !c ? null : i)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setAberta(aberta === i || !c ? null : i); } }}>
              <rect className="alvo" x={i * larg} y={topo - 6} width={larg} height={A - topo + 6} />
              {c > 0 && <path className="barra" d={`M${i * larg + folga / 2} ${A}V${y(c) + r}q0 ${-r} ${r} ${-r}H${(i + 1) * larg - folga / 2 - r}q${r} 0 ${r} ${r}V${A}Z`} />}
            </g>
          );
        })}
        {[...ints.map((q) => q.de), ints[n - 1].ate].map((v, i) => ((i % cada === 0 && n - i >= noFim && (i === 0 || i >= noFim)) || i === n ? <text key={v} className="dst-limite" x={Math.min(Math.max(i * larg, 1), W - 1)} y={A + 19} textAnchor={i === 0 ? "start" : i === n ? "end" : "middle"}>{eixo(v)}</text> : null))}
        {etiqueta(xm, emCima && passa ? 1 : 0, "O do meio", med, "meio", esqM)}
        {referencia && xr !== null && etiqueta(xr, emCima && !passa ? 1 : 0, referencia.nome, referencia.v, "pais", esqR)}
      </svg>
      {sel && (
        <div className="dst-aberta" aria-live="polite">
          <p><b>De {formatar(sel.de)} a {comUnidade(sel.ate)}:</b> {n0(sel.itens.length)} {sel.itens.length === 1 ? umItem : nomeItens}.</p>
          {nomear && <p>{[...sel.itens].sort((a, b) => b.v - a.v).slice(0, 40).map((i) => (aoEscolher ? <button key={i.id} type="button" onClick={() => aoEscolher(i.id)}>{i.nome} <b>{formatar(i.v)}</b></button> : <em key={i.id}>{i.nome} <b>{formatar(i.v)}</b></em>))}{sel.itens.length > 40 && <span>e mais {sel.itens.length - 40}</span>}</p>}
        </div>
      )}
    </div>
  );
}
