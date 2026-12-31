"use client";

/**
 * O mesmo que os blocos, num mapa plano de Portugal continental: a cor é o número de pessoas e os nomes ficam no mar e do lado de Espanha, ligados
 * ao lugar por uma linha. Aproxima-se com os botões, a roda do rato ou os dedos (components/MapaZoom.tsx); de perto, aparecem os nomes dos concelhos.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { MapaZoom, type Lugar } from "@/components/MapaZoom";
import { anotar, silhueta } from "@/lib/anotacoesMapa";
import { area, centro, poligonos } from "@/lib/contornoBloco";

import type { Altura, Regiao } from "./Blocos";

/** A cor de um lugar, a mesma dos blocos. */
const corDe = (a: Altura, max: number, miudos: boolean) => {
  const t = a.casa + a.teto; if (a.estado) return `var(--bl-${a.estado})`; if (t <= 0) return "var(--bl-zero)";
  return `color-mix(in srgb, var(--bl-muito) ${(Math.pow(t / max, miudos ? 0.42 : 1) * 100).toFixed(1)}%, var(--bl-pouco))`;
};

/** A largura de um texto, em píxeis. */
let regua: CanvasRenderingContext2D | null = null;
const larguraDe = (texto: string, px: number, peso: number, letra: string) => { regua ??= document.createElement("canvas").getContext("2d"); if (!regua) return texto.length * px * 0.6; regua.font = `${peso} ${px}px ${letra}`; return regua.measureText(texto).width; };

/** O nome e o número por cima do lugar escolhido ou do que está debaixo do rato, sempre do mesmo tamanho. */
function Chapa({ x, y, nome, valor, u, forte, anotada }: { x: number; y: number; nome: string; valor: string; u: number; forte: boolean; anotada: boolean }) {
  const g = useRef<SVGGElement>(null), [w, setW] = useState(0);
  useLayoutEffect(() => { setW(Math.max(...Array.from(g.current?.querySelectorAll("text") ?? []).map((t) => t.getComputedTextLength())) * u + 26); }, [nome, valor, u]);
  return (
    <g transform={`translate(${x} ${y})`} className="sab-chapa" data-forte={forte || undefined} data-anotada={anotada || undefined} aria-hidden="true">
      <g className="mapa-zoom-fixo" ref={g}>
        <g transform={`scale(${1 / u})`}><rect x={-w / 2} y={-60} width={w} height={48} rx={14} /><path d="M-6-12.500h12L0-4z" /></g>
        <text y={-41 / u} fontSize={13 / u}>{nome}</text><text y={-20.5 / u} fontSize={18 / u} data-valor="">{valor}</text>
      </g>
    </g>
  );
}

