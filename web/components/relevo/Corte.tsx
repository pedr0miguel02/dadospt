"use client";

/** Um corte à escolha: puxam-se as duas pontas de uma linha no mapa e vê-se o terreno que ela atravessa, com o nome dos cumes por onde passa. */
import { useMemo, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { CAIXA, MapaTerreno, usePais } from "@/components/relevo/MapaTerreno";
import { corAltitude, metros, rgb } from "@/lib/relevo";
import { useLargura } from "@/lib/useLargura";

type P = [number, number];
const PASSOS: [string, P, P][] = [["Do mar a Espanha, pela Torre", [-58, 72.7], [112, 72.7]], ["De Sagres a Bragança", [-72, -289], [115, 241]], ["De Lisboa ao Porto", [-87, -104], [-41, 164]], ["Do Gerês a Montesinho", [-20, 236], [120, 256]], ["Pela serra algarvia", [-73, -262], [60, -268]]];
const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0 });

export function Corte() {
  const seccao = useRef<HTMLElement>(null), pais = usePais(seccao), mapa = useRef<SVGSVGElement>(null), arrasta = useRef<0 | 1 | null>(null);
  const [pontas, setPontas] = useState<[P, P]>([PASSOS[0][1], PASSOS[0][2]]), [em, setEm] = useState<number | null>(null), [caixa, larg] = useLargura<HTMLDivElement>(760);
  const L = Math.max(280, larg), A = L < 560 ? 210 : 340, M = { t: 58, b: 26, e: L < 560 ? 0 : 4, d: 4 };
  const [a, b] = pontas, km = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const perfil = useMemo(() => {
    if (!pais) return null;
    const { g, z } = pais, n = Math.max(2, Math.round(km / 0.6)), v: number[] = [], lado = g.c / 1000;
    for (let i = 0; i <= n; i++) {
      const x = (a[0] + ((b[0] - a[0]) * i) / n - g.x0) / lado - 0.5, y = (g.y1 - (a[1] + ((b[1] - a[1]) * i) / n)) / lado - 0.5, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
      const q = (p: number, r: number) => (p < 0 || r < 0 || p >= g.w || r >= g.h ? -1 : z[r * g.w + p]), c = [q(xi, yi), q(xi + 1, yi), q(xi, yi + 1), q(xi + 1, yi + 1)];
      if (c.filter((k) => k >= 0).length < 3) { v.push(-1); continue; }
      const d = c.map((k) => Math.max(0, k)); v.push((d[0] * (1 - fx) + d[1] * fx) * (1 - fy) + (d[2] * (1 - fx) + d[3] * fx) * fy);
    }
    // Os cumes a menos de 2,5 quilómetros da linha
    const ux = (b[0] - a[0]) / (km || 1), uy = (b[1] - a[1]) / (km || 1), perto = g.cumes.flatMap(([nome, h, x, y]) => { const s = (x - a[0]) * ux + (y - a[1]) * uy, d = Math.abs((x - a[0]) * uy - (y - a[1]) * ux); return d < 2.5 && s > 0 && s < km ? [{ nome, h, s }] : []; }).sort((p, q) => q.h - p.h);
    const terra = v.filter((k) => k >= 0);
    return { v, n, perto, max: Math.max(0, ...terra, ...perto.map((p) => p.h)), media: terra.length ? terra.reduce((s, k) => s + k, 0) / terra.length : 0, terra: (terra.length / v.length) * km };
  }, [pais, a, b, km]);
  const teto = Math.max(150, (perfil?.max ?? 0) * 1.03), passo = teto > 900 ? 500 : teto > 350 ? 200 : 50, niveis = Array.from({ length: Math.floor(teto / passo) }, (_, i) => (i + 1) * passo), X = (i: number) => M.e + (i / (perfil?.n ?? 1)) * (L - M.e - M.d), Y = (h: number) => A - M.b - (h / teto) * (A - M.b - M.t);
  // Os nomes: os cumes mais altos primeiro, e só entra o seguinte se couber
  const nomes = useMemo(() => {
    if (!perfil) return [];
    const r: { nome: string; h: number; x: number; esq: number; dir: number }[] = [];
    for (const p of perfil.perto) {
      if (r.length >= (L < 560 ? 3 : 7) || p.h < perfil.max * 0.2) break;
      const x = M.e + (p.s / km) * (L - M.e - M.d), w = Math.max(p.nome.length * 7.4, 58) / 2 + 7, c = Math.max(w, Math.min(L - w, x));
      if (r.every((o) => c + w < o.esq || c - w > o.dir)) r.push({ nome: p.nome, h: p.h, x, esq: c - w, dir: c + w });
    }
    return r;
  }, [perfil, L, km, M.e, M.d]);
  let d = "", linha = "", dentro = false;
  perfil?.v.forEach((h, i) => { const x = X(i).toFixed(1); if (h < 0) { if (dentro) d += `L${X(i - 1).toFixed(1)} ${A - M.b}Z`; dentro = false; return; } const y = Y(h).toFixed(1); d += dentro ? `L${x} ${y}` : `M${x} ${A - M.b}L${x} ${y}`; linha += `${dentro ? "L" : "M"}${x} ${y}`; dentro = true; });
  if (dentro && perfil) d += `L${X(perfil.n).toFixed(1)} ${A - M.b}Z`;
  const doRato = (e: React.PointerEvent): P => { const r = mapa.current!.getBoundingClientRect(); return [Math.max(CAIXA.x, Math.min(CAIXA.x + CAIXA.w, CAIXA.x + ((e.clientX - r.left) / r.width) * CAIXA.w)), Math.max(-(CAIXA.y + CAIXA.h), Math.min(-CAIXA.y, -(CAIXA.y + ((e.clientY - r.top) / r.height) * CAIXA.h)))]; };
  const mover = (k: 0 | 1, p: P) => setPontas((v) => (k ? [v[0], p] : [p, v[1]]));
  const tecla = (k: 0 | 1) => (e: React.KeyboardEvent) => { const s = e.shiftKey ? 20 : 5, m: Record<string, P> = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] }, q = m[e.key]; if (q) { e.preventDefault(); mover(k, [pontas[k][0] + q[0], pontas[k][1] + q[1]]); } };
  const vEm = em !== null && perfil ? perfil.v[em] : null, pEm: P | null = em !== null && perfil ? [a[0] + ((b[0] - a[0]) * em) / perfil.n, a[1] + ((b[1] - a[1]) * em) / perfil.n] : null;
  const ponto = (v: number) => rgb(corAltitude(Math.max(1, v)));
  return (
    <section className="rl-corte" aria-labelledby="rl-corte" ref={seccao}>
      <TituloSeccao id="rl-corte">Corte o país por onde quiser<Info sobre="este corte"><Ler>Puxe os pontos A e B no mapa. O desenho ao lado é o terreno entre os dois, visto de lado: os altos são as serras. A altura está exagerada em relação ao comprimento, para se ver.</Ler>As altitudes são as do modelo europeu Copernicus, em quadrados de 750 metros, e por isso os cumes saem um pouco mais baixos no desenho do que na realidade. Os nomes e as altitudes escritas são os dos vértices geodésicos e dos pontos cotados da Direção-Geral do Território a menos de 2,5 quilómetros da linha. As alturas estão muito aumentadas em relação às distâncias.</Info></TituloSeccao>
      <div className="rl-corte-grelha">
        <div className="rl-corte-mapa">
          <MapaTerreno pais={pais} />
          <svg ref={mapa} viewBox={`${CAIXA.x} ${CAIXA.y} ${CAIXA.w} ${CAIXA.h}`} role="group" aria-label="Mapa com a linha do corte. Puxe as pontas para a mudar."
            onPointerDown={(e) => { const p = doRato(e), k = Math.hypot(p[0] - a[0], p[1] - a[1]) <= Math.hypot(p[0] - b[0], p[1] - b[1]) ? 0 : 1; arrasta.current = k; e.currentTarget.setPointerCapture(e.pointerId); mover(k, p); }}
            onPointerMove={(e) => { if (arrasta.current !== null) mover(arrasta.current, doRato(e)); }} onPointerUp={() => { arrasta.current = null; }} onPointerCancel={() => { arrasta.current = null; }}>
            <line className="rl-fio-fora" x1={a[0]} y1={-a[1]} x2={b[0]} y2={-b[1]} /><line className="rl-fio" x1={a[0]} y1={-a[1]} x2={b[0]} y2={-b[1]} />
            {pEm && <circle className="rl-fio-ponto" cx={pEm[0]} cy={-pEm[1]} r={5} />}
            {([a, b] as P[]).map((p, k) => <g key={k} className="rl-ponta" transform={`translate(${p[0]} ${-p[1]})`} tabIndex={0} role="button" aria-label={`Ponta ${k ? "B" : "A"} do corte. Use as setas para a mover.`} onKeyDown={tecla(k as 0 | 1)}><circle r={20} fill="transparent" /><circle r={11} /><text textAnchor="middle" y={5}>{k ? "B" : "A"}</text></g>)}
          </svg>
        </div>
        <div className="rl-corte-perfil">
          <div className="rl-passos">{PASSOS.map(([nome, p, q]) => <button key={nome} type="button" aria-pressed={p === a && q === b} onClick={() => setPontas([p, q])}>{nome}</button>)}</div>
          <div ref={caixa} className="rl-perfil">
            <svg width={L} height={A} viewBox={`0 0 ${L} ${A}`} role="img" aria-label={perfil ? `Perfil de ${n0(km)} quilómetros. O ponto mais alto é ${perfil.perto[0]?.nome ?? "sem nome"}, com ${metros(perfil.max)}.` : "A carregar o terreno"}
              onPointerMove={(e) => { if (!perfil) return; const r = e.currentTarget.getBoundingClientRect(); setEm(Math.max(0, Math.min(perfil.n, Math.round(((e.clientX - r.left - M.e) / (L - M.e - M.d)) * perfil.n)))); }} onPointerLeave={() => setEm(null)}>
              <defs><linearGradient id="rl-corte-cor" gradientUnits="userSpaceOnUse" x1={0} x2={0} y1={Y(0)} y2={Y(2000)}>{[0, 120, 300, 500, 800, 1100, 1500, 2000].map((h) => <stop key={h} offset={h / 2000} stopColor={ponto(h)} />)}</linearGradient></defs>
              {niveis.map((h) => <g key={h} className="rl-nivel"><line x1={0} x2={L} y1={Y(h)} y2={Y(h)} /></g>)}
              <path d={d} fill="url(#rl-corte-cor)" /><path className="rl-perfil-linha" d={linha} /><line className="rl-chao" x1={0} x2={L} y1={A - M.b} y2={A - M.b} />
              {niveis.filter((h) => !nomes.some((o) => o.esq < 62 && Math.abs(Y(o.h) - 28 - Y(h)) < 26)).map((h) => <text key={h} className="rl-nivel-nome" x={2} y={Y(h) - 5}>{metros(h)}</text>)}
              {em === null && nomes.map((p) => <g key={p.nome + p.x} className="rl-cume"><line x1={p.x} x2={p.x} y1={Y(p.h) - 4} y2={Math.max(38, Y(p.h) - 18)} /><text x={(p.esq + p.dir) / 2} y={Math.max(18, Y(p.h) - 38)} textAnchor="middle">{p.nome}</text><text className="rl-cume-h" x={(p.esq + p.dir) / 2} y={Math.max(33, Y(p.h) - 23)} textAnchor="middle">{metros(p.h)}</text></g>)}
              {em !== null && perfil && <g className="rl-olho"><line x1={X(em)} x2={X(em)} y1={M.t - 16} y2={A - M.b} />{vEm !== null && vEm >= 0 && <circle cx={X(em)} cy={Y(vEm)} r={6} />}<text x={Math.max(70, Math.min(L - 70, X(em)))} y={24} textAnchor="middle">{vEm !== null && vEm >= 0 ? metros(Math.round(vEm / 10) * 10) : "Fora do país"}</text></g>}
              <text className="rl-letra" x={M.e + 2} y={A - 6}>A</text><text className="rl-letra" x={L - M.d - 2} y={A - 6} textAnchor="end">B</text>
            </svg>
          </div>
          <dl className="rl-contas"><div><dt>Comprimento</dt><dd>{n0(km)} km</dd></div><div><dt>Ponto mais alto</dt><dd>{perfil ? metros(perfil.max) : "…"}</dd></div><div><dt>Altitude média</dt><dd>{perfil ? metros(perfil.media) : "…"}</dd></div></dl>
        </div>
      </div>
    </section>
  );
}
