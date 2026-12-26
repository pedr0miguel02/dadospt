"use client";

/** O que se vende e o que se compra lá fora, carregado num navio: cada contentor são 25 milhões de euros. */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { CORES_PRODUTOS as CORES, type DadosCampo, num, pct } from "@/lib/campo";
import { useLargura } from "@/lib/useLargura";

const VALE = 25e6, CORES_PRODUTOS: Record<string, string> = { ...CORES, "03": "#7fd4f5" };
export function Navio({ d, paises }: { d: DadosCampo["comercio"]; paises: Record<string, string> }) {
  const u = d.anos.length - 1, [k, setK] = useState(u), [q, setQ] = useState<"v" | "i">("v"), [sel, setSel] = useState(""), [ref, L] = useLargura<HTMLDivElement>(1160), curto = L < 700;
  const ordem = useMemo(() => [...d.produtos].sort((a, b) => b[q][k] - a[q][k]), [d, q, k]), caixas = ordem.flatMap((p) => Array.from({ length: Math.round(p[q][k] / VALE) }, () => p)), total = d.produtos.reduce((s, p) => s + p[q][k], 0), outro = d.produtos.reduce((s, p) => s + p[q === "v" ? "i" : "v"][k], 0), maior = Math.max(...d.anos.flatMap((_, i) => (["v", "i"] as const).map((x) => d.produtos.reduce((s, p) => s + p[x][i], 0)))) / VALE;
  const cw = curto ? 17 : 27, ch = curto ? 10.5 : 14, proa = curto ? 40 : 120, casa = curto ? 38 : 92, cols = Math.floor((L - proa - casa - 14) / cw), linhas = Math.ceil(maior / cols), convés = 26 + linhas * ch, H = convés + (curto ? 74 : 104), casco = curto ? 40 : 58, e = d.produtos.find((p) => p.c === sel) ?? ordem[0], ev = e[q][k];
  return (
    <section className="cmp-navio" data-fundo="azul" aria-labelledby="cmp-barco">
      <TituloSeccao id="cmp-barco" fonte="Eurostat">Comércio de produtos agrícolas, florestais e do mar<Info sobre="este navio"><Ler>Cada contentor representa 25 milhões de euros e a cor indica o produto. Quanto mais contentores de uma cor, maior o valor. Os botões alternam entre exportações e importações.</Ler>Exportações e importações de onze grupos de produtos agrícolas, florestais e do mar, segundo o comércio internacional do Eurostat, em euros de cada ano. Parte das exportações corresponde a produtos importados e transformados em Portugal, como acontece com o peixe.</Info></TituloSeccao>
      <div className="cmp-escolha"><Seletor legenda="Ver" valor={q} onMudar={(v) => setQ(v as "v" | "i")} opcoes={[{ valor: "v", rotulo: "Exportações" }, { valor: "i", rotulo: "Importações" }]} /><Correr anos={d.anos} k={k} setK={setK} ms={800} /></div>
      <p className="cmp-grande cmp-carga" aria-live="polite"><b><Rolo texto={num(total / 1e9, 1)} sempre /></b><span>mil milhões de euros em {q === "v" ? "exportações" : "importações"} em {d.anos[k]}, {total >= outro ? "mais" : "menos"} {num(Math.abs(total - outro) / 1e9, 1)} mil milhões do que as {q === "v" ? "importações" : "exportações"} dos mesmos produtos</span></p>
      <div className="cmp-barco" ref={ref} onPointerLeave={(x) => { if (x.pointerType === "mouse") setSel(""); }}>
        <svg width={L} height={H} role="img" aria-label={ordem.map((p) => `${p.n}: ${num(p[q][k] / 1e6)} milhões de euros`).join("; ")}>
          <g className="cmp-balanca">
            {caixas.map((p, i) => { const l = Math.floor(i / cols), c = i % cols; return <rect key={`${q}${i}`} x={casa + 8 + c * cw} y={convés - (l + 1) * ch} width={cw - 1.6} height={ch - 1.6} rx={1.6} fill={CORES_PRODUTOS[p.c]} className="cmp-contentor" data-apagado={(sel !== "" && p.c !== sel) || undefined} style={{ animationDelay: `${Math.min(900, i * 2.4)}ms` }} onPointerEnter={(x) => { if (x.pointerType === "mouse") setSel(p.c); }} onClick={() => setSel(p.c)} data-dica={`${p.n}: ${num(p[q][k] / 1e6)} milhões de euros`} />; })}
            <path d={`M6 ${convés}V${convés - (curto ? 62 : 108)}h${casa - 14}V${convés}z`} fill="#fff" /><path d={`M10 ${convés - (curto ? 54 : 94)}h${casa - 22}v${curto ? 9 : 14}H10z`} fill="#0b2257" /><path d={`M${casa * 0.3} ${convés - (curto ? 62 : 108)}v-${curto ? 14 : 22}h${curto ? 9 : 18}v${curto ? 14 : 22}z`} fill="#f2593d" />
            <path d={`M0 ${convés}H${L - 4}Q${L - proa * 0.35} ${convés + casco * 0.5} ${L - proa} ${convés + casco + 8}H${curto ? 16 : 34}Q4 ${convés + casco * 0.7} 0 ${convés}z`} fill="#0b2257" /><path d={`M${curto ? 7 : 15} ${convés + casco * 0.72}H${L - proa * 0.62}L${L - proa} ${convés + casco + 8}H${curto ? 16 : 34}z`} fill="#c43f22" />
          </g>
          <path className="cmp-onda" d={`M-120 ${convés + casco}${Array.from({ length: Math.ceil(L / 60) + 5 }, () => "q15-11 30 0t30 0").join("")}V${H + 20}H-120z`} />
        </svg>
      </div>
      <div className="cmp-carga-corpo">
        <ol className="cmp-familias">{ordem.map((p) => <li key={p.c}><button type="button" aria-pressed={p.c === e.c} onClick={() => setSel(p.c)}><i style={{ background: CORES_PRODUTOS[p.c] }} />{p.n}<b>{num(p[q][k] / 1e6)} M€</b></button></li>)}</ol>
        <div className="cmp-destinos" aria-live="polite"><h3>{e.n}</h3><p>{num(ev / 1e6)} milhões de euros em {d.anos[k]}{k > 0 ? <>, {ev >= e[q][0] ? `${num(ev / e[q][0], 1)} vezes o valor de ${d.anos[0]}` : `menos do que em ${d.anos[0]}`}</> : null}. {e.v[k] >= e.i[k] ? `As exportações são superiores às importações: por cada euro importado exportam‑se ${num(e.v[k] / Math.max(1, e.i[k]), 1)}.` : `As importações são superiores às exportações: por cada euro exportado importam‑se ${num(e.i[k] / Math.max(1, e.v[k]), 1)}.`}</p>
          <h4>Principais compradores em {d.anos[u]}</h4><ol className="cmp-barras">{e.d.slice(0, 5).map(([p, v]) => <li key={p}><span>{paises[p] ?? p}</span><i><em style={{ width: `${((v / e.d[0][1]) * 100).toFixed(1)}%`, background: CORES_PRODUTOS[e.c] }} /></i><b>{pct((v / e.v[u]) * 100)}</b></li>)}</ol></div>
      </div>
    </section>
  );
}
