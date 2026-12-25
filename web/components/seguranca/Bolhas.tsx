"use client";

/**
 * Quem recebe cada prestação, de 1990 até hoje: cada bolha é uma prestação, com a área proporcional ao número de pessoas. As bolhas
 * empurram-se umas às outras à medida que crescem e encolhem com os anos, e podem arrastar-se.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { numero } from "@/lib/formato";
import type { PrestacaoSS } from "@/lib/segurancaSocial";
import { useLargura } from "@/lib/useLargura";

const mil = (v: number | null) => (v === null ? "" : v >= 1000 ? `${numero(v / 1000, 2)} milhões` : v >= 1 ? `${numero(v, 0)} mil` : numero(v * 1000, 0));

export function Bolhas({ anos, lista }: { anos: string[]; lista: PrestacaoSS[] }) {
  const n = anos.length, [caixa, W] = useLargura<HTMLDivElement>(620), H = W < 480 ? 400 : 560, [k, setK] = useState(n - 1), [anda, setAnda] = useState(false), [foco, setFoco] = useState<string | null>(null);
  const t = useRef(n - 1), destino = useRef<number | null>(null), pos = useRef<{ x: number; y: number }[]>([]), nos = useRef<(SVGGElement | null)[]>([]), pega = useRef<number | null>(null), rato = useRef({ x: 0, y: 0 }), svg = useRef<SVGSVGElement>(null), acorda = useRef<() => void>(() => {});
  const escala = useMemo(() => { const m = Math.max(...anos.map((_, i) => lista.reduce((s, p) => s + (p.v[i] ?? 0), 0))); return Math.sqrt((W * H * 0.52) / (Math.PI * m)); }, [anos, lista, W, H]);

  useEffect(() => {
    const parado = window.matchMedia("(prefers-reduced-motion: reduce)").matches, raio = (i: number) => { const v = lista[i].v, a = Math.floor(t.current), f = t.current - a, x = v[a] ?? 0, y = v[Math.min(n - 1, a + 1)] ?? 0; return Math.sqrt(x + (y - x) * f) * escala; };
    if (pos.current.length !== lista.length) pos.current = lista.map((_, i) => ({ x: W / 2 + Math.cos(i * 2.4) * W * 0.12 * (i ? 1.6 : 0), y: H / 2 + Math.sin(i * 2.4) * H * 0.12 * (i ? 1.6 : 0) }));
    const passo = () => {
      const p = pos.current, r = p.map((_, i) => raio(i)); let mexeu = 0;
      p.forEach((q, i) => { const ox = q.x, oy = q.y; if (pega.current === i) { q.x += (rato.current.x - q.x) * 0.35; q.y += (rato.current.y - q.y) * 0.35; } else { q.x += (W / 2 - q.x) * 0.03; q.y += (H / 2 - q.y) * 0.03; } mexeu = Math.max(mexeu, Math.abs(q.x - ox) + Math.abs(q.y - oy)); });
      const antes = p.map((q) => ({ ...q }));
      for (let v = 0; v < 8; v++) {
        for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
          if (r[i] < 0.5 || r[j] < 0.5) continue;
          let dx = p[j].x - p[i].x, dy = p[j].y - p[i].y, d = Math.hypot(dx, dy); if (d < 0.01) { dx = 0.1; dy = 0.1; d = 0.14; }
          const falta = r[i] + r[j] + 4 - d; if (falta <= 0) continue;
          const mi = r[i] ** 2, mj = r[j] ** 2, a = pega.current === i ? 0 : pega.current === j ? 1 : mj / (mi + mj);
          p[i].x -= (dx / d) * falta * a; p[i].y -= (dy / d) * falta * a; p[j].x += (dx / d) * falta * (1 - a); p[j].y += (dy / d) * falta * (1 - a);
        }
        p.forEach((q, i) => { q.x = Math.max(r[i] + 2, Math.min(W - r[i] - 2, q.x)); q.y = Math.max(r[i] + 2, Math.min(H - r[i] - 2, q.y)); });
      }
      return Math.max(mexeu * 0.2, ...p.map((q, i) => Math.abs(q.x - antes[i].x) + Math.abs(q.y - antes[i].y)));
    };
    const pinta = () => pos.current.forEach((q, i) => {
      const g = nos.current[i]; if (!g) return;
      const r = raio(i); g.style.transform = `translate(${q.x}px, ${q.y}px)`; g.style.opacity = r < 1 ? "0" : "1"; g.firstElementChild?.setAttribute("r", String(Math.max(0, r)));
      const txt = g.lastElementChild as SVGElement; txt.style.opacity = r > (txt.childElementCount > 3 ? 60 : 51) ? "1" : "0"; txt.style.fontSize = `${Math.min(24, Math.max(12.5, r * 0.19))}px`;
    });
    for (let i = 0; i < 260; i++) passo();
    pinta();
    let pedido = 0, ultimo = 0, quieto = 0;
    const ciclo = (agora: number) => {
      const dt = Math.min(50, agora - (ultimo || agora)) / 1000; ultimo = agora;
      const d = destino.current;
      if (d !== null) { const falta = d - t.current, v = anda ? 2.1 * dt : Math.abs(falta) * Math.min(1, dt * 7) + 0.002; t.current = Math.abs(falta) <= v ? d : t.current + Math.sign(falta) * v; if (t.current === d) { destino.current = null; if (anda) setAnda(false); } setK(Math.round(t.current)); quieto = 0; }
      const m = passo(); pinta(); quieto = m < 0.08 && pega.current === null ? quieto + 1 : 0;
      if (quieto < 30) pedido = requestAnimationFrame(ciclo); else { pedido = 0; ultimo = 0; }
    };
    acorda.current = () => { quieto = 0; if (parado) { if (destino.current !== null) { t.current = destino.current; destino.current = null; setK(Math.round(t.current)); setAnda(false); } for (let i = 0; i < 200; i++) passo(); pinta(); } else if (!pedido) pedido = requestAnimationFrame(ciclo); };
    if (destino.current !== null) acorda.current();
    return () => { cancelAnimationFrame(pedido); acorda.current = () => {}; };
  }, [W, H, escala, lista, n, anda]);

  const tocar = useCallback(() => { if (t.current >= n - 1.01) t.current = 0; destino.current = n - 1; setAnda(true); acorda.current(); }, [n]);
  // Conta a história sozinha da primeira vez que se vê
  useEffect(() => {
    const el = svg.current; if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const o = new IntersectionObserver((e) => { if (e[0].isIntersecting) { o.disconnect(); tocar(); } }, { threshold: 0.45 }); o.observe(el); return () => o.disconnect();
  }, [tocar]);
  const onde = (e: React.PointerEvent) => { const b = svg.current!.getBoundingClientRect(); rato.current = { x: ((e.clientX - b.left) / b.width) * W, y: ((e.clientY - b.top) / b.height) * H }; };
  const ordem = lista.map((p, i) => ({ p, i, v: p.v[k] })).sort((a, b) => (b.v ?? -1) - (a.v ?? -1)), lugar = new Map(ordem.map((o, j) => [o.i, j]));

  return (
    <div className="ss-palco" data-fundo="marinho" data-foco={foco ? "" : undefined}>
      <div className="ss-palco-texto">
        <h2 id="ss-quem">Quem recebe<Info rotulo="Como se lê este gráfico"><Ler>Cada círculo é uma prestação e a área é o número de pessoas que a receberam. Mova a barra para ver os anos passarem e os círculos crescerem ou encolherem.</Ler></Info></h2>
        <time>{anos[k]}</time>
        <ol style={{ "--n-linhas": lista.length } as CSSProperties}>
          {lista.map((p, i) => <li key={p.id} data-sem={p.v[k] === null ? "" : undefined} data-foco={foco === p.id ? "" : undefined} style={{ "--c": p.cor, "--l": lugar.get(i) } as CSSProperties} onPointerEnter={() => setFoco(p.id)} onPointerLeave={() => setFoco(null)}><i /><Link href={`/indicadores/${p.slug}`}>{p.nome}</Link><b>{mil(p.v[k])}</b></li>)}
        </ol>
        <div className="hcn-barra-tempo ss-tempo" data-sem-imagem>
          <button type="button" onClick={() => { if (anda) { destino.current = null; setAnda(false); } else tocar(); }} aria-label={anda ? "Parar" : "Ver a evolução"}><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">{anda ? <path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z" /> : <path d="M7 4.200v15.600a1 1 0 0 0 1.5.86l12.600-7.800a1 1 0 0 0 0-1.720L8.500 3.340A1 1 0 0 0 7 4.200z" />}</svg></button>
          <input type="range" min={0} max={n - 1} value={k} aria-label="Ano" aria-valuetext={anos[k]} onChange={(e) => { destino.current = Number(e.target.value); setAnda(false); acorda.current(); }} />
          <span>{anos[n - 1]}</span>
        </div>
      </div>
      <div ref={caixa} className="ss-bolhas">
        <svg ref={svg} data-denso width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Pessoas que receberam cada prestação em ${anos[k]}: ${ordem.filter((o) => o.v !== null).map((o) => `${o.p.nome}, ${mil(o.v)}`).join("; ")}`}
          onPointerMove={(e) => { if (pega.current !== null) onde(e); }} onPointerUp={() => { pega.current = null; acorda.current(); }} onPointerCancel={() => { pega.current = null; }}>
          {lista.map((p, i) => (
            <g key={p.id} ref={(el) => { nos.current[i] = el; }} data-foco={foco === p.id ? "" : undefined} data-dica={`${p.nome}, ${anos[k]}\n${mil(p.v[k])} pessoas`} onPointerEnter={() => setFoco(p.id)} onPointerLeave={() => setFoco(null)}
              onPointerDown={(e) => { if (e.pointerType === "touch") return; pega.current = i; onde(e); svg.current?.setPointerCapture(e.pointerId); acorda.current(); }}>
              <circle r={0} fill={p.cor} />
              <text textAnchor="middle" fill={["#1764f2", "#f2593d"].includes(p.cor) ? "#fff" : "#0b2257"}>{p.nome.split(" ").reduce<string[]>((l, x) => { const u = l[l.length - 1]; if (u && (u.length + x.length < 11 || u.length < 4)) l[l.length - 1] = `${u} ${x}`; else l.push(x); return l; }, []).map((x, j, l) => <tspan key={j} x={0} y={`${(j - (l.length + 0.2) / 2) * 1.08 + 0.35}em`}>{x}</tspan>)}<tspan className="n" x={0} y={`${p.id === "rsi" ? 2.1 : p.nome.split(" ").length > 1 ? 1.75 : 1.25}em`}>{mil(p.v[k])}</tspan></text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
