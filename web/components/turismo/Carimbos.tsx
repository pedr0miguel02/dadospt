"use client";

/** Para onde viajam os portugueses: um passaporte com um carimbo por país, tanto maior quantas mais viagens. */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { num } from "@/lib/turismo";

const TINTAS = ["#1557dd", "#c43f22", "#0a6257", "#6b3fb0", "#0b2257", "#a05a00"];
/** Lugares nas duas páginas (420 × 300 cada), do maior para o mais pequeno. */
const POSTOS: [number, number, number][] = [[128, 142, -8], [560, 112, 6], [742, 206, -11], [318, 86, 9], [316, 226, -6], [618, 238, 12], [770, 70, 4], [66, 262, 8], [212, 262, -12], [492, 244, 5], [488, 44, -7], [662, 42, -4]];
function Forma({ i, r }: { i: number; r: number }) {
  const f = i % 5;
  if (f === 0) return <><circle r={r} /><circle r={r * 0.84} strokeWidth={1.4} /></>;
  if (f === 1) return <><rect x={-r * 1.18} y={-r * 0.74} width={r * 2.36} height={r * 1.48} rx={r * 0.16} /><rect x={-r * 1.08} y={-r * 0.63} width={r * 2.16} height={r * 1.26} rx={r * 0.1} strokeWidth={1.4} /></>;
  if (f === 2) return <><path d={`M0 ${-r}L${r} ${-r * 0.5}V${r * 0.5}L0 ${r}L${-r} ${r * 0.5}V${-r * 0.5}Z`} /><path strokeWidth={1.4} d={`M0 ${-r * 0.85}L${r * 0.86} ${-r * 0.42}V${r * 0.42}L0 ${r * 0.85}L${-r * 0.86} ${r * 0.42}V${-r * 0.42}Z`} /></>;
  if (f === 3) return <><ellipse rx={r * 1.22} ry={r * 0.76} /><ellipse rx={r * 1.1} ry={r * 0.64} strokeWidth={1.4} /></>;
  return <><path d={`M${-r * 0.62} ${-r * 0.8}H${r * 0.62}L${r * 1.14} 0L${r * 0.62} ${r * 0.8}H${-r * 0.62}L${-r * 1.14} 0Z`} /></>;
}
export function Carimbos({ anos, dentro, fora, destinos }: { anos: number[]; dentro: number[]; fora: number[]; destinos: { c: string; n: string; v: (number | null)[] }[] }) {
  const [k, setK] = useState(anos.length - 1), maior = useMemo(() => Math.max(...destinos.flatMap((d) => d.v.map((v) => v ?? 0))), [destinos]), l = destinos.filter((d) => d.v[k]).sort((a, b) => b.v[k]! - a.v[k]!).slice(0, 12), total = dentro[k] + fora[k];
  const pagina = (x: number) => <g transform={`translate(${x} 0)`}><rect width={418} height={310} rx={14} fill="#fbf6ea" />{Array.from({ length: 13 }, (_, i) => <path key={i} d={`M0 ${20 + i * 23}C70 ${-6 + i * 23} 140 ${48 + i * 23} 209 ${20 + i * 23}S348 ${-6 + i * 23} 418 ${20 + i * 23}`} stroke="#d9c99f" strokeWidth={0.9} fill="none" opacity={0.7} />)}</g>;
  return (
    <section className="tur-carimbos" aria-labelledby="tur-destinos">
      <TituloSeccao id="tur-destinos" fonte="Eurostat">Viagens dos residentes ao estrangeiro<Info sobre="estas viagens"><Ler>Cada carimbo é um país de destino e a área é proporcional ao número de viagens nesse ano.</Ler>Viagens ao estrangeiro com pelo menos uma dormida, feitas por residentes em Portugal, por qualquer motivo, segundo o inquérito do INE publicado no Eurostat. Os valores resultam de uma amostra: nos países com poucas viagens são menos precisos.</Info></TituloSeccao>
      <p className="tur-total" aria-live="polite"><b><Rolo texto={num(fora[k] / 1e6, 1)} sempre /></b><span>milhões de viagens ao estrangeiro em {anos[k]}. As viagens dentro do país foram {num(dentro[k] / 1e6, 1)} milhões, {num((dentro[k] / total) * 100)}&nbsp;% de todas</span></p>
      <Correr anos={anos} k={k} setK={setK} ms={1300} />
      <div className="tur-passaporte" tabIndex={0} role="group" aria-label="Viagens por país (desliza na horizontal)"><svg viewBox="-12 -12 866 334" role="img" aria-label={l.map((d) => `${d.n}: ${num(d.v[k]!)} viagens`).join("; ")}>
        <rect x={-12} y={-12} width={866} height={334} rx={24} fill="#7d1f0c" />{pagina(0)}{pagina(424)}<path d="M421 0V310" stroke="#c9b683" strokeWidth={2} />
        {l.map((d, i) => { const v = d.v[k]!, r = Math.max(27, Math.min(96, 24 + Math.sqrt(v / maior) * 74)) * (i === 0 ? 1.02 : 0.94), [x, y, a] = POSTOS[i], cor = TINTAS[i % 6], nome = d.n.toUpperCase(), corpo = Math.min(r * 0.36, (r * [1.5, 2.05, 1.6, 2, 1.9][i % 5]) / nome.length * 1.32); return (
          <g key={`${anos[k]}${d.c}`} transform={`translate(${x} ${y}) rotate(${a})`} data-dica={`${d.n}: ${num(v)} viagens em ${anos[k]}`}><g className="tur-carimbo" style={{ animationDelay: `${i * 70}ms` }} fill="none" stroke={cor} strokeWidth={3} color={cor}><Forma i={i} r={r} /><g stroke="none" fill={cor} textAnchor="middle"><text y={-r * 0.12} fontSize={corpo.toFixed(1)} fontWeight={760}>{nome}</text><text y={r * 0.24} fontSize={(r * 0.25).toFixed(1)} fontWeight={640}>{v >= 1e6 ? `${num(v / 1e6, 1)} M` : `${num(v / 1000)} mil`}</text><text y={r * 0.5} fontSize={Math.max(7, r * 0.15).toFixed(1)}>{anos[k]}</text></g></g></g>); })}
      </svg></div>
      <ol className="tur-destinos">{l.map((d) => <li key={d.c}><span>{d.n}</span><b>{num(d.v[k]! / 1000)} mil</b></li>)}</ol>
    </section>
  );
}
