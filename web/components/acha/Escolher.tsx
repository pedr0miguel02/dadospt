"use client";

/** Responder a escolher: pôr países por ordem, cinco duelos seguidos, e reconhecer uma linha entre quatro. */
import { useEffect, useMemo, useRef, useState } from "react";

import type { PDuelo, PLinhas, POrdem } from "@/lib/achaTipos";
import { numero } from "@/lib/formato";

import { baralhar, com, limitar, type Props } from "./comum";

type Item = [string, number];

/** Portugal e mais quatro, com distância bastante entre eles para a ordem não ser ao acaso. */
function cinco(l: Item[]): Item[] {
  const pt = l.find((x) => x[0] === "Portugal"), resto = l.filter((x) => x !== pt), v = l.map((x) => x[1]), amplo = Math.max(...v) - Math.min(...v) || 1;
  let melhor: Item[] = [], folga = -1;
  for (let t = 0; t < 80 && folga < 0.07; t++) { const c = [...(pt ? [pt] : []), ...baralhar(resto)].slice(0, 5), o = c.map((x) => x[1]).sort((a, b) => a - b), g = Math.min(...o.slice(1).map((x, i) => (x - o[i]) / amplo)); if (g > folga) { folga = g; melhor = c; } }
  return melhor;
}
export function Ordem({ p, r, dar }: Props<POrdem>) {
  const [itens] = useState(() => cinco(p.itens)), certa = useMemo(() => [...itens].sort((a, b) => b[1] - a[1]).map((x) => x[0]), [itens]), [ordem, setOrdem] = useState<string[]>(() => { let o = baralhar(itens.map((x) => x[0])); if (o.join() === certa.join()) o = [...o].reverse(); return o; }), [pega, setPega] = useState<{ nome: string; y0: number; dy: number } | null>(null), [mexeu, setMexeu] = useState(false), lista = useRef<HTMLOListElement>(null), max = Math.max(...itens.map((x) => Math.abs(x[1]))), vista = r ? certa : ordem;
  const alt = () => (lista.current?.clientHeight ?? 340) / itens.length;
  const trocar = (nome: string, para: number) => setOrdem((o) => { const n = o.filter((x) => x !== nome); n.splice(limitar(para, 0, o.length - 1), 0, nome); return n; });
  const mover = (e: React.PointerEvent) => { if (!pega) return; const H = alt(), i = ordem.indexOf(pega.nome); let dy = e.clientY - pega.y0, y0 = pega.y0; const salto = Math.round(dy / H); if (salto && i + salto >= 0 && i + salto < ordem.length) { trocar(pega.nome, i + salto); y0 += salto * H; dy -= salto * H; } setPega({ ...pega, y0, dy }); };
  const confirmar = () => { let bons = 0; for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) if (certa.indexOf(ordem[i]) < certa.indexOf(ordem[j])) bons++; dar({ pontos: bons * 10, disse: ordem.join(", "), era: certa.join(", ") }); };
  return (
    <div className="aq-ordem">
      <small>{p.topo}</small>
      <ol ref={lista} onPointerMove={mover} onPointerUp={() => setPega(null)} onPointerCancel={() => setPega(null)}>
        {itens.map(([nome, v]) => { const i = vista.indexOf(nome), solto = pega?.nome === nome, posto = ordem.indexOf(nome); return (
          <li key={nome} style={{ transform: `translateY(calc(${i * 100}% + ${solto ? pega.dy : 0}px))` }} data-pega={solto ? "" : undefined} data-certo={r ? (posto === i ? "sim" : "nao") : undefined}>
            <div onPointerDown={(e) => { if (r) return; e.preventDefault(); lista.current!.setPointerCapture(e.pointerId); setPega({ nome, y0: e.clientY, dy: 0 }); setMexeu(true); }}>
              <i style={{ width: r ? `${(Math.abs(v) / max) * 100}%` : 0 }} /><b>{nome}</b>
              {r ? <span>{com(v, p.casas, p.sufixo)}{posto !== i && <small>pôs em {posto + 1}.º</small>}</span> : <span className="aq-setas"><button type="button" aria-label={`Subir ${nome}`} disabled={i === 0} onPointerDown={(e) => e.stopPropagation()} onClick={() => { trocar(nome, i - 1); setMexeu(true); }}>↑</button><button type="button" aria-label={`Descer ${nome}`} disabled={i === 4} onPointerDown={(e) => e.stopPropagation()} onClick={() => { trocar(nome, i + 1); setMexeu(true); }}>↓</button></span>}
            </div>
          </li>
        ); })}
      </ol>
      <small>{p.fundo}</small>
      {!r && <button type="button" className="aq-botao" onClick={confirmar}>{mexeu ? "É esta a ordem" : "Está bem assim"}</button>}
    </div>
  );
}

