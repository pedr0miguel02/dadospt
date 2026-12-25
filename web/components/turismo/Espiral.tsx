"use client";

/** Todos os meses desde 2013 numa espiral: cada volta é um ano e a largura da fita é o número de noites dormidas. */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { MESES, mesLongo, num, pct } from "@/lib/turismo";

const f1 = (v: number) => v.toFixed(1), R0 = 46, VOLTA = 17.2, LARGO = 14.6;
export function Espiral({ meses, residentes, estrangeiros }: { meses: string[]; residentes: number[]; estrangeiros: number[] }) {
  const u = meses.length - 1, total = meses.map((_, i) => residentes[i] + estrangeiros[i]), maior = Math.max(...total), [k, setK] = useState(total.indexOf(maior)), t = total[k], antes = k >= 12 ? total[k - 12] : null, a0 = meses[0].slice(0, 4);
  const lugar = (i: number, d = 0) => { const a = (i / 12) * 2 * Math.PI - Math.PI / 2, r = R0 + (i / 12) * VOLTA + d; return [r * Math.cos(a), r * Math.sin(a)] as const; };
  // Cada mês é um troço da fita: por dentro os residentes em Portugal, por fora os estrangeiros
  const trocos = useMemo(() => meses.map((_, i) => { const w = (v: number) => (v / maior) * LARGO, a = w(residentes[i]), b = w(total[i]), arco = (d0: number, d1: number) => { const n = 5, fora: string[] = [], dentro: string[] = []; for (let j = 0; j <= n; j++) { const q = i + 0.03 + (j / n) * 0.94, p = lugar(q, d1), o = lugar(q, d0); fora.push(`${f1(p[0])} ${f1(p[1])}`); dentro.unshift(`${f1(o[0])} ${f1(o[1])}`); } return `M${fora.join("L")}L${dentro.join("L")}Z`; }; return { r: arco(0, a), e: arco(a, b), alvo: arco(-1, VOLTA - 1) }; }), [meses, residentes, total, maior]);
  const S = R0 + (meses.length / 12) * VOLTA + 42, [mx, my] = lugar(k + 0.5, LARGO + 3);
  return (
    <section className="tur-espiral" aria-labelledby="tur-anos">
      <TituloSeccao id="tur-anos">Cada volta, um ano<Info sobre="a espiral"><Ler>É um relógio com doze meses e cada volta é um ano, do mais antigo, no centro, ao mais recente, por fora. Quanto mais grosso o traço, mais noites se dormiram nesse mês.</Ler>As noites dormidas em cada mês nos estabelecimentos de alojamento turístico de todo o país, desde {mesLongo(meses[0])}. Janeiro está em cima e os meses seguem o sentido do relógio; as voltas de fora são as mais recentes. O sítio onde a fita quase desaparece é a pandemia.</Info></TituloSeccao>
      <div className="tur-espiral-corpo">
        <svg viewBox={`${-S} ${-S} ${S * 2} ${S * 2}`} role="img" aria-label={`Noites dormidas por mês, de ${mesLongo(meses[0])} a ${mesLongo(meses[u])}`}>
          {MESES.map((m, i) => { const a = ((i + 0.5) / 12) * 2 * Math.PI - Math.PI / 2; return <g key={m}><path d={`M${f1(Math.cos((i / 12) * 2 * Math.PI - Math.PI / 2) * R0 * 0.8)} ${f1(Math.sin((i / 12) * 2 * Math.PI - Math.PI / 2) * R0 * 0.8)}L${f1(Math.cos((i / 12) * 2 * Math.PI - Math.PI / 2) * (S - 28))} ${f1(Math.sin((i / 12) * 2 * Math.PI - Math.PI / 2) * (S - 28))}`} className="tur-raio" /><text x={f1(Math.cos(a) * (S - 11))} y={f1(Math.sin(a) * (S - 11))} textAnchor="middle" dominantBaseline="central" data-sel={i === Number(meses[k].slice(5)) - 1 || undefined}>{m.slice(0, 3)}</text></g>; })}
          {trocos.map((x, i) => <g key={meses[i]} className="tur-mes" data-sel={i === k || undefined} onPointerEnter={() => setK(i)} onClick={() => setK(i)} style={{ animationDelay: `${i * 7}ms` }}><path d={x.r} className="tur-res" /><path d={x.e} className="tur-est" /><path d={x.alvo} fill="transparent" /></g>)}
          <circle cx={f1(mx)} cy={f1(my)} r={3.4} className="tur-ponto" /><text y={-6} textAnchor="middle" className="tur-centro">{a0}</text><text y={11} textAnchor="middle" className="tur-centro-b">a {meses[u].slice(0, 4)}</text>
        </svg>
        <div aria-live="polite">
          <h3>{mesLongo(meses[k])}</h3>
          <p className="tur-total"><b><Rolo texto={num(t / 1e6, 1)} sempre /></b><span>milhões de noites{antes ? <>, {t >= antes ? "mais" : "menos"} {num(Math.abs(t / antes - 1) * 100, Math.abs(t / antes - 1) < 0.1 ? 1 : 0)}&nbsp;% do que um ano antes</> : null}</span></p>
          <dl className="tur-metades"><div><dt><i />Estrangeiros</dt><dd>{num(estrangeiros[k])}</dd><dd>{pct((estrangeiros[k] / t) * 100)}</dd></div><div><dt><i data-res />Residentes em Portugal</dt><dd>{num(residentes[k])}</dd><dd>{pct((residentes[k] / t) * 100)}</dd></div></dl>
          <input type="range" min={0} max={u} value={k} onChange={(e) => setK(Number(e.target.value))} aria-label="Mês" aria-valuetext={mesLongo(meses[k])} data-sem-imagem style={{ "--p": `${(k / u) * 100}%` } as React.CSSProperties} />
        </div>
      </div>
    </section>
  );
}
