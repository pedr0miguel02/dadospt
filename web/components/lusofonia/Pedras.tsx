"use client";

/** Os nove países em filas de pedras de calçada: pretas as do país escolhido, brancas as dos outros. Anda‑se no tempo e as filas crescem e trocam de lugar. */
import { useEffect, useMemo, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { Info } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { LUSOS, ORDEM, type Luso, type MedidaLuso } from "@/lib/lusofoniaTipos";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

/** O valor de uma pedra, para que a fila mais comprida caiba: 1, 2 ou 5 vezes uma potência de dez. */
function porPedra(maximo: number, cabem: number, minimo: number): number {
  for (let e = Math.floor(Math.log10(minimo)); ; e++) for (const k of [1, 2, 2.5, 5]) { const v = k * 10 ** e; if (v >= minimo * 0.999 && maximo / v <= cabem) return Math.round(v * 1000) / 1000; }
}

export function Pedras({ medidas, escolhido, aoEscolher, fonte }: { medidas: MedidaLuso[]; escolhido: Luso; aoEscolher: (c: Luso) => void; fonte: React.ReactNode }) {
  const [q, setQ] = useState(0), m = medidas[q], fim = m.anos.length - 1, [ano, setAno] = useState(m.anos[fim]), [anda, setAnda] = useState(false), [ref, W] = useLargura<HTMLDivElement>(1160), [caixa, visto] = useVisto<HTMLDivElement>(0.15);
  const k = Math.max(0, m.anos.indexOf(ano) < 0 ? fim : m.anos.indexOf(ano)), largo = W >= 700, lado = largo ? 14 : 10.5, passo = lado + (largo ? 2 : 1.6), nomeW = largo ? 216 : 0, valorW = largo ? 92 : 64, cabem = Math.floor((W - nomeW - valorW) / passo);
  useEffect(() => { if (!anda) return; const t = setInterval(() => setAno((a) => { const i = m.anos.indexOf(a); if (i >= fim) { setAnda(false); return a; } return m.anos[i + 1]; }), 230); return () => clearInterval(t); }, [anda, m, fim]);
  const maximo = useMemo(() => Math.max(...ORDEM.flatMap((c) => m.v[c].filter((x): x is number => x !== null))), [m]), cada = porPedra(maximo, cabem, m.passo), alta = largo ? 48 : 60;
  const fila = [...ORDEM].sort((a, b) => (m.v[b][k] ?? -1) - (m.v[a][k] ?? -1)), texto = (v: number | null) => (v === null ? "sem dado" : v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: v < 100 ? m.casas : 0, maximumFractionDigits: v < 1 ? 2 : m.casas }));
  const semente = (i: number, j: number) => (((i * 73 + j * 151) % 17) - 8) * 0.55;
  return (
    <section className="lu-pedras" aria-labelledby="lu-pedras" ref={ref}>
      <TituloSeccao id="lu-pedras" ler={<>Cada linha é um país e o número de pedras é proporcional ao valor. O valor de cada pedra está indicado por cima e depende do indicador. O país escolhido está a preto.</>}>Comparação dos nove países</TituloSeccao>
      <div className="lu-medidas" role="radiogroup" aria-label="Medida" data-sem-imagem="">{medidas.map((x, i) => <button key={x.id} type="button" role="radio" aria-checked={i === q} onClick={() => { setQ(i); setAnda(false); if (!x.anos.includes(ano)) setAno(x.anos.at(-1)!); }}>{x.nome}</button>)}</div>
      <p className="lu-que"><b>{m.nome}</b> em {m.anos[k]}, em {m.unidade}. Cada pedra vale {cada.toLocaleString("pt-PT", { useGrouping: "always" })} {m.pedra}.<Info sobre={m.nome.toLowerCase()}>{m.sobre}</Info></p>
      <div className="lu-filas" data-estreito={largo ? undefined : ""} ref={caixa} data-visto={visto ? "" : undefined} style={{ height: alta * 9 }}>
        {ORDEM.map((c, i) => { const v = m.v[c][k], n = v === null ? 0 : v / cada, p = fila.indexOf(c); return (
          <button key={c} type="button" className="lu-fila" aria-pressed={c === escolhido} aria-label={`${LUSOS[c].nome}: ${texto(v)} ${m.unidade}`} onClick={() => aoEscolher(c)} style={{ height: alta, transform: `translateY(${p * alta}px)` }}>
            <span className="lu-nome"><BandeiraPais pais={c} largura={largo ? 30 : 22} redonda />{LUSOS[c].nome}</span>
            <svg width={cabem * passo + 4} height={lado + 8} viewBox={`0 -4 ${cabem * passo + 4} ${lado + 8}`} aria-hidden="true">{Array.from({ length: Math.min(cabem, Math.ceil(n)) }, (_, j) => { const parte = Math.min(1, n - j); return <rect key={j} x={j * passo + 1} y={0} width={Math.max(1.2, lado * parte)} height={lado} rx={1.8} transform={`rotate(${semente(i, j)} ${j * passo + 1 + lado / 2} ${lado / 2})`} style={{ "--d": `${Math.min(700, j * 9)}ms` } as React.CSSProperties} />; })}</svg>
            <b>{texto(v)}</b>
          </button>); })}
      </div>
      <div className="lu-tempo" data-sem-imagem=""><button type="button" onClick={() => { if (anda) { setAnda(false); return; } if (k >= fim) setAno(m.anos[0]); setAnda(true); }} aria-label={anda ? "Parar" : `Ver de ${m.anos[0]} até ${m.anos[fim]}`}><svg viewBox="0 0 24 24" aria-hidden="true">{anda ? <path d="M7 5h4v14H7zM13 5h4v14h-4z" /> : <path d="M8 5v14l11-7z" />}</svg></button>
        <label style={{ "--p": k / fim } as React.CSSProperties}><span className="sr-only">Ano</span><input type="range" min={0} max={fim} value={k} aria-valuetext={m.anos[k]} onChange={(e) => { setAnda(false); setAno(m.anos[+e.target.value]); }} /></label><output>{m.anos[k]}</output></div>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
