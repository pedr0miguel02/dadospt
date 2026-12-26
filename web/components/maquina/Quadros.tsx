"use client";

/** Os indicadores em pequenos gráficos, todos presos ao mesmo ano: passar por um deles muda o ano em toda a página. */
import { TituloSeccao } from "@/components/TituloSeccao";
import { memo, useMemo, useRef } from "react";

import Link from "@/components/Ligacao";
import { numero } from "@/lib/formato";
import { GRUPOS_MAQUINA, type SerieMaquina } from "@/lib/maquinaTipos";

const W = 300, A = 62;

export const valorEm = (s: SerieMaquina, a: number): number | null => s.v[a - s.de] ?? null;
export const escrever = (s: SerieMaquina, v: number) => `${numero(v, s.c)}${s.s}`;
/** «% do emprego» não cabe ao lado de cada valor: fica «%» no valor e «% do emprego» no nome. */
const partes = (s: SerieMaquina): [curto: string, base: string] => { const m = /^(\s*[%‰])\s(.+)$/.exec(s.s); return m ? [m[1], `${m[1].trim()} ${m[2]}`] : [s.s, ""]; };
/** O último ano com valor até ao ano pedido (o ano de comparação pode ainda não ter saído). */
export function ateAo(s: SerieMaquina, a: number): number | null {
  for (let x = Math.min(a, s.de + s.v.length - 1); x >= s.de; x--) if (valorEm(s, x) !== null) return x;
  return null;
}

const Quadro = memo(function Quadro({ s, ano, com, min, max, onAno }: { s: SerieMaquina; ano: number; com: number; min: number; max: number; onAno: (a: number) => void }) {
  const caixa = useRef<HTMLDivElement>(null);
  const { linha, area, y } = useMemo(() => {
    const vs = s.v.filter((v): v is number => v !== null);
    let lo = Math.min(...vs), hi = Math.max(...vs);
    if (lo > 0 && lo < hi * 0.55) lo = 0;
    if (hi === lo) hi = lo + 1;
    const fy = (v: number) => 4 + (1 - (v - lo) / (hi - lo)) * (A - 8);
    const fx = (a: number) => ((a - min) / (max - min)) * W;
    let d = "", ar = "", aberto = false, x0 = 0, ult = 0;
    const falhas = vs.length < s.v.length * 0.5; // séries de poucos em poucos anos (censos): a linha une os pontos
    s.v.forEach((v, i) => {
      const x = fx(s.de + i);
      if (v === null) { if (aberto && !falhas) { ar += `L${ult.toFixed(1)} ${A}L${x0.toFixed(1)} ${A}Z`; aberto = false; } return; }
      const p = `${x.toFixed(1)} ${fy(v).toFixed(1)}`;
      if (!aberto) { d += `M${p}`; ar += `M${p}`; x0 = x; aberto = true; } else { d += `L${p}`; ar += `L${p}`; }
      ult = x;
    });
    if (aberto) ar += `L${ult.toFixed(1)} ${A}L${x0.toFixed(1)} ${A}Z`;
    return { linha: d, area: ar, y: fy };
  }, [s, min, max]);
  const anoB = ateAo(s, com);
  const vA = valorEm(s, ano), vB = anoB === null ? null : valorEm(s, anoB);
  const left = (a: number) => `${((a - min) / (max - min)) * 100}%`;
  const mover = (e: React.PointerEvent) => {
    const r = caixa.current!.getBoundingClientRect();
    const a = Math.round(min + ((e.clientX - r.left) / r.width) * (max - min));
    if (a >= min && a <= max) onAno(a);
  };
  const ultimoAno = s.de + s.v.length - 1;
  const [curto, base] = partes(s);
  return (
    <li className="mq-quadro" data-sem={vA === null || undefined}>
      <h3>{s.h ? <Link href={s.h}>{s.n}</Link> : s.n}{base && <small>, {base}</small>}</h3>
      <div className="mq-par">
        <b>{vA === null ? <small>{ano < s.de ? `desde ${s.de}` : ano > ultimoAno ? `até ${ultimoAno}` : "sem valor"}</small> : `${numero(vA, s.c)}${curto}`}</b>
        {vB !== null && anoB !== ano && <span>{numero(vB, s.c)}{curto}<small>{anoB}</small></span>}
      </div>
      <div className="mq-traco" ref={caixa} data-sem-dica onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) mover(e); }} onPointerDown={mover}>
        <svg data-denso viewBox={`0 0 ${W} ${A}`} preserveAspectRatio="none" aria-hidden="true"><path d={area} className="a" /><path d={linha} className="l" vectorEffect="non-scaling-stroke" /></svg>
        <i className="mq-risco" style={{ left: left(ano) }} />
        {vB !== null && anoB !== null && anoB !== ano && <i className="mq-p b" style={{ left: left(anoB), top: `${(y(vB) / A) * 100}%` }} />}
        {vA !== null && <i className="mq-p a" style={{ left: left(ano), top: `${(y(vA) / A) * 100}%` }} />}
      </div>
    </li>
  );
});

export function Quadros({ series, ano, com, min, max, onAno }: { series: SerieMaquina[]; ano: number; com: number; min: number; max: number; onAno: (a: number) => void }) {
  return (
    <div className="mq-grupos">
      {GRUPOS_MAQUINA.map((g) => {
        const l = series.filter((s) => s.g === g.id);
        if (!l.length) return null;
        return (
          <section key={g.id} id={`mq-${g.id}`} aria-labelledby={`mq-t-${g.id}`}>
            <TituloSeccao id={`mq-t-${g.id}`} ler={<>Cada quadro é um indicador. À esquerda está o valor no ano escolhido e à direita o mais recente; a linha mostra todos os anos e o ponto marca o escolhido. A indicação «desde 1995» significa que não existem dados para o ano escolhido. Mova a barra para mudar o ano.</>}>{g.nome} <small>em {ano}</small></TituloSeccao>
            <ul>{l.map((s) => <Quadro key={s.id} s={s} ano={ano} com={com} min={min} max={max} onAno={onAno} />)}</ul>
          </section>
        );
      })}
    </div>
  );
}
