"use client";

/**
 * Um valor por dia, em muitos anos: cada linha é um ano e cada risco um dia, de janeiro a dezembro. Quanto mais escuro, mais alto;
 * os dias mais extremos ficam a vermelho. Passar mostra o dia; carregar escolhe-o.
 */
import { useMemo, useRef, useState } from "react";

import { diaSemana, extenso, indiceDe, isoDe, limites, MESES_EIXO } from "@/lib/dias";
import { useLargura } from "@/lib/useLargura";

import "./graficos.css";

const CORES = ["var(--mapa-1)", "var(--mapa-2)", "var(--mapa-3)", "var(--mapa-4)", "var(--mapa-5)", "var(--cdd-extremo)"];
const nn = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" });
const INICIOS = [0, 31, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335, 366];

export function CodigoDias({ inicio, valores, dia, aoEscolher, formatar, rotulo, legenda }: {
  inicio: string; valores: (number | null)[]; dia: number; aoEscolher: (k: number) => void;
  /** O valor com a unidade. */
  formatar: (v: number) => string;
  rotulo: string;
  /** O que se lê ao lado das cores, ex.: «minutos de espera». */
  legenda: string;
}) {
  const [caixa, W] = useLargura<HTMLDivElement>(1100);
  const [passar, setPassar] = useState<{ k: number; x: number; y: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const estreito = W < 620, lado = estreito ? 34 : 46, topo = 22, alto = estreito ? 21 : 27, L = W - lado, lim = useMemo(() => limites(valores), [valores]);
  const anos = useMemo(() => { const a0 = Number(inicio.slice(0, 4)), a1 = Number(isoDe(inicio, valores.length - 1).slice(0, 4)); return Array.from({ length: a1 - a0 + 1 }, (_, i) => a1 - i); }, [inicio, valores.length]);
  const classe = (v: number) => { let c = 0; while (c < lim.length && v >= lim[c]) c++; return c ? Math.min(c + (CORES.length - 1 - lim.length), CORES.length - 1) : 0; };
  // A posição no ano conta sempre com 29 de fevereiro, para o mesmo dia ficar na mesma coluna em todos os anos
  const coluna = (iso: string) => INICIOS[Number(iso.slice(5, 7)) - 1] + Number(iso.slice(8, 10)) - 1;
  const x = (c: number) => lado + (c / 366) * L, y = (a: number) => topo + anos.indexOf(a) * alto;
  const riscos = useMemo(() => {
    const m = new Map<string, string>();
    valores.forEach((v, k) => {
      if (v === null) return;
      const iso = isoDe(inicio, k), a = Number(iso.slice(0, 4)), c = coluna(iso), x0 = x(c), x1 = x(c + 1), ch = String(classe(v));
      m.set(ch, `${m.get(ch) ?? ""}M${x0.toFixed(2)} ${y(a)}H${(x1 + 0.15).toFixed(2)}v${alto - 3}H${x0.toFixed(2)}z`);
    });
    return [...m];
  }, [valores, inicio, W, lim]); // eslint-disable-line react-hooks/exhaustive-deps
  const achar = (e: React.PointerEvent | React.MouseEvent): { k: number; x: number; y: number } | null => {
    const r = svg.current!.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, a = anos[Math.floor((py - topo) / alto)], c = Math.floor(((px - lado) / L) * 366);
    if (!a || c < 0 || c > 365) return null;
    const m = INICIOS.findIndex((i, q) => c >= i && c < INICIOS[q + 1]), d = c - INICIOS[m] + 1, iso = `${a}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`, k = indiceDe(inicio, iso);
    return isoDe(inicio, k) === iso && valores[k] !== undefined && valores[k] !== null ? { k, x: px, y: y(a) } : null;
  };
  const marca = (k: number, cls: string) => { const iso = isoDe(inicio, k); return <rect className={cls} x={x(coluna(iso)) - 1.5} y={y(Number(iso.slice(0, 4))) - 2} width={L / 366 + 3} height={alto + 1} rx={2} />; };
  const p = passar, isoP = p ? isoDe(inicio, p.k) : "";
  return (
    <div ref={caixa} className="cdd" data-sem-dica>
      <svg ref={svg} data-denso width={W} height={topo + anos.length * alto} viewBox={`0 0 ${W} ${topo + anos.length * alto}`} role="img" aria-label={rotulo}
        onPointerMove={(e) => setPassar(achar(e))} onPointerLeave={() => setPassar(null)} onClick={(e) => { const a = achar(e); if (a) aoEscolher(a.k); }}>
        {MESES_EIXO.map((m, i) => <text key={m} x={(x(INICIOS[i]) + x(INICIOS[i + 1])) / 2} y={13} textAnchor="middle">{estreito ? m[0].toUpperCase() : m}</text>)}
        {anos.map((a) => <text key={a} className="ano" x={0} y={y(a) + alto / 2 + 3}>{a}</text>)}
        {riscos.map(([c, d]) => <path key={c} d={d} fill={CORES[Number(c)]} shapeRendering="crispEdges" />)}
        {INICIOS.slice(1, 12).map((i) => <line key={i} x1={x(i)} x2={x(i)} y1={topo} y2={topo + anos.length * alto - 3} className="mes" />)}
        {valores[dia] != null && marca(dia, "escolhido")}
        {p && p.k !== dia && marca(p.k, "passar")}
      </svg>
      {p && <div className="cdd-dica" style={{ left: Math.min(Math.max(p.x, 92), W - 92), top: p.y }}><small>{diaSemana(isoP)}, {extenso(isoP)}</small><b>{formatar(valores[p.k]!)}</b></div>}
      <p className="cdd-legenda"><span>{legenda}:</span>{CORES.filter((_, i) => i === 0 || i >= CORES.length - lim.length).map((c, i) => <span key={c}><i style={{ background: c }} />{i === 0 ? `até ${nn(lim[0])}` : i === lim.length ? `${nn(lim[i - 1])} ou mais` : `${nn(lim[i - 1])} a ${nn(lim[i])}`}</span>)}</p>
    </div>
  );
}
