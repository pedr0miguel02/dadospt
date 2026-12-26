"use client";

/** Calorias disponíveis por pessoa e por dia numa roda dos alimentos: cada fatia é um grupo e muda com o ano. */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosCampo, GRUPOS, num, pct } from "@/lib/campo";

const f1 = (v: number) => v.toFixed(1);
export function Roda({ d }: { d: DadosCampo["calorias"] }) {
  const u = d.anos.length - 1, [k, setK] = useState(u), [sel, setSel] = useState(10), t = d.total[k], v = d.grupos.map((g) => g[k] ?? 0), mudou = useMemo(() => d.grupos.map((g) => (g[u] ?? 0) - (g[0] ?? 0)), [d, u]);
  let a = -Math.PI / 2; const fatias = v.map((x, i) => { const de = a, ate = (a += (x / t) * 2 * Math.PI), R = i === sel ? 196 : 186, r = 92, g = de + 0.012, h = ate - 0.012, L = h - g > Math.PI ? 1 : 0, p = (q: number, z: number) => `${f1(q * Math.cos(z))} ${f1(q * Math.sin(z))}`; return { i, x, m: (de + ate) / 2, largo: ate - de, d: `M${p(r, g)}L${p(R, g)}A${R} ${R} 0 ${L} 1 ${p(R, h)}L${p(r, h)}A${r} ${r} 0 ${L} 0 ${p(r, g)}Z` }; });
  return (
    <section className="cmp-roda" aria-labelledby="cmp-calorias">
      <TituloSeccao id="cmp-calorias" fonte="INE, balança alimentar portuguesa">Calorias disponíveis por pessoa e por dia<Info sobre="esta roda"><Ler>O círculo representa os alimentos disponíveis por pessoa e por dia. Cada fatia é um grupo de alimentos e o seu tamanho corresponde às calorias. Toque numa fatia para ver a evolução desde 1990.</Ler>Quilocalorias disponíveis por pessoa e por dia, na balança alimentar do INE. Inclui tudo o que chega às casas, aos restaurantes e às cantinas, mesmo o que é desperdiçado. Por isso, o valor é superior ao que cada pessoa come. Não inclui as bebidas alcoólicas.</Info></TituloSeccao>
      <Correr anos={d.anos} k={k} setK={setK} ms={380} />
      <div className="cmp-roda-corpo">
        <svg viewBox="-205 -205 410 410" role="group" aria-label={`Calorias por dia em ${d.anos[k]}`}>{fatias.map((f) => <g key={f.i} className="cmp-fatia" data-sel={f.i === sel || undefined} onPointerEnter={() => setSel(f.i)} onClick={() => setSel(f.i)}><path d={f.d} fill={GRUPOS[f.i][1]} />{f.largo > 0.2 && <text x={f1(Math.cos(f.m) * 140)} y={f1(Math.sin(f.m) * 140)} textAnchor="middle" dominantBaseline="central">{num(f.x)}</text>}</g>)}<text y={-10} textAnchor="middle" className="cmp-kcal">{num(t)}</text><text y={20} textAnchor="middle" className="cmp-kcal-n">quilocalorias</text></svg>
        <div>
          <div className="cmp-leitura" aria-live="polite"><h3>{GRUPOS[sel][0]}</h3><p className="cmp-grande"><b><Rolo texto={num(v[sel])} sempre /></b><span>quilocalorias por dia em {d.anos[k]}, {pct((v[sel] / t) * 100)} do total. {Math.abs(mudou[sel]) < 3 ? `Quase tantas como em ${d.anos[0]}.` : `Em ${d.anos[u]} eram ${mudou[sel] > 0 ? "mais" : "menos"} ${num(Math.abs(mudou[sel]))} do que em ${d.anos[0]}.`}</span></p></div>
          <ol className="cmp-grupos">{GRUPOS.map(([n, c], i) => <li key={n}><button type="button" aria-pressed={i === sel} onClick={() => setSel(i)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setSel(i); }}><i style={{ background: c }} />{n}<b>{num(v[i])}</b></button></li>)}</ol>
        </div>
      </div>
    </section>
  );
}
