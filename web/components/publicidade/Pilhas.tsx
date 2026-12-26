"use client";

/** Uma pilha de jornais por ano: cada folha são 100 mil euros de publicidade do Estado, com a cor do tipo de meio. */
import { useState } from "react";

import { type AnoPub, curto, extenso, MEIOS, mesLongo, NOME_MEIO, pct, porTerminar } from "@/lib/publicidade";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

const FOLHA = 100_000;

export function Pilhas({ anos }: { anos: AnoPub[] }) {
  const [caixa, L] = useLargura<HTMLDivElement>(1160, 260), [ref, visto] = useVisto<HTMLDivElement>(0.2), [sel, setSel] = useState(anos.length - 1), passoY = L < 600 ? 2.7 : 3.4, max = Math.max(...anos.map((a) => a.total)), alt = Math.ceil(max / FOLHA) * passoY, m = { c: 30, b: 30 }, H = alt + m.c + m.b, W = L / anos.length, larg = Math.min(W * 0.78, 78);
  const s = anos[sel], reg = s.regional !== null && s.total ? (s.regional / s.total) * 100 : null;
  return (
    <div className="pub-pilhas" ref={ref} data-visto={visto || undefined}>
      <div ref={caixa}>
        <svg viewBox={`0 0 ${L} ${H}`} width={L} height={H} role="img" aria-label={`Publicidade do Estado por ano, de ${anos[0].ano} a ${anos.at(-1)!.ano}`} data-sem-movimento="">
          {anos.map((a, k) => { const n = Math.round(a.total / FOLHA), x = W * k + W / 2, cores: string[] = []; let soma = 0; for (const t of MEIOS) { soma += a[t] ?? 0; while (cores.length < Math.round((soma / a.total) * n)) cores.push(t); } const topo = m.c + alt - n * passoY; return (
            <g key={a.ano} className="pub-pilha" data-sel={k === sel ? "" : undefined} style={{ "--k": k } as React.CSSProperties} onPointerEnter={() => setSel(k)} onClick={() => setSel(k)}>
              <rect x={W * k} y={0} width={W} height={H} fill="transparent" />
              {cores.map((t, i) => { const j = ((i * 37 + k * 11) % 7) - 3; return <rect key={i} data-t={t} x={x - larg / 2 + j * (L < 600 ? 0.5 : 0.9)} y={m.c + alt - (i + 1) * passoY} width={larg} height={passoY - 0.8} rx={0.8} />; })}
              {(L > 700 || k === sel || n > 60) && <text x={x} y={topo - 8} textAnchor="middle" className="pub-valor">{L > 700 ? curto(a.total) : curto(a.total).replace(/\u00a0M€/, "")}</text>}
              <text x={x} y={H - 8} textAnchor="middle" className="pub-eixo">{L < 600 ? `’${String(a.ano).slice(2)}` : a.ano}{a.mensal ? "*" : ""}</text>
            </g>); })}
          <line x1={0} x2={L} y1={m.c + alt + 1} y2={m.c + alt + 1} className="pub-chao" />
        </svg>
      </div>
      <div className="pub-ano" aria-live="polite">
        <p><b>{s.ano}{porTerminar(s) ? `, até ${mesLongo(s.ate!).replace(/ de .*/, "")}` : ""}</b> {extenso(s.total)}{s.campanhas ? `, ${s.campanhas} campanhas` : ""}</p>
        <ul className="pub-chave">{MEIOS.map((t) => <li key={t} data-t={t}><i />{NOME_MEIO[t]} <b>{curto(s[t] ?? 0)}</b></li>)}</ul>
        <p>{reg === null ? "A fonte não indica a parte dos órgãos regionais e locais neste ano." : <>Órgãos regionais e locais: <b>{pct(reg, 1)}</b> do valor.</>}</p>
      </div>
    </div>
  );
}
