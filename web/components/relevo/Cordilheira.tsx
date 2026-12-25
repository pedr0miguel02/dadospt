"use client";

/**
 * As serras todas numa só cordilheira, de norte para sul, e depois as ilhas: a silhueta de cada uma, vista de sul, todas à mesma escala.
 * Percorre-se para o lado, com o dedo, com o rato ou com os botões.
 */
import { useEffect, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { corAltitude, metros, rgb } from "@/lib/relevo";

export interface Monte { nome: string; cume: string | null; h: number; p: number[]; ilha: boolean; modelo?: boolean }
const ALTO = 470, CHAO = 440, ESCALA = 0.158, PASSO = 118, PX = 2.35;

export function Cordilheira({ montes }: { montes: Monte[] }) {
  const pista = useRef<HTMLDivElement>(null), [visto, setVisto] = useState(false), [fim, setFim] = useState<"inicio" | "meio" | "fim">("inicio"), rato = useRef<{ x: number; s: number } | null>(null);
  const primeiras = montes.filter((m) => !m.ilha).length, X = (i: number) => 150 + i * PASSO + (montes[i].ilha ? 170 : 0), L = X(montes.length - 1) + 200, Y = (h: number) => CHAO - h * ESCALA;
  useEffect(() => { const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisto(true); o.disconnect(); } }, { threshold: 0.25 }); if (pista.current) o.observe(pista.current); return () => o.disconnect(); }, []);
  const andou = () => { const e = pista.current; if (e) setFim(e.scrollLeft < 12 ? "inicio" : e.scrollLeft > e.scrollWidth - e.clientWidth - 12 ? "fim" : "meio"); };
  const andar = (s: number) => pista.current?.scrollBy({ left: s * pista.current.clientWidth * 0.75, behavior: "smooth" });
  // As mais altas atrás, para as baixas ficarem à vista
  const ordem = montes.map((m, i) => ({ m, i })).sort((a, b) => b.m.h - a.m.h);
  return (
    <section className="rl-montes" aria-labelledby="rl-montes">
      <TituloSeccao id="rl-montes">Todas as serras numa cordilheira<Info sobre="esta cordilheira"><Ler>São as serras vistas de sul, umas ao lado das outras, de norte para sul e à mesma escala. Quanto mais alto o cume, maior a altitude. Ande para o lado para as ver todas.</Ler>A silhueta de cada serra vista de sul, com 26 quilómetros de largura, tirada do modelo de altitudes europeu Copernicus. Estão lado a lado de norte para sul, à mesma escala, com as alturas aumentadas em relação às larguras. As altitudes escritas são as dos vértices geodésicos da Direção-Geral do Território; as do Gerês e de Montesinho, do Turismo de Portugal; as dos Açores, do Serviço Regional de Estatística; e a da Madeira, da Direção Regional de Estatística. A do Porto Santo vem do modelo.</Info></TituloSeccao>
      <div className="rl-montes-topo"><p>De Montesinho ao Caldeirão e, depois do mar, as ilhas. Tudo à mesma escala.</p><div data-sem-imagem=""><button type="button" aria-label="Andar para trás" disabled={fim === "inicio"} onClick={() => andar(-1)}><svg viewBox="0 0 24 24" width={20} height={20} aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button><button type="button" aria-label="Andar para a frente" disabled={fim === "fim"} onClick={() => andar(1)}><svg viewBox="0 0 24 24" width={20} height={20} aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button></div></div>
      <div className="rl-pista" data-imagem-vista="" ref={pista} onScroll={andou} tabIndex={0} role="group" aria-label="As serras de norte para sul e as ilhas. Percorre-se para o lado."
        onPointerDown={(e) => { if (e.pointerType === "mouse") { rato.current = { x: e.clientX, s: e.currentTarget.scrollLeft }; e.currentTarget.setPointerCapture(e.pointerId); } }}
        onPointerMove={(e) => { if (rato.current) e.currentTarget.scrollLeft = rato.current.s - (e.clientX - rato.current.x); }} onPointerUp={() => { rato.current = null; }} onPointerCancel={() => { rato.current = null; }}>
        <svg width={L} height={ALTO} viewBox={`0 0 ${L} ${ALTO}`} data-visto={visto ? "" : undefined} role="img" aria-label={montes.map((m) => `${m.nome}, ${metros(m.h)}`).join("; ")}>
          <defs><linearGradient id="rl-montes-cor" gradientUnits="userSpaceOnUse" x1={0} x2={0} y1={Y(0)} y2={Y(2000)}>{[0, 120, 300, 500, 800, 1100, 1500, 2000].map((h) => <stop key={h} offset={h / 2000} stopColor={rgb(corAltitude(Math.max(1, h)))} />)}</linearGradient><linearGradient id="rl-esbate" x1={0} x2={1} y1={0} y2={0}>{[[0, 0], [0.24, 1], [0.76, 1], [1, 0]].map(([o, v]) => <stop key={o} offset={o} stopColor="#fff" stopOpacity={v} />)}</linearGradient><mask id="rl-mascara" maskContentUnits="objectBoundingBox" x={-0.02} y={-0.02} width={1.04} height={1.04}><rect width={1} height={1} fill="url(#rl-esbate)" /></mask></defs>
          {[500, 1000, 1500, 2000].map((h) => <g key={h} className="rl-nivel"><line x1={0} x2={L} y1={Y(h)} y2={Y(h)} /></g>)}
          <rect className="rl-mar" x={X(primeiras) - 260} y={CHAO - 1} width={L} height={ALTO - CHAO + 1} />
          {ordem.map(({ m, i }) => {
            const n = m.p.length, topo = m.p.indexOf(Math.max(...m.p)), x = (k: number) => X(i) + (k - topo) * PX;
            return <path key={m.nome} className="rl-monte" style={{ transitionDelay: `${i * 45}ms` }} d={`M${x(0).toFixed(1)} ${CHAO}${m.p.map((h, k) => `L${x(k).toFixed(1)} ${Y(h).toFixed(1)}`).join("")}L${x(n - 1).toFixed(1)} ${CHAO}Z`} fill="url(#rl-montes-cor)" mask={m.ilha ? undefined : "url(#rl-mascara)"}><title>{`${m.nome}\n${m.cume ? `${m.cume}: ` : ""}${metros(m.h)}`}</title></path>;
          })}
          {montes.map((m, i) => <g key={m.nome} className="rl-monte-nome" style={{ transitionDelay: `${i * 45 + 350}ms` }}><line x1={X(i)} x2={X(i)} y1={Y(m.h) - 5} y2={Y(m.h) - 17} /><text x={X(i)} y={Y(m.h) - 39} textAnchor="middle">{m.nome}</text><text className="rl-monte-h" x={X(i)} y={Y(m.h) - 23} textAnchor="middle">{m.modelo ? `cerca de ${metros(m.h)}` : metros(m.h)}</text></g>)}
          <line className="rl-chao" x1={0} x2={L} y1={CHAO} y2={CHAO} />
          {[500, 1000, 1500, 2000].map((h) => <text key={h} className="rl-nivel-nome" x={8} y={Y(h) - 5}>{metros(h)}</text>)}
        </svg>
      </div>
    </section>
  );
}
