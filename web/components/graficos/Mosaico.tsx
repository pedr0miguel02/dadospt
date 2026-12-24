"use client";

/**
 * O mosaico: um todo partido em azulejos do mesmo tamanho, cada um com a mesma quantia, e cada parte com a sua cor. Conta-se
 * em vez de se medir. Usa-se só quando os azulejos juntos fazem um total (as contas do Estado, cem euros, os 230 deputados,
 * um salário), nunca em linhas, mapas ou comparações entre valores.
 *
 * Enche-se por colunas, da esquerda para a direita; um azulejo que cai entre duas partes reparte-se na proporção certa. Os
 * quartos de círculo juntam-se quatro a quatro. Quando os valores mudam, só viram os azulejos que mudaram de parte.
 *
 * Com `lugares` (o total mais alto da série), o quadro tem sempre o mesmo tamanho: os azulejos por encher ficam à vista,
 * apagados, e o que muda de ano para ano é só quantos estão cheios.
 */
import { useEffect, useMemo, useRef, useState } from "react";

import "./mosaico.css";

export type CorMosaico = "azul" | "coral" | "marinho" | "amarelo" | "ceu" | "verde" | "vinho" | "palido" | "relva" | "nuvem" | "cinza";
export interface ParteMosaico { id: string; nome: string; valor: number; cor?: CorMosaico; /** Cores próprias (os partidos). */ tinta?: string; dica?: string }

const cores = (p: ParteMosaico): [string, string] => (p.tinta ? [p.tinta, `color-mix(in srgb, ${p.tinta} 62%, #fff)`] : [`var(--mz-${p.cor ?? "azul"})`, `var(--mz-${p.cor ?? "azul"}-2)`]);
const f = (v: number) => Math.round(v * 1000) / 1000;
/** Uma parte em destaque, ou várias (o simulador de maioria); sem nenhuma, vê-se tudo por igual. */
type Destaque = string | null | Set<string>;
const apagada = (d: Destaque, id: string) => (d instanceof Set ? d.size > 0 && !d.has(id) : d !== null && d !== id) || undefined;

interface Peca { x: number; y: number; bocados: { p: ParteMosaico; y0: number; h: number }[]; chave: string }

function repartir(partes: ParteMosaico[], peca: number, linhas: number, lugares = 0): { pecas: Peca[]; vazios: [number, number][]; colunas: number } {
  const com = partes.filter((p) => p.valor > 0);
  const total = com.reduce((s, p) => s + p.valor, 0);
  const n = Math.max(1, Math.ceil(total / peca - 1e-6));
  const limites: { p: ParteMosaico; de: number; ate: number }[] = [];
  let a = 0;
  for (const p of com) { limites.push({ p, de: a, ate: a + p.valor }); a += p.valor; }
  const pecas = Array.from({ length: n }, (_, i) => {
    const t0 = i * peca, t1 = t0 + peca;
    const bocados = limites.flatMap(({ p, de, ate }) => {
      const m0 = Math.max(de, t0), m1 = Math.min(ate, t1);
      return m1 - m0 > peca * 0.004 ? [{ p, y0: (m0 - t0) / peca, h: (m1 - m0) / peca }] : [];
    });
    return { x: Math.floor(i / linhas), y: i % linhas, bocados, chave: `${i}-${bocados.map((b) => b.p.id + b.h.toFixed(2)).join("-")}` };
  });
  const colunas = Math.ceil(Math.max(n, Math.ceil(lugares / peca - 1e-6)) / linhas);
  const vazios = lugares ? Array.from({ length: colunas * linhas - n + 1 }, (_, i): [number, number] => [Math.floor((n - 1 + i) / linhas), (n - 1 + i) % linhas]) : [];
  return { pecas, vazios, colunas };
}

/** Um quarto de círculo com o centro no canto que o junta aos três vizinhos. */
function quarto(x: number, y: number): string {
  const [cx, cy, sx, sy] = [[1, 1, -1, -1], [0, 1, 1, -1], [1, 0, -1, 1], [0, 0, 1, 1]][(x % 2) + 2 * (y % 2)];
  return `M${cx} ${cy}h${sx}A1 1 0 0 ${sx * sy > 0 ? 1 : 0} ${cx} ${cy + sy}z`;
}

