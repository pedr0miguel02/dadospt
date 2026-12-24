"use client";

/** A parede: os nomes mais dados, cada um com a área à medida dos bebés que o receberam. */
import { useMemo, useState } from "react";

import { Info } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type Contagem, escolher, num, pct, type Sexo } from "@/lib/nomes";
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
export function Parede({ ano, listas, totais }: { ano: number; listas: Record<Sexo, Contagem[]>; totais: Record<Sexo, number> }) {
  const [s, setS] = useState<Sexo>("f"), [ref, L] = useLargura<HTMLDivElement>(1160), n = L < 600 ? 26 : 60, H = L < 600 ? 620 : 640, l = listas[s].slice(0, n), caixas = useMemo(() => dividir(listas[s].slice(0, n).map((x) => x[1]), L, H), [listas, s, n, L, H]), soma = l.reduce((t, x) => t + x[1], 0), T = TONS[s];
  return (
    <section className="nom-parede" aria-labelledby="nom-mais">
      <TituloSeccao id="nom-mais">Os mais escolhidos<Info sobre="esta parede">A área de cada nome é proporcional ao número de bebés registados em {ano} com esse primeiro nome. Estão os {n} mais dados. Carregue num para o ver na pulseira.</Info></TituloSeccao>
      <div className="nom-linha"><Seletor legenda="Nomes de" valor={s} onMudar={(v) => setS(v as Sexo)} opcoes={[{ valor: "f", rotulo: "Rapariga" }, { valor: "m", rotulo: "Rapaz" }]} /><p>Estes {n} nomes chegam para {pct((soma / totais[s]) * 100)} {s === "f" ? "das raparigas" : "dos rapazes"}.</p></div>
      <div ref={ref} className="nom-mosaico" style={{ height: H }}>
        {l.map(([nome, v], i) => { const c = caixas[i], corpo = Math.min(c.h * 0.42, ((c.w - 14) / nome.length) * 1.56, 120), k = Math.min(5, Math.floor((Math.log(l[0][1]) - Math.log(v)) / (Math.log(l[0][1]) - Math.log(l[l.length - 1][1])) * 5.99)); return (
          <button key={`${s}${nome}`} type="button" onClick={() => escolher(nome)} data-escuro={k < 1 || undefined} data-dica={`${nome}: ${num(v)} bebés`} style={{ left: c.x, top: c.y, width: c.w, height: c.h, animationDelay: `${i * 14}ms`, "--cor": T[k] } as React.CSSProperties}>
            <span style={{ fontSize: Math.max(8, corpo) }}>{nome}{c.h > corpo * 1.2 + 26 && c.w > 54 && <small>{num(v)}</small>}</span>
          </button>); })}
      </div>
    </section>
  );
}
