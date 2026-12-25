"use client";

/**
 * Um mergulho até ao ponto mais fundo. O chão do desenho é a curva hipsométrica: da esquerda para a direita está todo o fundo do mar português,
 * do mais raso ao mais fundo, por isso a largura do que fica à direita do submarino é a parte do mar que está ainda mais abaixo.
 */
import { useEffect, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosMar, num, type Parte, PARTES } from "@/lib/mar";
import { useLargura } from "@/lib/useLargura";

const FUNDO = 6000;
const entre = (a: number[], p: number) => { const i = Math.min(a.length - 2, Math.floor(p / 100)), t = p / 100 - i; return a[i] + (a[i + 1] - a[i]) * t; };

export function Mergulho({ d, marcos }: { d: DadosMar; /** [nome, profundidade] */ marcos: [string, number][] }) {
  const [ref, L] = useLargura<HTMLDivElement>(1200), [p, setP] = useState(0), [parte, setParte] = useState<Parte | "tudo">("tudo"), anda = useRef(0), alvo = useRef(0), visto = useRef(false), arrasta = useRef(false);
  const estreito = L < 700, H = estreito ? 560 : 640, topo = 40, base = H - 22, Y = (v: number) => topo + (v / FUNDO) * (base - topo);
  const v = parte === "tudo" ? d.abaixo : d.partes[parte].abaixo, max = parte === "tudo" ? Math.max(...PARTES.map((x) => d.partes[x.k].max)) : d.partes[parte].max, abaixo = Math.max(0, entre(v, Math.min(p, 5999)));
  const X = (perc: number) => L * (1 - perc / 100), chao = v.map((a, i) => `${X(a).toFixed(1)} ${Y(i * 100).toFixed(1)}`).join("L");
  const ir = (ate: number, ms = 5200) => {
    cancelAnimationFrame(anda.current); alvo.current = ate;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setP(ate); return; }
    const de = p, t0 = performance.now(), passo = (t: number) => { const k = Math.min(1, (t - t0) / ms), s = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2; setP(de + (ate - de) * s); if (k < 1) anda.current = requestAnimationFrame(passo); };
    anda.current = requestAnimationFrame(passo);
  };
  // Desce sozinho até à profundidade média, da primeira vez que se vê
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting && !visto.current) { visto.current = true; ir(3300, 4200); } }, { threshold: 0.45 });
    o.observe(el); return () => { o.disconnect(); cancelAnimationFrame(anda.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const noEcra = (e: React.PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); cancelAnimationFrame(anda.current); setP(Math.max(0, Math.min(max, ((e.clientY - r.top - topo) / (base - topo)) * FUNDO))); };
  const luz = Math.max(0, 1 - p / 900), ts = estreito ? 0.72 : 1;
  // O submarino desce em água aberta, virado para a encosta; só no fim, onde a água acaba, se encosta à direita
  const sx = Math.min(L - 52 * ts, Math.max(L * (estreito ? 0.84 : 0.78), X(abaixo) + 74 * ts)), visiveis = marcos.filter(([, m]) => m <= max && (!estreito || m < 4000));
  return (
    <section className="oce-seccao" aria-labelledby="oce-mergulho">
      <TituloSeccao id="oce-mergulho" fonte="Instituto Hidrográfico e DGRM">Um mergulho até ao fundo<Info sobre="este desenho"><Ler>O chão mostra todo o fundo do mar português, arrumado do mais raso, à esquerda, para o mais fundo, à direita. Se metade do desenho tem o chão abaixo de uma certa profundidade, metade do mar é mais fundo do que isso. As profundidades são as do modelo do Instituto Hidrográfico. A pressão aumenta perto de uma atmosfera a cada dez metros.</Ler></Info></TituloSeccao>
      <div className="oce-mergulho-topo"><p>Arraste o submarino para baixo e para cima.</p><Seletor legenda="Mar" valor={parte} onMudar={(x) => { setParte(x as Parte | "tudo"); }} opcoes={[{ valor: "tudo", rotulo: "Todo" }, ...PARTES.map((x) => ({ valor: x.k, rotulo: x.nome }))]} /></div>
      <div className="oce-coluna" ref={ref} style={{ height: H }} data-sem-gesto
        onPointerDown={(e) => { arrasta.current = true; e.currentTarget.setPointerCapture(e.pointerId); noEcra(e); }} onPointerMove={(e) => { if (arrasta.current) noEcra(e); }} onPointerUp={() => { arrasta.current = false; }} onPointerCancel={() => { arrasta.current = false; }}>
        <svg width={L} height={H} aria-hidden="true">
          <defs>
            <linearGradient id="oce-agua" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7fdcf0" /><stop offset="0.05" stopColor="#2fa4e8" /><stop offset="0.2" stopColor="#1a62cc" /><stop offset="0.45" stopColor="#123a92" /><stop offset="0.75" stopColor="#0a1f57" /><stop offset="1" stopColor="#050d2c" /></linearGradient>
            <linearGradient id="oce-feixe" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ffe9a3" stopOpacity="0.75" /><stop offset="1" stopColor="#ffe9a3" stopOpacity="0" /></linearGradient>
          </defs>
          <rect y={topo - 14} width={L} height={H - topo + 14} fill="url(#oce-agua)" />
          <path d={`M0 ${topo - 14}${Array.from({ length: Math.ceil(L / 40) }, (_, i) => `q10 -9 20 0t20 0`).join("")}V0H0Z`} fill="var(--pedra)" />
          {[1000, 2000, 3000, 4000, 5000].map((m) => <g key={m} className="oce-nivel"><line x1={0} x2={L} y1={Y(m)} y2={Y(m)} /></g>)}
          <path d={`M0 ${topo - 20}L${chao}L${L} ${H}L0 ${H}Z`} className="oce-chao" /><path d={`M0 ${topo}L${chao}`} className="oce-chao-linha" />
          {p > 60 && <path d={`M${X(abaixo)} ${Y(p)}L${chao.split("L").filter((q) => Number(q.split(" ")[1]) > Y(p)).join("L")}L${L} ${Y(p)}Z`} className="oce-abaixo" />}
          <line x1={X(abaixo)} x2={L} y1={Y(p)} y2={Y(p)} className="oce-regua" />
          {visiveis.map(([n, m]) => { const x = X(entre(v, m)), dir = x < L * 0.6; return <g key={n} className="oce-marco" data-passou={p >= m ? "" : undefined} transform={`translate(${Math.max(6, x).toFixed(1)} ${Y(m).toFixed(1)})`}><circle r="4" /><text x={dir ? 12 : -12} y="4.5" textAnchor={dir ? "start" : "end"}>{n}, <tspan>{num(m)} m</tspan></text></g>; })}
          <g className="oce-sub" transform={`translate(${sx} ${Y(p)}) scale(${-ts} ${ts})`}>
            <path d="M48 0L330 -56V56Z" fill="url(#oce-feixe)" opacity={0.25 + 0.6 * (1 - luz)} />
            <path d="M-46-9l-12-10v38l12-10z" fill="#d99a08" /><rect x="-10" y="-36" width="26" height="20" rx="7" fill="#d99a08" /><path d="M4-36v-12h12" fill="none" stroke="#d99a08" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            <ellipse rx="48" ry="23" fill="#ffc72e" /><path d="M-40 11a48 23 0 0 0 80 0z" fill="#eea81b" /><circle cx="24" cy="-2" r="12" fill="#0b2257" /><circle cx="24" cy="-2" r="8" fill="#a9e6ff" /><circle cx="-4" cy="-2" r="7" fill="#0b2257" /><circle cx="-4" cy="-2" r="4.4" fill="#a9e6ff" /><circle cx="-24" cy="-2" r="5" fill="#0b2257" /><circle cx="-24" cy="-2" r="3" fill="#a9e6ff" />
          </g>
        </svg>
        <div className="oce-painel">
          <p className="oce-profundidade"><b>{num(p)}</b> m</p>
          <p><b>{num(abaixo, abaixo > 0 && abaixo < 1 ? 1 : 0)} %</b> do mar é ainda mais fundo</p>
          <p><b>{num(1 + p / 10)}</b> vezes a pressão à superfície</p>
        </div>
        <input type="range" min={0} max={max} step={10} value={Math.round(p)} onChange={(e) => { cancelAnimationFrame(anda.current); setP(Number(e.target.value)); }} aria-label="Profundidade em metros" className="oce-escondido" />
      </div>
      <div className="oce-botoes" data-sem-imagem>{([["À superfície", 0], ["Onde a luz acaba", 1000], ["Profundidade média", parte === "tudo" ? Math.round(PARTES.reduce((s, x) => s + d.partes[x.k].media * d.partes[x.k].km2, 0) / PARTES.reduce((s, x) => s + d.partes[x.k].km2, 0)) : d.partes[parte].media], ["Ponto mais fundo", max]] as [string, number][]).map(([n, m]) => <button key={n} type="button" onClick={() => ir(m, 1400)}>{n}</button>)}</div>
    </section>
  );
}