function Desenho({ partes, peca, linhas, lugares, classe, destaque, aoPassar }: { partes: ParteMosaico[]; peca: number; linhas: number; lugares?: number; classe: string; destaque: Destaque; aoPassar?: (id: string | null) => void }) {
  const { pecas, vazios, colunas } = useMemo(() => repartir(partes, peca, linhas, lugares), [partes, peca, linhas, lugares]);
  return (
    <svg className={`azj-desenho ${classe}`} viewBox={`0 0 ${colunas} ${linhas}`} aria-hidden="true" onPointerLeave={() => aoPassar?.(null)}>
      {vazios.map(([x, y]) => <g key={`v${x}-${y}`} className="azj-vazio" transform={`translate(${x} ${y})`}><rect width={1.006} height={1.006} /><path d={quarto(x, y)} /></g>)}
      {pecas.map((q) => (
        <g key={q.chave} className="azj-peca" style={{ "--i": q.x + q.y * 0.35 } as React.CSSProperties}>
          {q.bocados.map((b) => {
            const [fundo, tom] = cores(b.p);
            const inteiro = b.h > 0.996;
            const forma = <><rect width={1.006} height={1.006} fill={fundo} /><path d={quarto(q.x, q.y)} fill={tom} /></>;
            return (
              <g key={b.p.id} className="azj-bocado" data-apagado={apagada(destaque, b.p.id)} data-dica={b.p.dica} onPointerEnter={() => aoPassar?.(b.p.id)}>
                {inteiro ? <g transform={`translate(${q.x} ${q.y})`}>{forma}</g> : (
                  <svg x={q.x} y={f(q.y + b.y0)} width={1.006} height={f(b.h + 0.006)} viewBox={`0 ${f(b.y0)} 1.006 ${f(b.h + 0.006)}`}>{forma}</svg>
                )}
              </g>
            );
          })}
        </g>
      ))}
    </svg>
  );
}

export function Mosaico({ partes, peca, linhas, linhasTelemovel, lugares, rotulo, destaque = null, aoPassar }: {
  partes: ParteMosaico[];
  /** Quanto vale cada azulejo, na unidade dos valores. */
  peca: number;
  /** Azulejos de alto, no computador e no telemóvel. */
  linhas: number;
  linhasTelemovel: number;
  /** O total que enche o quadro todo (por omissão, o destas partes). */
  lugares?: number;
  rotulo: string;
  destaque?: Destaque;
  aoPassar?: (id: string | null) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visto, setVisto] = useState<"" | "espera" | "sim">("");
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.8) { setVisto("sim"); return; }
    setVisto("espera");
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisto("sim"); obs.disconnect(); } }, { threshold: 0.18 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <div className="azj" ref={ref} role="img" aria-label={rotulo} data-visto={visto || undefined}>
      <Desenho partes={partes} peca={peca} linhas={linhas} lugares={lugares} classe="azj-largo" destaque={destaque} aoPassar={aoPassar} />
      <Desenho partes={partes} peca={peca} linhas={linhasTelemovel} lugares={lugares} classe="azj-estreito" destaque={destaque} aoPassar={aoPassar} />
    </div>
  );
}

/** A legenda de um mosaico: a cor, o valor e o nome de cada parte. */
export function LegendaMosaico({ partes, formatar, destaque = null, aoPassar, aoEscolher }: { partes: ParteMosaico[]; formatar: (v: number) => string; destaque?: Destaque; aoPassar?: (id: string | null) => void; aoEscolher?: (id: string) => void }) {
  return (
    <ul className="azj-legenda" onPointerLeave={() => aoPassar?.(null)}>
      {partes.filter((p) => p.valor > 0).map((p) => {
        const dentro = <><i style={{ background: cores(p)[0] }} aria-hidden="true" /><b>{formatar(p.valor)}</b><span>{p.nome}</span></>;
        return <li key={p.id} data-apagado={apagada(destaque, p.id)} onPointerEnter={() => aoPassar?.(p.id)}>{aoEscolher ? <button type="button" onClick={() => aoEscolher(p.id)}>{dentro}</button> : dentro}</li>;
      })}
    </ul>
  );
}