/** Cinco pares com diferença à vista; se Portugal estiver na lista, entra no primeiro. */
function pares(l: Item[]): [Item, Item][] {
  const o: [Item, Item][] = [], usados = new Set<string>(), longe = (a: Item, b: Item) => Math.abs(a[1] - b[1]) / Math.max(Math.abs(a[1]), Math.abs(b[1]), 1e-9) > 0.12;
  for (const a of [...l.filter((x) => x[0] === "Portugal"), ...baralhar(l)]) {
    if (o.length === 5) break; if (usados.has(a[0])) continue;
    const b = baralhar(l).find((x) => x[0] !== a[0] && !usados.has(x[0]) && longe(a, x)); if (!b) continue;
    usados.add(a[0]); usados.add(b[0]); o.push(Math.random() < 0.5 ? [a, b] : [b, a]);
  }
  return o;
}
export function Duelo({ p, r, dar }: Props<PDuelo>) {
  const [ps] = useState(() => pares(p.itens)), [i, setI] = useState(0), [e, setE] = useState<number[]>([]), espera = useRef<ReturnType<typeof setTimeout>>(undefined), ganha = (k: number) => (ps[k][0][1] > ps[k][1][1] ? 0 : 1), escolhido = e[i], par = ps[Math.min(i, ps.length - 1)];
  useEffect(() => () => clearTimeout(espera.current), []);
  const escolher = (k: number) => { if (escolhido !== undefined || r) return; const n = [...e, k]; setE(n); espera.current = setTimeout(() => { if (i + 1 < ps.length) setI(i + 1); else { const bons = n.filter((x, j) => x === ganha(j)).length; dar({ pontos: (bons / ps.length) * 100, disse: `Acertou em ${bons} de ${ps.length}.`, era: "" }); } }, 1500); };
  if (r) return <ol className="aq-duelos">{ps.map((q, k) => { const g = ganha(k); return <li key={k} data-certo={e[k] === g ? "sim" : "nao"}>{[0, 1].map((z) => <span key={z} data-ganha={z === g ? "" : undefined}><b>{q[z][0]}</b>{com(q[z][1], p.casas, p.sufixo)}</span>)}</li>; })}</ol>;
  const max = Math.max(par[0][1], par[1][1]);
  return (
    <div className="aq-duelo" key={i}>
      <ol aria-label="Duelos">{ps.map((_, k) => <li key={k} data-certo={e[k] === undefined ? undefined : e[k] === ganha(k) ? "sim" : "nao"} data-atual={k === i ? "" : undefined} />)}</ol>
      <div>
        {[0, 1].map((k) => { const [nome, v] = par[k], visto = escolhido !== undefined; return (
          <button key={k} type="button" onClick={() => escolher(k)} disabled={visto} data-escolhido={escolhido === k ? "" : undefined} data-ganha={visto ? (ganha(i) === k ? "sim" : "nao") : undefined}>
            <i style={{ height: visto ? `${Math.max(4, (v / max) * 100)}%` : 0 }} />
            <b>{nome}</b><span>{visto ? com(v, p.casas, p.sufixo) : " "}</span>
          </button>
        ); })}
      </div>
    </div>
  );
}

export function Linhas({ p, r, dar, outras }: Props<PLinhas> & { outras: PLinhas[] }) {
  const [quatro] = useState(() => baralhar([p, ...baralhar(outras.filter((x) => x.id !== p.id)).slice(0, 3)])), [e, setE] = useState<string | null>(null);
  const traco = (l: [number, number][]) => { const xs = l.map((q) => q[0]), v = l.map((q) => q[1]), a = Math.min(...xs), b = Math.max(...xs), m = Math.min(...v), n = Math.max(...v); return l.map(([x, y], i) => `${i ? "L" : "M"}${(((x - a) / (b - a)) * 184 + 8).toFixed(1)} ${(92 - ((y - m) / (n - m || 1)) * 80).toFixed(1)}`).join(""); };
  return (
    <div className="aq-linhas">
      {quatro.map((q, i) => { const d = traco(q.pontos), fim = q.pontos[q.pontos.length - 1]; return (
        <button key={q.id} type="button" aria-label={`Linha ${i + 1}${r ? `: ${q.nome}` : ""}`} disabled={!!r} data-certo={r ? (q.id === p.id ? "sim" : q.id === e ? "nao" : "outra") : undefined} onClick={() => { setE(q.id); dar({ pontos: q.id === p.id ? 100 : 0, disse: q.nome, era: p.nome }); }}>
          <svg viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true"><path className="area" d={`${d}V100H8Z`} /><path className="traco" d={d} pathLength={1} vectorEffect="non-scaling-stroke" /></svg>
          <span>{r ? <b>{q.nome}</b> : <><small>{q.pontos[0][0]}</small><small>{fim[0]}</small></>}</span>
        </button>
      ); })}
    </div>
  );
}