export function Plano({ regioes, alturas, max, escolhida, aoEscolher, rotulo, etiqueta, comNome, base, miudos = false }: {
  regioes: Regiao[]; alturas: Altura[]; max: number; escolhida: number | null; aoEscolher: (i: number | null) => void; rotulo: string;
  /** O número escrito em cada nome e os lugares que têm o nome sempre à vista, por ordem de importância. */
  etiqueta: (i: number) => string; comNome: number[];
  base: string[]; miudos?: boolean;
}) {
  const caixa = useRef<HTMLDivElement>(null), [[L, A], setTamanho] = useState<[number, number]>([0, 0]), [sobre, setSobre] = useState<number | null>(null);
  useEffect(() => {
    const el = caixa.current; if (!el) return;
    const ro = new ResizeObserver(() => setTamanho([el.clientWidth, el.clientHeight])); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const s = useMemo(() => silhueta(base.map((d) => poligonos(d)[0])), [base]);
  const meios = useMemo(() => regioes.map((g) => { const p = poligonos(g.d)[0], [x, y] = centro(p); return { x, y, r: Math.sqrt(Math.abs(area(p)) / Math.PI) }; }), [regioes]);
  const lugares = useMemo<Lugar[] | undefined>(() => (miudos ? regioes.flatMap((g, i) => (i === escolhida ? [] : [{ nome: g.nome, ...meios[i] }])) : undefined), [miudos, regioes, meios, escolhida]);

  const estreito = L < 620, margem = estreito ? 46 : 120, u = Math.max(0.1, Math.min((A - 16) / (s.y1 - s.y0), (L - margem * 2) / (s.x1 - s.x0))), vw = L / u, vh = A / u, vx = (s.x0 + s.x1) / 2 - vw / 2, vy = (s.y0 + s.y1) / 2 - vh / 2;
  const notas = useMemo(() => {
    if (!L) return [];
    const letra = estreito ? 12.5 : 14.5, valor = estreito ? 18 : 23, fonte = getComputedStyle(caixa.current!).fontFamily;
    return anotar(s, comNome.map((i) => { const n = estreito ? regioes[i].curto : regioes[i].nome; return { i, x: meios[i].x, y: meios[i].y, w: (Math.max(larguraDe(n, letra, 480, fonte), larguraDe(etiqueta(i).replace(/\d/g, "0"), valor, 650, fonte) * 1.06, miudos ? 0 : 78) + 2) / u, h: (letra + valor + (miudos ? 6 : 20)) / u }; }),
      [vx + 1 / u, vx + vw - 1 / u, vy + 2 / u, vy + vh - 2 / u], (estreito ? 9 : 16) / u, 44 / u, miudos ? [vx, vy + vh - 104 / u, vx + 52 / u, vy + vh] : undefined).map((n) => ({ ...n, letra: letra / u, valor: valor / u }));
  }, [L, s, comNome, regioes, meios, etiqueta, estreito, miudos, u, vx, vy, vw, vh]);
  const anotadas = new Set(notas.map((n) => n.i)), chapas = [...new Set([escolhida, sobre])].filter((i): i is number => i !== null && i < regioes.length);
  const de = (e: React.SyntheticEvent) => { const v = (e.target as Element).getAttribute("data-i"); return v === null ? null : Number(v); };

  return (
    <div className="sab-plano" ref={caixa} data-sem-movimento="" data-regioes={miudos ? undefined : ""} data-escolhida={escolhida === null ? undefined : ""}>
      {L > 0 && (
        <MapaZoom vista={[vx, vy, vw, vh]} max={miudos ? 9 : 2.5} lugares={lugares} role="group" aria-label={rotulo}
          porCima={chapas.map((i) => <Chapa key={i} x={meios[i].x} y={meios[i].y} nome={regioes[i].nome} valor={etiqueta(i)} u={u} forte={i === escolhida} anotada={anotadas.has(i)} />)}>
          <g className="sab-pl-placa" aria-hidden="true">{base.map((d, i) => <path key={i} d={d} />)}</g>
          <g className="sab-pl-formas" aria-hidden="true" onClick={(e) => { const i = de(e); if (i !== null) aoEscolher(i === escolhida ? null : i); }} onPointerOver={(e) => { if (e.pointerType === "mouse") setSobre(de(e)); }} onPointerLeave={() => setSobre(null)}>
            {regioes.map((g, i) => <path key={g.id} data-i={i} data-aqui={i === escolhida || undefined} d={g.d} fillRule="evenodd" style={{ fill: corDe(alturas[i], max, miudos) }} />)}
          </g>
          <g className="sab-pl-realce" aria-hidden="true">{chapas.map((i) => <path key={i} d={regioes[i].d} data-forte={i === escolhida || undefined} />)}</g>
          <g className="sab-pl-notas">
            {notas.map((n, q) => { const l = n.lado === "e" ? -1 : 1, a = alturas[n.i], t = a.casa + a.teto || 1, b = 78 / u, topo = n.ty - n.h / 2, bx = n.lado === "e" ? n.tx - b : n.tx, by = topo + n.letra + n.valor + 7 / u; return (
              <g key={regioes[n.i].id} role="button" tabIndex={0} aria-pressed={escolhida === n.i} aria-label={`${regioes[n.i].nome}: ${etiqueta(n.i)}`} data-sobre={sobre === n.i || undefined} style={{ "--q": q } as React.CSSProperties}
                onClick={() => aoEscolher(escolhida === n.i ? null : n.i)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setSobre(n.i); }} onPointerLeave={() => setSobre(null)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); aoEscolher(escolhida === n.i ? null : n.i); } }}>
                <rect className="sab-pl-alvo" x={n.lado === "e" ? n.tx - n.w : n.tx} y={topo} width={n.w} height={n.h} />
                <path className="sab-pl-fio" d={`M${n.tx - (l * 7) / u} ${n.ty}L${n.x} ${n.y}`} pathLength={1} strokeWidth={1.5 / u} /><circle cx={n.x} cy={n.y} r={3.4 / u} />
                <text x={n.tx} y={topo + n.letra * 0.86} fontSize={n.letra} textAnchor={n.lado === "e" ? "end" : "start"}>{estreito ? regioes[n.i].curto : regioes[n.i].nome}</text>
                <text x={n.tx} y={topo + n.letra + n.valor * 0.9} fontSize={n.valor} textAnchor={n.lado === "e" ? "end" : "start"} data-valor="">{etiqueta(n.i)}</text>
                {!miudos && <><rect className="sab-pl-teto" x={bx} y={by} width={(b * a.teto) / t - 1 / u} height={6 / u} rx={2.5 / u} /><rect className="sab-pl-casa" x={bx + (b * a.teto) / t + 1 / u} y={by} width={(b * a.casa) / t - 1 / u} height={6 / u} rx={2.5 / u} /></>}
              </g>
            ); })}
          </g>
        </MapaZoom>
      )}
    </div>
  );
}
