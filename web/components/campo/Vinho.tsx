"use client";

/** O vinho: o mapa dos concelhos onde se faz e uma garrafa cheia com os tipos de vinho do país. */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { MapaValores } from "@/components/graficos/MapaValores";
import { Info, Ler } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosCampo, num, pct } from "@/lib/campo";

const TONS = ["#f3dfe6", "#dfa9bd", "#c26487", "#8c1c3f", "#4f0a20"], LIMITES = [1000, 10000, 40000, 120000];
/** Garrafas de 0,75 litros num hectolitro. */
const GARRAFAS = 100 / 0.75;
const quantas = (hl: number) => { const g = hl * GARRAFAS; return g >= 1e6 ? `${num(g / 1e6, g >= 1e7 ? 0 : 1)} milhões` : g >= 1e3 ? `${num(g / 1e3)} mil` : num(g); };
export function Vinho({ d, nomes }: { d: DadosCampo["vinho"]; nomes: Record<string, string> }) {
  const u = d.anos.length - 1, [k, setK] = useState(u), [c, setC] = useState("1113"), valores = useMemo(() => Object.fromEntries(Object.keys(nomes).map((x) => [x, d.concelhos[x]?.[k] || null])), [d, k, nomes]), topo = useMemo(() => Object.entries(valores).filter(([, v]) => v).sort((a, b) => b[1]! - a[1]!), [valores]), v = valores[c] ?? 0, pos = topo.findIndex(([x]) => x === c) + 1, soma = d.tipos.tinto + d.tipos.branco + d.tipos.licoroso;
  const partes = [["Tinto e rosado", "#8c1c3f", d.tipos.tinto], ["Branco", "#e6cf72", d.tipos.branco], ["Licoroso, como o Porto", "#4a1410", d.tipos.licoroso]] as const; let y = 208;
  return (
    <section className="cmp-vinho" aria-labelledby="cmp-adega">
      <TituloSeccao id="cmp-adega" fonte="INE, com dados do Instituto da Vinha e do Vinho">Produção de vinho em cada concelho<Info sobre="o vinho"><Ler>No mapa, quanto mais escuro o concelho, maior a produção de vinho. As barras são os sete concelhos com maior produção. A garrafa mostra a parte de vinho tinto, branco e licoroso no total do país.</Ler>O vinho declarado pelos produtores ao Instituto da Vinha e do Vinho, publicado pelo INE, no concelho onde foi produzido, que pode não ser o da vinha. Por isso, os concelhos com grandes adegas cooperativas têm valores altos. Cada garrafa corresponde a 0,75 litros.</Info></TituloSeccao>
      <div className="cmp-escolha"><ListaPendente rotulo="Concelho" valor={c} onMudar={setC} procurar opcoes={Object.entries(nomes).sort((a, b) => a[1].localeCompare(b[1], "pt")).map(([x, n]) => ({ valor: x, rotulo: n }))} /><Correr anos={d.anos} k={k} setK={setK} ms={700} /></div>
      <div className="cmp-vinho-corpo">
        <MapaValores valores={valores} cor={(x) => TONS[LIMITES.filter((l) => x >= l).length]} escolhido={c} aoEscolher={setC} rotulo={`Vinho produzido em cada concelho em ${d.anos[k]}`} dica={(_, x) => (x === null ? "Sem vinho declarado" : `${quantas(x)} garrafas em ${d.anos[k]}`)}
          legenda={<ul className="cmp-tons">{TONS.map((t, i) => <li key={t}><i style={{ background: t }} />{i === 0 ? "Menos de 130 mil garrafas" : ["", "Até 1,3 milhões", "Até 5 milhões", "Até 16 milhões", "Mais"][i]}</li>)}</ul>} />
        <div className="cmp-adega">
          <div aria-live="polite"><h3>{nomes[c]}</h3><p className="cmp-grande"><b><Rolo texto={quantas(v)} sempre /></b><span>{v ? <>garrafas em {d.anos[k]}, {pct((v / d.pais[k]) * 100, v / d.pais[k] < 0.01 ? 2 : 1)} do país. É o {num(pos)}.º concelho.</> : <>garrafas em {d.anos[k]}</>}</span></p>
            <ol className="cmp-barras">{topo.slice(0, 7).map(([x, q]) => <li key={x} data-sel={x === c || undefined}><button type="button" onClick={() => setC(x)}>{nomes[x]}</button><i><em style={{ width: `${((q! / topo[0][1]!) * 100).toFixed(1)}%` }} /></i><b>{num((q! * GARRAFAS) / 1e6)} M</b></li>)}</ol></div>
          <figure className="cmp-garrafa"><svg viewBox="0 0 84 220" role="img" aria-label={partes.map(([n, , q]) => `${n}: ${pct((q / soma) * 100)}`).join("; ")}><clipPath id="cmp-g"><path d="M32 4h20v50q18 14 18 40v112q0 10-10 10H24q-10 0-10-10V94q0-26 18-40z" /></clipPath><g clipPath="url(#cmp-g)"><rect width={84} height={220} className="cmp-vidro" />{partes.map(([n, cor, q]) => { const h = (q / soma) * 158; y -= h; return <rect key={n} x={0} y={y} width={84} height={h + 14} fill={cor} />; }).reverse()}</g><path d="M32 4h20v16H32z" fill="#8c1c3f" /><path d="M23 98v70" stroke="#fff" strokeWidth={4} strokeLinecap="round" opacity={0.4} /></svg>
            <figcaption><h3>{quantas(d.pais[u])} de garrafas</h3><p>Produção do país em {d.anos[u]}</p><ul>{partes.map(([n, cor, q]) => <li key={n}><i style={{ background: cor }} />{n}<b>{pct((q / soma) * 100)}</b></li>)}</ul></figcaption></figure>
        </div>
      </div>
    </section>
  );
}
