"use client";

/**
 * As 308 câmaras numa só linha: cada ponto é uma câmara, no sítio do seu valor. Vê-se logo o grupo, as que fogem dele e onde
 * está a que se procura. A escala é logarítmica quando os valores vão de milhares a milhões (cada marca vale dez vezes a
 * anterior), e linear nas percentagens.
 */
import { useEffect, useMemo, useRef, useState } from "react";

import { enxame } from "@/lib/desenho";

import "./graficos.css";

export interface PontoCamara { codigo: string; nome: string; valor: number; href?: string }

export function NuvemCamaras({ pontos, formatar, log = false, destaque, rotulo, procurar = true, soma = "câmaras", grupo, nomeGrupo, ativo: ativoFora, aoAtivar }: {
  pontos: PontoCamara[];
  formatar: (v: number) => string;
  log?: boolean;
  /** Código de uma câmara para ficar marcada. */
  destaque?: string;
  rotulo: string;
  procurar?: boolean;
  /** O que se conta («câmaras», «concelhos»). */
  soma?: string;
  /** Os códigos de um grupo (os concelhos de um distrito): ficam a cor e os outros a cinzento. */
  grupo?: string[];
  nomeGrupo?: string;
  /** O ponto ativo partilhado com outro desenho (o mapa ao lado). */
  ativo?: string | null;
  aoAtivar?: (codigo: string | null) => void;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(1000);
  const [ativoDentro, setAtivoDentro] = useState<string | null>(null);
  const ativo = ativoFora !== undefined ? ativoFora : ativoDentro;
  const setAtivo = (c: string | null) => { setAtivoDentro(c); aoAtivar?.(c); };
  const doGrupo = useMemo(() => (grupo ? new Set(grupo) : null), [grupo]);
  const [texto, setTexto] = useState("");
  useEffect(() => {
    if (!caixa.current) return;
    const ro = new ResizeObserver(([e]) => setLargura(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(caixa.current);
    return () => ro.disconnect();
  }, []);
  const { lista, altura, marcas, xDe } = useMemo(() => {
    const vs = pontos.filter((p) => (log ? p.valor > 0 : true)).sort((a, b) => b.valor - a.valor);
    const f = (v: number) => (log ? Math.log10(v) : v);
    const lo = Math.min(...vs.map((p) => f(p.valor)));
    const hi = Math.max(...vs.map((p) => f(p.valor)));
    const [a, b] = log ? [Math.floor(lo * 2) / 2, Math.ceil(hi * 2) / 2] : [Math.min(0, lo), hi || 1];
    const m = 14;
    const x = (v: number) => m + ((f(v) - a) / (b - a || 1)) * (largura - 2 * m);
    // Muitos pontos no mesmo sítio fazem uma torre: encolhem até a nuvem caber numa altura razoável
    let r = Math.max(3, Math.min(6.5, largura / 150));
    let pts = vs.map((p) => ({ ...p, x: x(p.valor), r }));
    let y = enxame(pts, 0.8);
    while (Math.max(...y.map(Math.abs), 0) > 165 && r > 2.6) { r *= 0.85; pts = pts.map((p) => ({ ...p, r })); y = enxame(pts, 0.6); }
    const meio = Math.max(...y.map(Math.abs), 20) + r + 4;
    // Marcas: potências de dez na logarítmica; quatro ou cinco redondas na linear
    const ms: number[] = [];
    if (log) for (let q = Math.ceil(a); q <= b; q++) ms.push(10 ** q);
    else { const passo = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 25, 50, 100].find((s) => (b - a) / s <= 6) ?? 10 ** Math.floor(Math.log10(b - a)); for (let q = Math.ceil(a / passo) * passo; q <= b + 1e-9; q += passo) ms.push(q); }
    return { lista: pts.map((p, i) => ({ ...p, y: y[i] + meio, lugar: i + 1 })), altura: meio * 2, marcas: ms, xDe: x };
  }, [pontos, largura, log]);
  const norm = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const achado = texto.trim().length > 1 ? lista.find((p) => norm(p.nome).startsWith(norm(texto.trim()))) ?? lista.find((p) => norm(p.nome).includes(norm(texto.trim()))) : undefined;
  const marcado = lista.find((p) => p.codigo === (ativo ?? achado?.codigo ?? destaque));
  const mediana = lista.length ? lista[Math.floor(lista.length / 2)] : null;
  // Os nomes das pontas: a mais alta e a mais baixa, e a marcada
  const etiquetas = [lista[0], lista[lista.length - 1], marcado].filter((p, i, a): p is (typeof lista)[number] => !!p && a.findIndex((q) => q?.codigo === p.codigo) === i);
  const mais = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const [px, py] = [((e.clientX - r.left) / r.width) * largura, e.clientY - r.top];
    let melhor: string | null = null;
    let d = 18 ** 2;
    for (const p of lista) { const q = (p.x - px) ** 2 + (p.y - py) ** 2; if (q < d) { d = q; melhor = p.codigo; } }
    setAtivo(melhor);
  };
  return (
    <div className="nc" ref={caixa}>
      <div className="nc-topo">
        <p className="mc-quadro" aria-live="polite">
          {marcado
            ? <><b>{marcado.href ? <a href={marcado.href}>{marcado.nome}</a> : marcado.nome}</b><span>{formatar(marcado.valor)}, {marcado.lugar}.º valor mais alto de {lista.length}</span></>
            : texto.trim().length > 1 && !achado ? <span>Nenhum concelho com valor tem «{texto.trim()}» no nome.</span>
            : <span>Cada ponto é {soma === "câmaras" ? "uma câmara" : "um concelho"} do país{nomeGrupo && <>; a azul, os <b>{nomeGrupo}</b></>}. {mediana && <>Metade tem {formatar(mediana.valor)} ou mais.</>}</span>}
        </p>
        {procurar && (
          <label className="nc-procura" data-sem-imagem="">
            <span className="sr-only">Procurar</span>
            <input type="search" placeholder="Procurar concelho" value={texto} onChange={(e) => { setTexto(e.target.value); setAtivo(null); }} />
          </label>
        )}
      </div>
      <svg width={largura} height={altura + 46} viewBox={`0 0 ${largura} ${altura + 46}`} role="img" aria-label={`${rotulo}. ${lista.length} ${soma}, de ${lista.length ? `${formatar(lista[lista.length - 1].valor)} (${lista[lista.length - 1].nome}) a ${formatar(lista[0].valor)} (${lista[0].nome})` : "nenhuma"}.`} onPointerMove={mais} onPointerDown={mais} onPointerLeave={() => setAtivo(null)}>
        {marcas.map((m) => (
          <g key={m} className="bm-marca"><line x1={xDe(m)} x2={xDe(m)} y1={0} y2={altura} /><text x={Math.max(16, Math.min(largura - 16, xDe(m)))} y={altura + 38} textAnchor="middle">{formatar(m)}</text></g>
        ))}
        {(doGrupo ? [...lista].sort((a, b) => Number(doGrupo.has(a.codigo)) - Number(doGrupo.has(b.codigo))) : lista).map((p) => <circle key={p.codigo} cx={p.x} cy={p.y} r={p.r} className={`nc-ponto${doGrupo ? (doGrupo.has(p.codigo) ? " dentro" : " fora") : ""}${p.codigo === marcado?.codigo ? " ativo" : ""}`} />)}
        {etiquetas.map((p) => (
          <text key={p.codigo} className="nc-nome" x={Math.max(2, Math.min(largura - 2, p.x))} y={altura + 16} textAnchor={p.x > largura * 0.85 ? "end" : p.x < largura * 0.15 ? "start" : "middle"} data-marcado={p.codigo === marcado?.codigo || undefined}>{p.nome}</text>
        )).filter((_, i) => { const p = etiquetas[i]; return p.codigo === marcado?.codigo || !marcado || Math.abs(p.x - marcado.x) > 130; })}
        {marcado && <line className="nc-fio" x1={marcado.x} x2={marcado.x} y1={marcado.y + marcado.r} y2={altura + 3} />}
      </svg>
    </div>
  );
}
