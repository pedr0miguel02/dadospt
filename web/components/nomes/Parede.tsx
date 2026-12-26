"use client";

/** A parede: os nomes mais dados, cada um com a área à medida dos bebés que o receberam. */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type Contagem, type DadosNomes, escolher, num, pct, type Sexo } from "@/lib/nomes";
import { useLargura } from "@/lib/useLargura";

interface Caixa { x: number; y: number; w: number; h: number }
/** Divide o retângulo em caixas quase quadradas (squarified treemap). */
function dividir(valores: number[], W: number, H: number): Caixa[] {
  const soma = valores.reduce((s, v) => s + v, 0), a = valores.map((v) => (v / soma) * W * H), out: Caixa[] = []; let x = 0, y = 0, w = W, h = H, i = 0;
  const pior = (l: number[], lado: number) => { const s = l.reduce((t, v) => t + v, 0); return Math.max(...l.map((v) => Math.max((lado * lado * v) / (s * s), (s * s) / (lado * lado * v)))); };
  while (i < a.length) {
    const lado = Math.min(w, h); let l = [a[i]], j = i + 1; while (j < a.length && pior([...l, a[j]], lado) <= pior(l, lado)) l = [...l, a[j++]];
    const s = l.reduce((t, v) => t + v, 0), f = s / lado; let p = 0;
    for (const v of l) { const c = v / f; out.push(w >= h ? { x, y: y + p, w: f, h: c } : { x: x + p, y, w: c, h: f }); p += c; }
    if (w >= h) { x += f; w -= f; } else { y += f; h -= f; } i = j;
  }
  return out;
}
const TONS = { f: ["#f2593d", "#f4745b", "#f79079", "#f9ab99", "#fcc9bd", "#fde1da"], m: ["#1764f2", "#3f7ff5", "#6a9cf7", "#93b7fa", "#bcd3fb", "#dce8fe"] };
/** Quanto de cada ano se conhece: a lista toda (2017), os vinte primeiros (até 2023) ou os dez que o IRN já divulgou. */
export function Parede({ ano: completo, listas, totais, topo, recente }: { ano: number; listas: Record<Sexo, Contagem[]>; totais: Record<Sexo, number> } & Pick<DadosNomes, "topo" | "recente">) {
  const anos = useMemo(() => [...Object.keys(topo.f), ...Object.keys(recente)], [topo, recente]), [k, setK] = useState(anos.length - 1), ano = anos[k], r = recente[ano], todo = Number(ano) === completo;
  const [s, setS] = useState<Sexo>("f"), [ref, L] = useLargura<HTMLDivElement>(1160), curto = L < 600, l = useMemo(() => (todo ? listas[s].slice(0, curto ? 26 : 60) : (r?.[s] ?? topo[s][ano])), [todo, listas, s, curto, r, topo, ano]), n = l.length, H = n <= 10 ? (curto ? 480 : 460) : n <= 20 ? (curto ? 580 : 560) : curto ? 620 : 640;
  const caixas = useMemo(() => dividir(l.map((x) => x[1]), L, H), [l, L, H]), soma = l.reduce((t, x) => t + x[1], 0), T = TONS[s];
  return (
    <section className="nom-parede" aria-labelledby="nom-mais">
      <TituloSeccao id="nom-mais" fonte="Instituto dos Registos e do Notariado">Nomes mais registados em {ano}<Info sobre="esta parede"><Ler>A área de cada nome é proporcional ao número de bebés registados nesse ano com esse primeiro nome. O Instituto dos Registos e do Notariado publicou a lista completa apenas de {completo}. De 2018 a 2023 estão disponíveis os vinte primeiros e, a partir de 2024, os dez divulgados à comunicação social no fim de cada ano, ainda provisórios. Escolha um nome para ver os detalhes.</Ler></Info></TituloSeccao>
      <div className="nom-linha"><Seletor legenda="Nomes de" valor={s} onMudar={(v) => setS(v as Sexo)} opcoes={[{ valor: "f", rotulo: "Rapariga" }, { valor: "m", rotulo: "Rapaz" }]} /><p aria-live="polite">{r ? <>Os dez primeiros, com os registos <b>de janeiro a {r.ate} de {ano}</b>.</> : todo ? <>Estes {n} nomes correspondem a <b>{pct((soma / totais[s]) * 100)}</b> {s === "f" ? "das raparigas" : "dos rapazes"} de {ano}.</> : <>Os vinte primeiros de <b>{ano}</b>, com o ano completo.</>}</p></div>
      <Correr anos={anos} k={k} setK={setK} ms={1900} />
      <div ref={ref} className="nom-mosaico" style={{ height: H }}>
        {l.map(([nome, v], i) => { const c = caixas[i], corpo = Math.min(c.h * 0.42, ((c.w - 14) / nome.length) * 1.56, 120), q = Math.min(5, Math.floor((Math.log(l[0][1]) - Math.log(v)) / (Math.log(l[0][1]) - Math.log(l[n - 1][1])) * 5.99)); return (
          <button key={`${s}${nome}`} type="button" onClick={() => escolher(nome)} data-escuro={q < 1 || undefined} data-dica={`${nome}: ${num(v)} bebés em ${ano}${r ? `, até ${r.ate}` : ""}`} style={{ left: c.x, top: c.y, width: c.w, height: c.h, animationDelay: `${Math.min(i, 20) * 14}ms`, "--cor": T[q] } as React.CSSProperties}>
            <span style={{ fontSize: Math.max(8, corpo) }}>{nome}{c.h > corpo * 1.2 + 26 && c.w > 54 && <small>{num(v)}</small>}</span>
          </button>); })}
      </div>
    </section>
  );
}
