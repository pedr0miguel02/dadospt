"use client";

/**
 * Atlas dos concelhos: dois indicadores à escolha, um em cada eixo, e os 308 concelhos como pontos. Ao passar
 * o rato (ou tocar) num ponto, lê-se o concelho e os dois valores; um concelho escolhido fica em destaque. Os
 * valores são os publicados (o período mais recente de cada indicador), sem retas nem contas do site.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import Link from "@/components/Ligacao";
import { ListaPendente, type OpcaoLista } from "@/components/ListaPendente";
import { numero, valorComUnidade } from "@/lib/formato";
import { periodoLongo } from "@/lib/periodos";
import type { Frequencia } from "@/lib/tipos";

export interface IndicadorAtlas { id: string; nome: string; tema: string; temaNome: string; unidade: string; casas: number; frequencia: Frequencia; href: string }
export interface ConcelhoAtlas { codigo: string; nome: string; slug: string; distrito: string }

interface Serie { periodo: string; valores: Record<string, number> }

const cache = new Map<string, Promise<Serie | null>>();
function carregar(id: string): Promise<Serie | null> {
  if (!cache.has(id)) {
    cache.set(id, fetch(`/dados/mapa/${id}`).then((r) => (r.ok ? r.json() : null)).then((m: { periodos: string[]; valores: Record<string, Record<string, number>> } | null) => {
      if (!m) return null;
      // O período mais recente com valores para quase todos os concelhos
      for (let k = m.periodos.length - 1; k >= 0; k--) {
        const v = m.valores[m.periodos[k]] ?? {};
        if (Object.keys(v).length >= 250) return { periodo: m.periodos[k], valores: v };
      }
      const p = m.periodos[m.periodos.length - 1];
      return { periodo: p, valores: m.valores[p] ?? {} };
    }).catch(() => null));
  }
  return cache.get(id)!;
}

function passos(min: number, max: number, n = 7): number[] {
  const bruto = (max - min) / n || 1;
  const pot = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * pot).find((p) => p >= bruto) ?? 10 * pot;
  const res: number[] = [];
  for (let v = Math.ceil(min / passo) * passo; v <= max + 1e-9; v += passo) res.push(Number(v.toPrecision(12)));
  return res;
}
const curto = (v: number) => {
  const a = Math.abs(v);
  if (a >= 1e6) return `${numero(v / 1e6, a >= 1e7 ? 0 : 1)} M`;
  if (a >= 1e4) return `${numero(v / 1e3, 0)} mil`;
  return numero(v, a < 10 && !Number.isInteger(v) ? 1 : 0);
};

const REGIOES: Record<string, string> = { "20": "Açores", "30": "Madeira" };

export function Atlas({ indicadores, concelhos, x0, y0 }: { indicadores: IndicadorAtlas[]; concelhos: ConcelhoAtlas[]; x0: string; y0: string }) {
  const [ix, setIx] = useState(x0);
  const [iy, setIy] = useState(y0);
  const [sx, setSx] = useState<Serie | null>(null);
  const [sy, setSy] = useState<Serie | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  const [destaque, setDestaque] = useState<string>("");
  const [log, setLog] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(900);
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => setW(Math.max(300, Math.round(el.clientWidth)));
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => { let vivo = true; setSx(null); carregar(ix).then((s) => vivo && setSx(s)); return () => { vivo = false; }; }, [ix]);
  useEffect(() => { let vivo = true; setSy(null); carregar(iy).then((s) => vivo && setSy(s)); return () => { vivo = false; }; }, [iy]);

  const IX = indicadores.find((i) => i.id === ix)!;
  const IY = indicadores.find((i) => i.id === iy)!;
  const opcoes: OpcaoLista[] = indicadores.map((i) => ({ valor: i.id, rotulo: i.nome, grupo: i.temaNome, tema: i.tema }));
  const pontos = useMemo(() => (sx && sy
    ? concelhos.flatMap((c) => (sx.valores[c.codigo] !== undefined && sy.valores[c.codigo] !== undefined ? [{ c, x: sx.valores[c.codigo], y: sy.valores[c.codigo] }] : []))
    : []), [sx, sy, concelhos]);
  const podeLog = pontos.length > 0 && pontos.every((p) => p.x > 0 && p.y > 0);
  const usarLog = log && podeLog;
  const H = W < 560 ? 360 : 520;
  const M = { e: W < 560 ? 46 : 64, d: 18, c: 18, b: 46 };
  const f = (v: number) => (usarLog ? Math.log10(v) : v);
  const xs = pontos.map((p) => f(p.x));
  const ys = pontos.map((p) => f(p.y));
  const [xmin, xmax] = xs.length ? [Math.min(...xs), Math.max(...xs)] : [0, 1];
  const [ymin, ymax] = ys.length ? [Math.min(...ys), Math.max(...ys)] : [0, 1];
  const fx = (v: number) => M.e + ((f(v) - xmin) / (xmax - xmin || 1)) * (W - M.e - M.d);
  const fy = (v: number) => M.c + (1 - (f(v) - ymin) / (ymax - ymin || 1)) * (H - M.c - M.b);
  const marcas = (min: number, max: number) => (usarLog
    ? Array.from({ length: Math.floor(max) - Math.ceil(min) + 1 }, (_, k) => 10 ** (Math.ceil(min) + k))
    : passos(min, max));
  const marcasX = marcas(xmin, xmax);
  const marcasY = marcas(ymin, ymax);
  // Os extremos de cada eixo ficam com o nome
  const extremos = new Set<string>();
  if (pontos.length) {
    for (const k of ["x", "y"] as const) {
      const ord = [...pontos].sort((a, b) => a[k] - b[k]);
      extremos.add(ord[0].c.codigo);
      extremos.add(ord[ord.length - 1].c.codigo);
    }
  }
  const perto = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const py = ((e.clientY - r.top) / r.height) * H;
    let melhor: { c: string; d: number } | null = null;
    for (const p of pontos) {
      const d = Math.hypot(fx(p.x) - px, fy(p.y) - py);
      if (!melhor || d < melhor.d) melhor = { c: p.c.codigo, d };
    }
    return melhor && melhor.d < 22 ? melhor.c : null;
  };
  const ativo = sobre ?? (destaque || null);
  const pa = pontos.find((p) => p.c.codigo === ativo);
  const fmtX = (v: number) => valorComUnidade(v, IX.unidade, IX.casas);
  const fmtY = (v: number) => valorComUnidade(v, IY.unidade, IY.casas);
  const ordenados = [...pontos].sort((a, b) => (a.c.codigo === ativo ? 1 : b.c.codigo === ativo ? -1 : 0));
  return (
    <div className="atlas">
      <div className="atlas-escolhas">
        <ListaPendente rotulo="Na horizontal" opcoes={opcoes} valor={ix} onMudar={setIx} procurar />
        <button type="button" className="atlas-trocar" onClick={() => { setIx(iy); setIy(ix); }} aria-label="Trocar os eixos">⇄</button>
        <ListaPendente rotulo="Na vertical" opcoes={opcoes} valor={iy} onMudar={setIy} procurar />
      </div>
      <div className="atlas-opcoes">
        <ListaPendente
          rotulo="Destacar"
          opcoes={concelhos.map((c) => ({ valor: c.codigo, rotulo: c.nome }))}
          valor={destaque}
          onMudar={setDestaque}
          procurar
          vazio="Destacar um concelho"
        />
        <label className={`atlas-log${podeLog ? "" : " desligado"}`}>
          <input type="checkbox" checked={usarLog} disabled={!podeLog} onChange={(e) => setLog(e.target.checked)} />
          Escala logarítmica
        </label>
      </div>
      <div className="atlas-quadro" aria-live="polite">
        {pa ? (
          <p>
            <b>{pa.c.nome}</b>{REGIOES[pa.c.distrito] ? ` (${REGIOES[pa.c.distrito]})` : ""}: {IX.nome.toLowerCase()} {fmtX(pa.x)}; {IY.nome.toLowerCase()} {fmtY(pa.y)}.{" "}
            <Link href={`/concelhos/${pa.c.slug}`}>Abrir o concelho</Link>
          </p>
        ) : <p className="atlas-ajuda">{sx && sy ? `${pontos.length} concelhos com os dois valores. Passe o rato ou toque num ponto.` : "A carregar os valores…"}</p>}
      </div>
      <div ref={caixa} className="atlas-grafico">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Concelhos por ${IX.nome} (horizontal) e ${IY.nome} (vertical)`}
          onPointerMove={(e) => setSobre(perto(e))}
          onPointerLeave={() => setSobre(null)}
          onPointerDown={(e) => { const c = perto(e); if (c) setDestaque(c); }}
        >
          {marcasY.map((v) => (
            <g key={`y${v}`}>
              <line className="atlas-grelha" x1={M.e} x2={W - M.d} y1={fy(v)} y2={fy(v)} />
              <text className="atlas-eixo" x={M.e - 8} y={fy(v) + 4} textAnchor="end">{curto(v)}</text>
            </g>
          ))}
          {marcasX.map((v) => (
            <g key={`x${v}`}>
              <line className="atlas-grelha" x1={fx(v)} x2={fx(v)} y1={M.c} y2={H - M.b} />
              <text className="atlas-eixo" x={fx(v)} y={H - M.b + 18} textAnchor="middle">{curto(v)}</text>
            </g>
          ))}
          {ordenados.map((p) => {
            const ilha = REGIOES[p.c.distrito];
            const a = p.c.codigo === ativo;
            return (
              <circle
                key={p.c.codigo}
                className={`atlas-ponto${ilha ? ` atlas-${p.c.distrito === "20" ? "acores" : "madeira"}` : ""}${a ? " ativo" : ""}`}
                cx={fx(p.x)}
                cy={fy(p.y)}
                r={a ? 7 : 4.2}
              />
            );
          })}
          {pontos.filter((p) => extremos.has(p.c.codigo) || p.c.codigo === ativo).map((p) => {
            const x = fx(p.x);
            const fim = x > W * 0.75;
            return (
              <text key={`n${p.c.codigo}`} className={`atlas-nome${p.c.codigo === ativo ? " ativo" : ""}`} x={x + (fim ? -9 : 9)} y={fy(p.y) + 4} textAnchor={fim ? "end" : "start"}>
                {p.c.nome}
              </text>
            );
          })}
        </svg>
        <p className="atlas-rotulo-x">{IX.nome}{sx ? `, ${periodoLongo(sx.periodo, IX.frequencia)}` : ""}{IX.unidade ? ` (${IX.unidade})` : ""}</p>
        <p className="atlas-rotulo-y">{IY.nome}{sy ? `, ${periodoLongo(sy.periodo, IY.frequencia)}` : ""}{IY.unidade ? ` (${IY.unidade})` : ""}</p>
      </div>
      <p className="atlas-legenda" aria-hidden="true">
        <span><i className="atlas-chave-cont" />Continente</span>
        <span><i className="atlas-chave-acores" />Açores</span>
        <span><i className="atlas-chave-madeira" />Madeira</span>
      </p>
      <p className="ranking-nota">
        Fonte: INE e as outras fontes de cada indicador (<Link href={IX.href}>{IX.nome}</Link>; <Link href={IY.href}>{IY.nome}</Link>). Cada indicador
        no período mais recente com valores para quase todos os concelhos; os dois períodos podem ser diferentes.
      </p>
    </div>
  );
}
