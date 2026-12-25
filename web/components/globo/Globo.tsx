"use client";

/**
 * Um globo que se agarra e continua a rodar quando se larga, com arcos por cima da Terra. Cada arco cresce da origem ao destino e leva
 * uma encomenda (ou um avião) que anda enquanto o globo está à vista. Desenhado num canvas; os nomes e os valores ficam em HTML, ao lado.
 */
import { geoContains, geoGraticule10, geoOrthographic, geoPath } from "d3-geo";
import { useEffect, useMemo, useRef, useState } from "react";

import { useLargura } from "@/lib/useLargura";

import { arco, geoMundo, rodador, vetor, type GeoMundo, type Ponto, type V3 } from "./geo";

export interface Arco { id: string; de: Ponto; para: Ponto; peso: number; cor: string }
export interface Pele { mar: string; terra: string; fronteira: string; grelha: string; casa: string; carga: string; /** O contorno do disco. */ aro?: string }

const quieto = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Globo({ arcos, pele, cor, centro, olhar, lado = 600, carga = "caixa", dizer, aoEscolher, escolhido, rotulo, chave }: {
  arcos: Arco[]; pele: Pele; cor?: (iso: string) => string | undefined;
  /** O país pintado como casa. */
  centro?: string;
  /** Para onde o globo se vira (muda‑se e ele roda até lá). */
  olhar: Ponto; lado?: number; carga?: "caixa" | "aviao" | "nada"; dizer: (iso: string) => string | null; aoEscolher?: (iso: string | null) => void; escolhido?: string | null; rotulo: string;
  /** Muda quando os arcos são outros: voltam a crescer. */
  chave: string;
}) {
  const [caixa, W] = useLargura<HTMLDivElement>(lado), L = Math.min(lado, W), tela = useRef<HTMLCanvasElement>(null), [geo, setGeo] = useState<GeoMundo | null>(null), [dica, setDica] = useState<{ x: number; y: number; t: string } | null>(null);
  const e = useRef({ rot: olhar as Ponto, vel: [0, 0] as Ponto, alvo: null as Ponto | null, dedo: null as null | { x: number; y: number; t: number; andou: number }, visivel: false, ciclo: 0, nasceu: 0, mexido: true });
  const curvas = useMemo(() => arcos.map((a) => ({ ...a, v: arco(a.de, a.para) })), [arcos]);
  const props = useRef({ curvas, pele, cor, centro, L, carga, escolhido, geo });
  useEffect(() => { props.current = { curvas, pele, cor, centro, L, carga, escolhido, geo }; e.current.mexido = true; });
  useEffect(() => { let vivo = true; void geoMundo().then((g) => { if (vivo) setGeo(g); }); return () => { vivo = false; }; }, []);
  useEffect(() => { e.current.nasceu = performance.now(); }, [chave]);
  useEffect(() => { e.current.alvo = [olhar[0], olhar[1]]; e.current.vel = [0, 0]; }, [olhar]);

  useEffect(() => {
    const c = tela.current; if (!c || !geo) return; const s = e.current, g = c.getContext("2d")!, grelha = geoGraticule10();
    const desenhar = (agora: number) => {
      const { curvas: cs, pele: p, cor: pinta, centro: casa, L: lado2, carga: q, escolhido: eleito } = props.current, d = Math.min(2, window.devicePixelRatio || 1), R = lado2 / 2 / 1.16, C = lado2 / 2;
      if (c.width !== Math.round(lado2 * d)) { c.width = c.height = Math.round(lado2 * d); }
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, lado2, lado2);
      const proj = geoOrthographic().rotate([-s.rot[0], -s.rot[1]]).translate([C, C]).scale(R).clipAngle(90).precision(0.6), cam = geoPath(proj, g), rod = rodador(s.rot), ponto = (v: V3): V3 => { const r = rod(v); return [C + r[0] * R, C + r[1] * R, r[2]]; };
      g.beginPath(); g.arc(C, C, R, 0, 7); g.fillStyle = p.mar; g.fill();
      g.beginPath(); cam(grelha); g.strokeStyle = p.grelha; g.lineWidth = 0.7; g.stroke();
      g.lineJoin = "round"; g.lineWidth = 0.7; g.strokeStyle = p.fronteira;
      for (const f of geo.formas) { const id = String(f.id); g.beginPath(); cam(f); g.fillStyle = id === casa ? p.casa : (pinta?.(id) ?? p.terra); g.fill(); g.stroke(); }
      if (eleito) { const f = geo.formas.find((x) => x.id === eleito); if (f) { g.beginPath(); cam(f); g.lineWidth = 2; g.strokeStyle = p.carga; g.stroke(); } }
      for (const f of geo.pequenos) { const k = pinta?.(f.id); if (!k && f.id !== eleito) continue; const [x, y, z] = ponto(vetor(f.ll)); if (z > 0) { g.beginPath(); g.arc(x, y, f.id === eleito ? 5 : 2.6, 0, 7); g.fillStyle = k ?? p.terra; g.fill(); } }
      if (p.aro) { g.beginPath(); g.arc(C, C, R, 0, 7); g.lineWidth = 1.5; g.strokeStyle = p.aro; g.stroke(); }
      // Um ponto do arco vê‑se se estiver do lado de cá, ou por fora do disco
      const visto = (r: V3) => r[2] > 0 || Math.hypot(r[0] - C, r[1] - C) > R, parado = quieto();
      cs.forEach((a, i) => {
        const t = parado ? 1 : Math.min(1, Math.max(0, (agora - s.nasceu - i * 45) / 1100)), k = 1 - (1 - t) ** 3, n = Math.round(k * (a.v.length - 1)); if (n < 1) return;
        const fraco = eleito && a.id !== eleito; g.globalAlpha = fraco ? 0.22 : 0.92; g.strokeStyle = a.cor; g.lineWidth = a.peso; g.lineCap = "round"; g.beginPath(); let pena = false;
        const pr = a.v.map(ponto); for (let j = 0; j <= n; j++) { const r = pr[j]; if (visto(r)) { if (pena) g.lineTo(r[0], r[1]); else g.moveTo(r[0], r[1]); pena = true; } else pena = false; } g.stroke();
        if (q !== "nada" && k > 0.98 && !fraco && !parado) {
          const f = ((agora / (2600 + a.v.length * 26 + i * 90)) + i * 0.37) % 1, j = f * (a.v.length - 1), u = Math.floor(j), r1 = pr[u], r2 = pr[Math.min(u + 1, a.v.length - 1)], x = r1[0] + (r2[0] - r1[0]) * (j - u), y = r1[1] + (r2[1] - r1[1]) * (j - u);
          if (visto(r1)) { const m = Math.max(5, Math.min(11, a.peso * 1.7)); g.save(); g.translate(x, y); g.fillStyle = p.carga; if (q === "caixa") { g.fillRect(-m / 2, -m / 2, m, m); g.fillStyle = a.cor; g.fillRect(-m * 0.1, -m / 2, m * 0.2, m); } else { g.rotate(Math.atan2(r2[1] - r1[1], r2[0] - r1[0])); g.scale(m / 9, m / 9); g.fill(AVIAO()); } g.restore(); }
        }
      });
      g.globalAlpha = 1;
    };
    let antes = performance.now(), ultimo = 0;
    const passo = (agora: number) => {
      s.ciclo = requestAnimationFrame(passo); if (!s.visivel) return; const dt = Math.min(0.05, (agora - antes) / 1000); antes = agora;
      if (!s.dedo) {
        if (s.alvo) { const dx = ((s.alvo[0] - s.rot[0] + 540) % 360) - 180, dy = s.alvo[1] - s.rot[1], f = quieto() ? 1 : 1 - Math.exp(-dt * 4.2); s.rot = [s.rot[0] + dx * f, s.rot[1] + dy * f]; s.mexido = true; if (Math.abs(dx) + Math.abs(dy) < 0.05) s.alvo = null; }
        else if (Math.abs(s.vel[0]) + Math.abs(s.vel[1]) > 0.4) { s.rot = [s.rot[0] + s.vel[0] * dt, Math.max(-82, Math.min(82, s.rot[1] + s.vel[1] * dt))]; const f = Math.exp(-dt * 2.4); s.vel = [s.vel[0] * f, s.vel[1] * f]; s.mexido = true; }
      }
      const cresce = agora - s.nasceu < 1300 + props.current.curvas.length * 45, anda = props.current.carga !== "nada" && !quieto();
      // Quando só as encomendas andam, trinta imagens por segundo chegam
      if (!s.mexido && !cresce && !(anda && agora - ultimo > 32)) return; s.mexido = false; ultimo = agora; desenhar(agora);
    };
    s.nasceu = performance.now(); s.ciclo = requestAnimationFrame(passo);
    const io = new IntersectionObserver(([x]) => { const antesVisto = s.visivel; s.visivel = x.isIntersecting; if (s.visivel && !antesVisto) { s.nasceu = performance.now(); s.mexido = true; antes = performance.now(); } }, { threshold: 0.15 }); io.observe(c);
    return () => { cancelAnimationFrame(s.ciclo); io.disconnect(); };
  }, [geo]);

  const pais = (x: number, y: number) => {
    if (!geo) return null; const R = L / 2 / 1.16, C = L / 2; if (Math.hypot(x - C, y - C) > R) return null;
    const rod = rodador(e.current.rot), perto = geo.pequenos.map((f) => { const r = rod(vetor(f.ll)); return { id: f.id, d: r[2] > 0 ? Math.hypot(C + r[0] * R - x, C + r[1] * R - y) : 1e9 }; }).reduce((a, b) => (b.d < a.d ? b : a)); if (perto.d < 7 && dizer(perto.id)) return perto.id;
    const ll = geoOrthographic().rotate([-e.current.rot[0], -e.current.rot[1]]).translate([C, C]).scale(R).invert!([x, y]); return ll ? String(geo.formas.find((f) => geoContains(f, ll))?.id ?? "") || null : null;
  };
  const onde = (ev: React.PointerEvent) => { const b = tela.current!.getBoundingClientRect(); return { x: ev.clientX - b.left, y: ev.clientY - b.top }; };
  return (
    <div className="glo" ref={caixa}>
      <canvas ref={tela} role="img" aria-label={rotulo} style={{ width: L, height: L }}
        onPointerDown={(ev) => { const p = onde(ev); e.current.dedo = { ...p, t: ev.timeStamp, andou: 0 }; e.current.vel = [0, 0]; e.current.alvo = null; if (ev.pointerType === "mouse") ev.currentTarget.setPointerCapture(ev.pointerId); }}
        onPointerMove={(ev) => {
          const p = onde(ev), s = e.current; if (s.dedo) { const dx = p.x - s.dedo.x, dy = p.y - s.dedo.y, dt = Math.max(1, ev.timeStamp - s.dedo.t), k = 180 / (Math.PI * (L / 2 / 1.16)); s.rot = [s.rot[0] - dx * k, Math.max(-82, Math.min(82, s.rot[1] + dy * k))]; s.vel = [(-dx * k * 1000) / dt * 0.6 + s.vel[0] * 0.4, (dy * k * 1000) / dt * 0.6 + s.vel[1] * 0.4]; s.dedo = { ...p, t: ev.timeStamp, andou: s.dedo.andou + Math.hypot(dx, dy) }; s.mexido = true; setDica(null); }
          else if (ev.pointerType === "mouse") { const id = pais(p.x, p.y), t = id && dizer(id); setDica(t ? { ...p, t } : null); }
        }}
        onPointerUp={(ev) => { const s = e.current, p = onde(ev); if (s.dedo && s.dedo.andou < 7) { const id = pais(p.x, p.y), t = id && dizer(id); if (t) { aoEscolher?.(id === escolhido ? null : id); setDica({ ...p, t }); } else setDica(null); } if (s.dedo && ev.timeStamp - s.dedo.t > 90) s.vel = [0, 0]; s.dedo = null; }}
        onPointerCancel={() => { e.current.dedo = null; }} onPointerLeave={(ev) => { if (ev.pointerType === "mouse" && !e.current.dedo) setDica(null); }} />
      {dica && <span className="glo-dica" style={{ left: Math.max(70, Math.min(L - 70, dica.x)), top: dica.y }}>{dica.t}</span>}
    </div>
  );
}

let aviao: Path2D | null = null;
/** Um avião visto de cima, virado para a direita, com 24 unidades de comprido. */
export const DESENHO_AVIAO = "M12 0c0-1-1.6-1.6-3-1.6H3.4L-2.4-10h-2.7l2.7 8.4h-5.2L-10-4.4h-2L-10.4 0-12 4.4h2l2.4-2.8h5.2L-5.1 10h2.7l5.8-8.4H9C10.4 1.6 12 1 12 0z";
const AVIAO = () => (aviao ??= new Path2D(DESENHO_AVIAO));
