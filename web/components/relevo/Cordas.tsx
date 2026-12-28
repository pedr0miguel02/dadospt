"use client";

/**
 * O continente em fatias: um corte de oeste para leste a cada cinco quilómetros, uns à frente dos outros, com as alturas aumentadas. Ao
 * aparecer, as linhas crescem de norte para sul; depois um corte vai descendo o país sozinho, até alguém lhe pegar com o rato ou com o dedo.
 */
import { Info, Ler } from "@/components/Info";
import { useEffect, useMemo, useRef, useState } from "react";

import { corAltitude, metros, rgb } from "@/lib/relevo";

/** [y em km, primeira coluna, dezenas de metros por quilómetro, [nome, altitude, x em km] do ponto mais alto] */
export type Corda = [number, number, number[], [string, number, number] | null];
const X0 = -128, FORCA = 19, LARGURA = 285, ALTURA = 578;
const suave = (t: number) => { const u = Math.max(0, Math.min(1, t)); return 1 - (1 - u) ** 3; };

export function Cordas({ cordas }: { cordas: Corda[] }) {
  const caixa = useRef<HTMLDivElement>(null), tela = useRef<HTMLCanvasElement>(null), marca = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(() => cordas.reduce((m, c, i) => ((c[3]?.[1] ?? 0) > (cordas[m][3]?.[1] ?? 0) ? i : m), 0)), atual = useRef(n);
  const pega = useRef<(i: number) => void>(() => {});
  useEffect(() => {
    const cx = caixa.current, tl = tela.current, c = tl?.getContext("2d");
    if (!cx || !tl || !c) return;
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let L = 0, A = 0, S = 1, ox = 0, oy = 0, t0 = -1, id = 0, visto = false, mexeu = false, ultima = 0, foco = atual.current;
    const medir = () => { const d = Math.min(2, window.devicePixelRatio || 1); L = cx.clientWidth; A = cx.clientHeight; tl.width = L * d; tl.height = A * d; c.setTransform(d, 0, 0, d, 0, 0); S = Math.min((L - 16) / LARGURA, (A - 44) / ALTURA); ox = (L - LARGURA * S) / 2; oy = 40; };
    const fundo = getComputedStyle(cx).getPropertyValue("--f").trim() || "#0b2257";
    const py = (y: number) => oy + (278 - y) * S, px = (x: number) => ox + (x - X0) * S;
    const pintar = (agora: number) => {
      c.clearRect(0, 0, L, A); c.lineJoin = "round";
      const e = (FORCA * S) / 100, passou = quieto ? 99 : (agora - t0) / 1000;
      cordas.forEach(([y, i0, v], k) => {
        const b = py(y), sobe = suave((passou - k * 0.011) / 1.1), x = (i: number) => px(X0 + i0 + i), escolhida = k === foco;
        // Um troço de cada vez: há cortes com um braço de mar ou de Espanha pelo meio
        let i = 0;
        while (i < v.length) {
          while (i < v.length && v[i] < 0) i++;
          const a = i; while (i < v.length && v[i] >= 0) i++;
          if (i - a < 2) continue;
          const alt = (j: number) => b - v[j] * e * sobe;
          c.beginPath(); c.moveTo(x(a), b + 1); for (let j = a; j < i; j++) c.lineTo(x(j), alt(j)); c.lineTo(x(i - 1), b + 1); c.closePath(); c.fillStyle = fundo; c.fill();
          const g = c.createLinearGradient(0, b, 0, b - 200 * e); for (const h of [0, 120, 300, 500, 800, 1100, 1500, 2000]) g.addColorStop(h / 2000, rgb(corAltitude(Math.max(1, h))));
          c.beginPath(); for (let j = a; j < i; j++) if (j === a) c.moveTo(x(j), alt(j)); else c.lineTo(x(j), alt(j));
          c.strokeStyle = escolhida ? "#ffffff" : g; c.lineWidth = escolhida ? 3 : 1.5; c.stroke();
        }
      });
      const s = cordas[foco], m = marca.current;
      if (m && s[3]) { const [nome, h, x] = s[3], X = px(x), Y = py(s[0]) - (h / 10) * e; c.beginPath(); c.arc(X, Y, 5.5, 0, 7); c.fillStyle = "#ffc72e"; c.fill(); c.lineWidth = 2; c.strokeStyle = fundo; c.stroke(); m.firstChild!.textContent = nome; m.lastChild!.textContent = metros(h); const w = m.offsetWidth; m.style.transform = `translate(${Math.max(2, Math.min(L - w - 2, X - w / 2))}px, ${Math.max(0, Y - 14 - m.offsetHeight)}px)`; m.style.opacity = passou > 1.6 ? "1" : "0"; } else if (m) m.style.opacity = "0";
    };
    const passo = (agora: number) => {
      id = 0; if (!visto) return; if (t0 < 0) t0 = agora;
      const s = (agora - t0) / 1000;
      if (!quieto && !mexeu && s > 4 && agora - ultima > 620) { ultima = agora; let k = foco; do k = (k + 2) % cordas.length; while (!cordas[k][3]); foco = k; atual.current = k; setN(k); }
      pintar(agora);
      if (!quieto && (!mexeu || s < 3)) id = requestAnimationFrame(passo);
    };
    const acorda = () => { if (!id) id = requestAnimationFrame(passo); };
    const ro = new ResizeObserver(() => { medir(); acorda(); }); ro.observe(cx);
    const io = new IntersectionObserver(([e]) => { visto = e.isIntersecting; if (visto) acorda(); }, { threshold: 0.2 }); io.observe(cx);
    const escolher = (k: number) => { mexeu = true; const q = Math.max(0, Math.min(cordas.length - 1, k)); if (q !== foco || quieto) { foco = q; atual.current = q; setN(q); } acorda(); };
    pega.current = escolher;
    const onde = (e: PointerEvent) => { const y = 278 - (e.clientY - cx.getBoundingClientRect().top - oy) / S; let k = 0; cordas.forEach((c, i) => { if (Math.abs(c[0] - y) < Math.abs(cordas[k][0] - y)) k = i; }); escolher(k); };
    cx.addEventListener("pointermove", onde); cx.addEventListener("pointerdown", onde);
    return () => { cancelAnimationFrame(id); ro.disconnect(); io.disconnect(); cx.removeEventListener("pointermove", onde); cx.removeEventListener("pointerdown", onde); };
  }, [cordas]);
  const c = cordas[n], graus = (39.66826 + c[0] / 111.03).toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 }), km = c[2].filter((v) => v >= 0).length;
  const perfil = useMemo(() => { const v = c[2], m = 210; let d = "", dentro = false; v.forEach((z, i) => { const X = c[1] + i; if (z < 0) { if (dentro) d += `L${X - 1} ${m}Z`; dentro = false; return; } d += dentro ? `L${X} ${m - z}` : `M${X} ${m}L${X} ${m - z}`; dentro = true; }); return d + (dentro ? `L${c[1] + v.length - 1} ${m}Z` : ""); }, [c]);
  return (
    <section className="rl-heroi" data-fundo="marinho" aria-labelledby="rl-cordas">
      <div className="rl-heroi-texto">
        <h2 id="rl-cordas">Perfis de altitude de oeste a leste<Info rotulo="Como se lê este gráfico"><Ler>Cada linha é um corte do país de oeste a leste e a sua altura corresponde à altitude. Mova a barra ou passe o rato no mapa para escolher um corte.</Ler></Info></h2>
        <p>Cada linha é um corte do continente, do mar até Espanha, de cinco em cinco quilómetros. Passe o rato ou toque no mapa para escolher um corte.</p>
        <div className="rl-heroi-corte" aria-live="off">
          <p><b>{c[3] ? metros(c[3][1]) : metros(Math.max(...c[2]) * 10)}</b><span>{c[3] ? `${c[3][0]} é o ponto com nome mais alto deste corte` : "O ponto mais alto deste corte"}</span></p>
          <svg viewBox="0 0 285 212" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="rl-grad" gradientUnits="userSpaceOnUse" x1={0} x2={0} y1={210} y2={10}>{[0, 120, 300, 500, 800, 1100, 1500, 2000].map((h) => <stop key={h} offset={h / 2000} stopColor={rgb(corAltitude(Math.max(1, h)))} />)}</linearGradient></defs><path d={perfil} fill="url(#rl-grad)" /></svg>
          <p className="rl-heroi-pontas"><span>Oeste</span><span>{km} km de terra, a {graus}° de latitude norte</span><span>Leste</span></p>
          <label className="rl-cursor"><span className="sr-only">Escolher o corte, de norte para sul</span><input type="range" min={0} max={cordas.length - 1} value={n} onChange={(e) => pega.current(Number(e.target.value))} aria-valuetext={`${graus}° de latitude norte`} /></label>
        </div>
      </div>
      <div className="rl-cordas" ref={caixa} role="img" aria-label="Portugal continental desenhado com 115 cortes de altitude, de norte a sul">
        <canvas ref={tela} aria-hidden="true" />
        <div className="rl-marca" ref={marca} aria-hidden="true"><span /><b /></div>
      </div>
    </section>
  );
}
