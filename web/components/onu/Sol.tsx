"use client";

/** Os votos de Portugal na Assembleia Geral: um raio por ano, à volta do círculo, com o comprimento das votações desse ano. O dedo ou o rato escolhem o ano, que se lê ao centro. */
import { useEffect, useMemo, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";

export interface AnoDeVotos { ano: number; Y: number; A: number; N: number; X: number }
const PARTES = [["Y", "A favor"], ["A", "Abstenção"], ["N", "Contra"]] as const, G = Math.PI / 180, DENTRO = 120, FORA = 330, ABRE = 324, INICIO = -162;

export function Sol({ anos, fonte }: { anos: AnoDeVotos[]; fonte: React.ReactNode }) {
  const [k, setK] = useState(anos.length - 2), [visto, setVisto] = useState(false), caixa = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null), a0 = anos[0].ano, a1 = anos.at(-1)!.ano, vao = a1 - a0 + 1, max = Math.max(...anos.map((x) => x.Y + x.A + x.N)), d = anos[k], total = d.Y + d.A + d.N;
  useEffect(() => { const c = caixa.current; if (!c) return; const io = new IntersectionObserver(([x]) => { if (x.isIntersecting) { setVisto(true); io.disconnect(); } }, { threshold: 0.3 }); io.observe(c); return () => io.disconnect(); }, []);
  const ang = (ano: number) => INICIO + ((ano - a0 + 0.5) / vao) * ABRE;
  // O comprimento segue a raiz do número de votações: 2025 teve o triplo do costume e, sem isso, os outros anos ficavam uns riscos
  const raio = (n: number) => DENTRO + Math.sqrt(n / max) * (FORA - DENTRO);
  const raios = useMemo(() => anos.flatMap((x, i) => { const a = INICIO + ((x.ano - a0 + 0.5) / vao) * ABRE, m = (ABRE / vao) * 0.39, t = x.Y + x.A + x.N; let antes = 0; const fora = DENTRO + Math.sqrt(t / max) * (FORA - DENTRO); return PARTES.flatMap(([p]) => { if (!x[p]) return []; const r0 = DENTRO + (fora - DENTRO) * (antes / t); antes += x[p]; const r1 = DENTRO + (fora - DENTRO) * (antes / t) - 1; const q = (g: number, r: number) => `${(Math.sin(g * G) * r).toFixed(1)} ${(-Math.cos(g * G) * r).toFixed(1)}`; return [{ i, p, d: `M${q(a - m, r0)}L${q(a - m, r1)}L${q(a + m, r1)}L${q(a + m, r0)}Z` }]; }); }), [anos, a0, vao, max]);
  const pelo = (e: { clientX: number; clientY: number }) => { const r = svg.current!.getBoundingClientRect(), a = Math.max(INICIO, Math.min(INICIO + ABRE - 0.01, Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)) / G)), ano = a0 + ((a - INICIO) / ABRE) * vao - 0.5; let m = 0; anos.forEach((x, i) => { if (Math.abs(x.ano - ano) < Math.abs(anos[m].ano - ano)) m = i; }); setK(m); };
  const soma = (f: (x: AnoDeVotos) => boolean) => { const s = anos.filter(f).reduce((t, x) => ({ Y: t.Y + x.Y, A: t.A + x.A, N: t.N + x.N }), { Y: 0, A: 0, N: 0 }); return Math.round((s.N / (s.Y + s.A + s.N)) * 100); }, n = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" }), tudo = anos.reduce((s, x) => s + x.Y + x.A + x.N, 0);
  return (
    <section className="ou-sol" aria-labelledby="votos">
      <div className="ou-sol-texto">
        <TituloSeccao id="votos">Votos de Portugal na Assembleia Geral<Info sobre="estes votos"><Ler>Cada raio é um ano, desde 1955, no sentido dos ponteiros do relógio. Quanto mais comprido, mais votações. Do centro para fora: azul a favor, azul‑claro abstenção, vermelho contra. Passe o rato ou toque para mudar o ano.</Ler>O comprimento é proporcional à raiz quadrada do número de votações, porque 2025 teve muito mais do que o habitual. São consideradas as resoluções da Assembleia Geral adotadas por votação registada. Em 1964 não houve votações, por causa de uma disputa sobre as quotas em atraso.</Info></TituloSeccao>
        <p className="org-abre">Portugal já votou {n(tudo)} vezes na Assembleia Geral. Entre 1961 e 1973, durante a guerra colonial, votou contra em {soma((x) => x.ano >= 1961 && x.ano <= 1973)} % das vezes. Desde 1974, em {soma((x) => x.ano >= 1974)} %.</p>
        <dl className="ou-sol-leitura" aria-live="polite">{PARTES.map(([p, nome]) => <div key={p} data-voto={p}><dt>{nome}</dt><dd>{n(d[p])}</dd></div>)}</dl>
        <a href="#votacoes" className="ou-ligacao" data-sem-imagem="" onClick={() => window.dispatchEvent(new CustomEvent("onu:ano", { detail: d.ano }))}>Ver as votações de {d.ano}<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v11M5 10.500l5 5 5-5" /></svg></a>
        <p className="org-fonte">{fonte}</p>
      </div>
      <div className="ou-sol-desenho" ref={caixa} data-visto={visto ? "" : undefined}>
        <svg ref={svg} viewBox="-340 -340 680 680" role="slider" tabIndex={0} aria-label="Percorrer os anos" aria-valuemin={a0} aria-valuemax={a1} aria-valuenow={d.ano} aria-valuetext={`${d.ano}: ${d.Y} a favor, ${d.A} abstenções, ${d.N} contra`}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pelo(e); }} onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) pelo(e); }} onKeyDown={(e) => { const s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (s) { e.preventDefault(); setK(Math.max(0, Math.min(anos.length - 1, k + s))); } }}>
          {raios.map((r) => <path key={`${r.i}${r.p}`} d={r.d} className="ou-raio" data-voto={r.p} data-aqui={r.i === k ? "" : undefined} style={{ "--i": r.i } as React.CSSProperties} />)}
          {[1960, 1970, 1980, 1990, 2000, 2010, 2020].map((a) => { const g = ang(a), [x, y] = [Math.sin(g * G) * (DENTRO - 16), -Math.cos(g * G) * (DENTRO - 16)]; return <text key={a} x={x} y={y + 4} textAnchor="middle">{a}</text>; })}
          <circle r={4.5} cx={Math.sin(ang(d.ano) * G) * (raio(total) + 9)} cy={-Math.cos(ang(d.ano) * G) * (raio(total) + 9)} className="ou-sol-marca" />
        </svg>
        <p className="ou-sol-centro" aria-hidden="true"><b>{d.ano}</b><span>{n(total)} votações</span></p>
      </div>
    </section>
  );
}
