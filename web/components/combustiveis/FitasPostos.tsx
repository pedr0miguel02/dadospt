"use client";

/**
 * Cada posto é um ponto: uma fita por distrito (ou por marca), do mais barato, à esquerda, ao mais caro. O traço está no posto
 * do meio. Os pontos sobem e descem um pouco só para não taparem os vizinhos.
 */
import { useEffect, useMemo, useRef, useState } from "react";

import { Seletor } from "@/components/Seletor";
import type { Posto } from "@/lib/combustiveis";
import { numero } from "@/lib/formato";
import { useLargura } from "@/lib/useLargura";

const NOMES: Record<string, string> = { "01": "Aveiro", "02": "Beja", "03": "Braga", "04": "Bragança", "05": "Castelo Branco", "06": "Coimbra", "07": "Évora", "08": "Faro", "09": "Guarda", 10: "Leiria", 11: "Lisboa", 12: "Portalegre", 13: "Porto", 14: "Santarém", 15: "Setúbal", 16: "Viana do Castelo", 17: "Vila Real", 18: "Viseu" };
const e3 = (v: number) => `${numero(v, 3)} €`;

export function FitasPostos({ postos, comb, nomeComb, classe }: { postos: Posto[]; comb: string; nomeComb: string; classe: (v: number) => number }) {
  const [por, setPor] = useState<"distrito" | "marca">("distrito");
  const [caixa, L] = useLargura<HTMLDivElement>(1000);
  const tela = useRef<HTMLCanvasElement>(null);
  const [sobre, setSobre] = useState<{ p: Posto; x: number; y: number } | null>(null);
  const { grupos, x0, x1 } = useMemo(() => {
    const m = new Map<string, Posto[]>();
    for (const p of postos) { const g = por === "distrito" ? NOMES[p.c.slice(0, 2)] : p.m; if (g) m.set(g, [...(m.get(g) ?? []), p]); }
    const v = postos.map((p) => p.p[comb][0]).sort((a, b) => a - b);
    const grupos = [...m].filter(([, x]) => x.length >= (por === "marca" ? 25 : 1)).map(([nome, x]) => {
      const o = x.sort((a, b) => a.p[comb][0] - b.p[comb][0]);
      return { nome, postos: o, meio: o[Math.floor(o.length / 2)].p[comb][0] };
    }).sort((a, b) => a.meio - b.meio || a.nome.localeCompare(b.nome, "pt"));
    return { grupos, x0: v[Math.floor(v.length * 0.005)] ?? 0, x1: v[Math.ceil(v.length * 0.995) - 1] ?? 1 };
  }, [postos, comb, por]);
  const E = L < 620 ? 104 : 168, D = L < 620 ? 8 : 92, F = L < 620 ? 28 : 32;
  const H = grupos.length * F + 26;
  const x = (v: number) => E + 8 + ((Math.max(x0, Math.min(x1, v)) - x0) / Math.max(x1 - x0, 0.001)) * (L - E - D - 16);
  const pontos = useMemo(() => grupos.flatMap((g, i) => g.postos.map((p) => ({ p, x: x(p.p[comb][0]), y: i * F + F / 2 + (((p.id * 9301 + 49297) % 233280) / 233280 - 0.5) * F * 0.62 }))), [grupos, L, comb]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const c = tela.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const desenhar = () => {
      const k = Math.max(window.devicePixelRatio || 1, 2);
      c.width = L * k; c.height = grupos.length * F * k;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      const s = getComputedStyle(c);
      const cores = [0, 1, 2, 3, 4].map((i) => s.getPropertyValue(`--cb-${i}`).trim() || "#888");
      ctx.globalAlpha = 0.72;
      for (const q of pontos) { ctx.fillStyle = cores[classe(q.p.p[comb][0])]; ctx.beginPath(); ctx.arc(q.x, q.y, 2.6, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = s.getPropertyValue("--tinta").trim() || "#000"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
      grupos.forEach((g, i) => { ctx.beginPath(); ctx.moveTo(x(g.meio), i * F + 5); ctx.lineTo(x(g.meio), i * F + F - 5); ctx.stroke(); });
    };
    desenhar();
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const o = new MutationObserver(desenhar);
    o.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    mq.addEventListener("change", desenhar);
    return () => { o.disconnect(); mq.removeEventListener("change", desenhar); };
  }, [pontos, grupos, L, comb, classe]); // eslint-disable-line react-hooks/exhaustive-deps
  const passo = [0.01, 0.02, 0.05, 0.1, 0.2].find((p) => ((x1 - x0) / p) * 52 < L - E - D) ?? 0.5;
  const marcas = Array.from({ length: Math.floor(x1 / passo) - Math.ceil(x0 / passo) + 1 }, (_, i) => (Math.ceil(x0 / passo) + i) * passo);
  return (
    <div className="fp" ref={caixa}>
      <div className="fp-topo">
        <Seletor legenda="Por" valor={por} opcoes={[{ valor: "distrito", rotulo: "Distrito" }, { valor: "marca", rotulo: "Marca" }]} onMudar={(v) => { setPor(v as "distrito" | "marca"); setSobre(null); }} />
        <p className="mc-quadro" aria-live="polite">{sobre ? <><b>{sobre.p.n}</b><span>{e3(sobre.p.p[comb][0])}, {sobre.p.mun}</span></> : <span>Cada ponto é um posto com {nomeComb.toLowerCase()}. O traço é a mediana: metade dos postos tem um preço mais baixo e metade um preço mais alto.</span>}</p>
      </div>
      <div className="fp-campo" style={{ height: H }}
        onPointerMove={(ev) => {
          const r = ev.currentTarget.getBoundingClientRect(); const [px, py] = [ev.clientX - r.left, ev.clientY - r.top];
          let melhor: (typeof pontos)[number] | null = null, d2 = 160;
          for (const q of pontos) { const d = (q.x - px) ** 2 + (q.y - py) ** 2; if (d < d2) { d2 = d; melhor = q; } }
          setSobre(melhor);
        }}
        onPointerLeave={() => setSobre(null)}>
        <svg width={L} height={H} viewBox={`0 0 ${L} ${H}`} aria-hidden="true">
          {grupos.map((g, i) => <line key={g.nome} x1={0} x2={L} y1={(i + 1) * F} y2={(i + 1) * F} className="fp-linha" />)}
          {marcas.map((m) => <g key={m}><line x1={x(m)} x2={x(m)} y1={0} y2={H - 24} className="fp-grelha" /><text x={x(m)} y={H - 6} textAnchor="middle">{numero(m, 2)}</text></g>)}
        </svg>
        <canvas ref={tela} style={{ width: L, height: grupos.length * F }} role="img" aria-label={`Preço de ${nomeComb.toLowerCase()} em cada posto. ${grupos.map((g) => `${g.nome}: metade dos postos até ${e3(g.meio)}`).join("; ")}.`} />
        {sobre && <span className="fp-alvo" style={{ left: sobre.x, top: sobre.y }} />}
        <ol className="fp-nomes" aria-hidden="true">{grupos.map((g) => <li key={g.nome} style={{ height: F }}><span>{g.nome}</span>{L >= 620 && <b>{e3(g.meio)}</b>}</li>)}</ol>
      </div>
    </div>
  );
}
