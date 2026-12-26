"use client";

/**
 * Quem vota com quem: um partido ao centro e os outros à volta, mais perto quanto mais votam da mesma forma. Tocar noutro partido
 * põe-no ao centro. As votações por unanimidade ficam de fora, porque nelas todos votam igual.
 */
import { useState } from "react";

import { SIMBOLO_GP } from "./SimboloGrupo";

const L = 640, C = L / 2, RMAX = 262, RMIN = 62;
const pct = (x: [number, number]) => (x[1] ? (x[0] / x[1]) * 100 : null);

export function Orbita({ partidos, iguais, inicial, fixo = false }: { partidos: { sigla: string; nome: string; slug: string }[]; iguais: Record<string, Record<string, [number, number]>>; inicial: string; fixo?: boolean }) {
  const [centro, setCentro] = useState(inicial);
  const outros = partidos.filter((p) => p.sigla !== centro);
  // De 0 % (fora) a 100 % (encostado ao centro)
  const raio = (p: number) => RMIN + ((100 - p) / 100) * (RMAX - RMIN);
  const pos = (s: string): { x: number; y: number; p: number | null } => {
    if (s === centro) return { x: C, y: C, p: null };
    const i = outros.findIndex((o) => o.sigla === s);
    const p = pct(iguais[centro][s]) ?? 0;
    const a = Math.PI + ((i + 0.5) / outros.length) * 2 * Math.PI;
    return { x: +(C + raio(p) * Math.cos(a)).toFixed(1), y: +(C + raio(p) * Math.sin(a)).toFixed(1), p };
  };
  // Os números dos anéis ficam no intervalo entre dois partidos onde sobra mais espaço, para não caírem em cima de nenhum
  const nos = outros.map((o) => pos(o.sigla));
  const folga = (a: number) => Math.min(...[25, 50, 75].flatMap((p) => nos.map((q) => Math.hypot(C + raio(p) * Math.cos(a) - q.x, (C + raio(p) * Math.sin(a) - q.y - 14) * 0.9))));
  const rumo = outros.map((_, i) => Math.PI + (i / outros.length) * 2 * Math.PI).reduce((m, a) => (folga(a) > folga(m) + 1 ? a : m));
  const ordem = outros.map((o) => ({ ...o, p: pct(iguais[centro][o.sigla]), n: iguais[centro][o.sigla][1] })).sort((a, b) => (b.p ?? 0) - (a.p ?? 0));
  return (
    <div className="orb">
      <svg className="orb-mapa" viewBox={`0 0 ${L} ${L}`} role="group" aria-label={`Votos iguais aos de ${centro}: ${ordem.map((o) => `${o.sigla} ${Math.round(o.p ?? 0)} %`).join(", ")}`}>
        {[25, 50, 75].map((p) => <g key={p}><circle cx={C} cy={C} r={raio(p)} className="orb-anel" /><text x={+(C + raio(p) * Math.cos(rumo)).toFixed(1)} y={+(C + raio(p) * Math.sin(rumo) + 5).toFixed(1)} textAnchor="middle" className="orb-rotulo">{p} %</text></g>)}
        <circle cx={C} cy={C} r={raio(0)} className="orb-anel orb-fora" />
        {outros.map((o) => { const q = pos(o.sigla); return <line key={o.sigla} x1={C} y1={C} x2={q.x} y2={q.y} data-gp={o.sigla} className="orb-raio" style={{ strokeWidth: +(1 + ((q.p ?? 0) / 100) * 7).toFixed(1) }} />; })}
        {partidos.map((o) => {
          const q = pos(o.sigla), eCentro = o.sigla === centro, r = eCentro ? 40 : 27;
          const s = SIMBOLO_GP[o.sigla];
          return (
            <g key={o.sigla} className="orb-no" data-gp={o.sigla} style={{ transform: `translate(${q.x}px, ${q.y}px)` }} role={fixo || eCentro ? undefined : "button"} tabIndex={fixo || eCentro ? undefined : 0} aria-label={eCentro ? undefined : `${Math.round(q.p ?? 0)} %, ${o.nome}${fixo ? "" : ": colocar ao centro"}`}
              onClick={fixo || eCentro ? undefined : () => setCentro(o.sigla)} onKeyDown={fixo || eCentro ? undefined : (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); setCentro(o.sigla); } }}>
              <circle r={r} className="orb-bola" />
              {s && <image href={`/partidos/${s}.webp`} x={-r * 0.62} y={-r * 0.62} width={r * 1.24} height={r * 1.24} preserveAspectRatio="xMidYMid meet" />}
              {!eCentro && <text y={r + 17} textAnchor="middle" className="orb-valor">{Math.round(q.p ?? 0)} %</text>}
            </g>
          );
        })}
      </svg>
      <div className="orb-lado">
        <h3>{partidos.find((p) => p.sigla === centro)?.nome}</h3>
        <p>Percentagem das votações sem unanimidade em que cada partido votou da mesma forma que {({ IL: "a Iniciativa Liberal", CH: "o Chega", L: "o Livre" } as Record<string, string>)[centro] ?? `o ${centro}`}.</p>
        <ol>{ordem.map((o) => <li key={o.sigla} data-gp={o.sigla}>{fixo ? <a href={`/parlamento/${o.slug}`}>{o.nome}</a> : <button type="button" onClick={() => setCentro(o.sigla)}>{o.nome}</button>}<span className="orb-pontos" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} className={i < Math.round((o.p ?? 0) / 10) ? "cheio" : undefined} />)}</span><b>{Math.round(o.p ?? 0)}</b></li>)}</ol>
        {!fixo && <p className="orb-dica" data-sem-imagem="">Toque noutro partido para o colocar ao centro. <a href={`/parlamento/${partidos.find((p) => p.sigla === centro)?.slug}`}>Abrir a página deste partido</a></p>}
      </div>
    </div>
  );
}
