"use client";

/**
 * Os contratos de um Natal como uma instalação de luz: um cone de fios acesos que roda devagar, em que cada foco é um contrato,
 * com a área proporcional ao valor e a cor do tipo de despesa. Os maiores ficam em baixo. Arrasta-se para rodar; o foco debaixo
 * do rato mostra o contrato e, com um toque, abre a ficha. A mesma informação está na lista por baixo.
 */
import { useEffect, useRef } from "react";

import { CATEGORIAS_NATAL, type ContratoNatal } from "@/lib/natalTipos";

const TAU = Math.PI * 2, OURO = 2.399963, FIOS = 30, CONTAS = 38, INCLINA = 0.17;
interface Foco { c: ContratoNatal; ang: number; t: number; r: number; alvo: number; atraso: number; x: number; y: number; z: number }

/** Um halo por cor, desenhado uma vez. */
function halos(): HTMLCanvasElement[] {
  return CATEGORIAS_NATAL.map(({ cor }) => {
    const q = document.createElement("canvas"); q.width = q.height = 128;
    const g = q.getContext("2d")!, d = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    d.addColorStop(0, "#fff"); d.addColorStop(0.16, cor); d.addColorStop(0.3, `${cor}aa`); d.addColorStop(0.58, `${cor}2e`); d.addColorStop(1, `${cor}00`);
    g.fillStyle = d; g.fillRect(0, 0, 128, 128);
    return q;
  });
}

export function Cone({ contratos, cat, eleito, aoEscolher, dica, rotulo, espera }: { contratos: ContratoNatal[]; cat: number | null; eleito: string | null; aoEscolher: (id: string) => void; dica: (c: ContratoNatal) => string; rotulo: string; espera?: boolean }) {
  const tela = useRef<HTMLCanvasElement>(null);
  const estado = useRef({ focos: [] as Foco[], cat, eleito, dica, aoEscolher, sobre: null as Foco | null, acordar: () => {} });
  Object.assign(estado.current, { cat, eleito, dica, aoEscolher });

  // Os contratos da época: do maior, na base, para o mais pequeno, no topo, sempre à mesma distância uns dos outros
  useEffect(() => {
    const max = Math.max(...contratos.map((c) => c[4]), 1), n = contratos.length;
    estado.current.focos = contratos.map((c, i) => ({ c, ang: i * OURO, t: Math.sqrt(1 - (i + 0.35) / (n + 2)), r: 0, alvo: Math.sqrt(c[4] / max), atraso: i * 13, x: 0, y: 0, z: 0 }));
    estado.current.acordar();
  }, [contratos]);
  useEffect(() => { estado.current.acordar(); }, [cat, eleito]);

  useEffect(() => {
    const el = tela.current!, g = el.getContext("2d")!, sprites = halos(), parado = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let L = 0, A = 0, dpr = 1, rot = 0.6, vel = 0, visto = false, pedido = 0, antes = 0, nasceu = 0, presa: { x: number; andou: number } | null = null, lista: Foco[] = [];
    const medir = () => { dpr = Math.min(window.devicePixelRatio || 1, 2); L = el.clientWidth; A = el.clientHeight; el.width = Math.round(L * dpr); el.height = Math.round(A * dpr); acordar(); };
    const desenhar = (agora: number) => {
      pedido = 0;
      const dt = Math.min(50, agora - (antes || agora)); antes = agora;
      const s = estado.current;
      if (s.focos !== lista) { lista = s.focos; nasceu = agora; s.sobre = null; }
      if (!presa) { vel *= Math.pow(0.94, dt / 16); rot += (vel + (parado || s.sobre || s.eleito ? 0 : 0.00016)) * dt; }
      const topo = A * 0.07, base = A * 0.9, R = Math.min(L * 0.4, A * 0.36), X = L / 2, H = base - topo;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, L, A);
      // O chão: a luz que a instalação deita à volta
      g.save(); g.translate(X, base); g.scale(1, INCLINA * 1.25); const chao = g.createRadialGradient(0, 0, R * 0.2, 0, 0, Math.min(R * 1.55, L / 2)); chao.addColorStop(0, "rgba(255,217,138,0.24)"); chao.addColorStop(1, "rgba(255,217,138,0)"); g.fillStyle = chao; g.beginPath(); g.arc(0, 0, Math.min(R * 1.55, L / 2), 0, TAU); g.fill(); g.restore();
      const ponto = (ang: number, t: number) => { const a = ang + rot, r = R * t, z = Math.cos(a); return { x: X + Math.sin(a) * r, y: topo + H * t + z * r * INCLINA, z }; };
      const apaga = s.cat !== null || s.eleito ? 0.55 : 1;
      const fio = (frente: boolean) => {
        for (let f = 0; f < FIOS; f++) {
          const ang = (f / FIOS) * TAU, z = Math.cos(ang + rot); if (z >= 0 !== frente) continue;
          const p1 = ponto(ang, 1), forca = (frente ? 0.3 + 0.25 * z : 0.13) * apaga;
          g.strokeStyle = `rgba(255,226,166,${forca * 0.42})`; g.lineWidth = 0.7; g.beginPath(); g.moveTo(X, topo); g.lineTo(p1.x, p1.y); g.stroke();
          for (let k = 2; k <= CONTAS; k++) { const p = ponto(ang, k / CONTAS), b = parado ? 0.8 : 0.62 + 0.38 * Math.sin(agora * 0.0013 + f * 1.7 + k * 0.9); g.fillStyle = `rgba(255,238,200,${forca * 1.7 * b})`; const w = frente ? 1.5 : 1; g.fillRect(p.x - w / 2, p.y - w / 2, w, w); }
        }
      };
      let mexe = false;
      const rMax = Math.min(L, A) * 0.062;
      for (const q of lista) { const p = ponto(q.ang, q.t); q.x = p.x; q.y = p.y; q.z = p.z; const e = parado ? 1 : Math.max(0, Math.min(1, (agora - nasceu - q.atraso) / 620)); q.r = Math.max(2.4, q.alvo * rMax) * (1 - Math.pow(1 - e, 3)); if (e < 1) mexe = true; }
      const foco = (q: Foco) => {
        if (q.r <= 0) return;
        const fora = (s.cat !== null && q.c[3] !== s.cat) || (s.eleito && q.c[0] !== s.eleito), vivo = q === s.sobre || q.c[0] === s.eleito;
        g.globalAlpha = fora ? 0.1 : vivo ? 1 : q.z >= 0 ? 0.78 + 0.22 * q.z : 0.34 + 0.2 * (1 + q.z);
        const r = q.r * (0.84 + 0.16 * q.z) * (vivo ? 1.14 : 1), h = r * 3.1; g.drawImage(sprites[q.c[3]], q.x - h, q.y - h, h * 2, h * 2);
        g.fillStyle = CATEGORIAS_NATAL[q.c[3]].cor; g.beginPath(); g.arc(q.x, q.y, r * 0.8, 0, TAU); g.fill(); g.fillStyle = "rgba(255,255,255,0.82)"; g.beginPath(); g.arc(q.x, q.y, r * 0.42, 0, TAU); g.fill();
        if (vivo) { g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.beginPath(); g.arc(q.x, q.y, r + 4, 0, TAU); g.stroke(); }
        g.globalAlpha = 1;
      };
      const ordem = [...lista].sort((a, b) => a.z - b.z);
      fio(false); g.globalCompositeOperation = "lighter"; ordem.filter((q) => q.z < 0).forEach(foco); g.globalCompositeOperation = "source-over"; fio(true); g.globalCompositeOperation = "lighter"; ordem.filter((q) => q.z >= 0).forEach(foco); g.globalCompositeOperation = "source-over";
      // A agulha no topo
      g.lineCap = "round"; g.strokeStyle = "#fff"; g.lineWidth = Math.max(4, R * 0.028); g.shadowColor = "#8db6fa"; g.shadowBlur = 18; g.beginPath(); g.moveTo(X, topo - 4); g.lineTo(X + 7, topo - 18); g.stroke(); g.shadowBlur = 0;
      if (visto && (!parado || mexe)) pedido = requestAnimationFrame(desenhar);
    };
    const acordar = () => { if (!pedido) { antes = 0; pedido = requestAnimationFrame(desenhar); } };
    estado.current.acordar = acordar;
    const ache = (e: PointerEvent): Foco | null => { const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let m: Foco | null = null, d = Infinity; for (const q of lista) { if (q.z < -0.25) continue; const k = Math.hypot(q.x - x, q.y - y) - q.r; if (k < (e.pointerType === "mouse" ? 5 : 12) && k - q.z * 4 < d) { d = k - q.z * 4; m = q; } } return m; };
    const mover = (e: PointerEvent) => {
      if (presa && e.buttons) { const dx = e.clientX - presa.x; presa.x = e.clientX; presa.andou += Math.abs(dx); rot += dx * 0.0075; vel = dx * 0.00035; acordar(); return; }
      const f = ache(e), s = estado.current; s.sobre = f; el.style.cursor = f ? "pointer" : "grab";
      if (f) el.setAttribute("data-dica", s.dica(f.c)); else el.removeAttribute("data-dica");
      acordar();
    };
    const baixo = (e: PointerEvent) => { presa = { x: e.clientX, andou: 0 }; vel = 0; el.setPointerCapture(e.pointerId); };
    const cima = (e: PointerEvent) => { const p = presa; presa = null; if (p && p.andou < 6) { const f = ache(e); if (f) estado.current.aoEscolher(f.c[0]); } };
    const sair = () => { estado.current.sobre = null; el.removeAttribute("data-dica"); acordar(); };
    const io = new IntersectionObserver(([e]) => { visto = e.isIntersecting; if (visto) acordar(); }, { rootMargin: "80px" }), ro = new ResizeObserver(medir);
    io.observe(el); ro.observe(el);
    el.addEventListener("pointermove", mover); el.addEventListener("pointerdown", baixo); el.addEventListener("pointerup", cima); el.addEventListener("pointercancel", () => { presa = null; }); el.addEventListener("pointerleave", sair);
    return () => { io.disconnect(); ro.disconnect(); cancelAnimationFrame(pedido); el.removeEventListener("pointermove", mover); el.removeEventListener("pointerdown", baixo); el.removeEventListener("pointerup", cima); el.removeEventListener("pointerleave", sair); };
  }, []);

  return (
    <div className="nat-cone">
      <canvas ref={tela} role="img" aria-label={rotulo} />
      {!contratos.length && !espera && <p>Sem contratos de Natal nesta época</p>}
    </div>
  );
}
