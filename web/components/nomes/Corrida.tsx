"use client";

/** O lugar de cada nome entre os vinte mais dados, ano a ano (dez, nos anos ainda provisórios): uma linha por nome. */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type Contagem, type DadosNomes, num, type Sexo } from "@/lib/nomes";
import { useLargura } from "@/lib/useLargura";

const f1 = (v: number) => v.toFixed(1);
export function Corrida({ topo, recente }: Pick<DadosNomes, "topo" | "recente">) {
  const [s, setS] = useState<Sexo>("f"), [sel, setSel] = useState<Record<Sexo, string>>({ f: "Benedita", m: "Santiago" }), [ref, L] = useLargura<HTMLDivElement>(1160), t = useMemo<Record<string, Contagem[]>>(() => ({ ...topo[s], ...Object.fromEntries(Object.entries(recente).map(([a, x]) => [a, x[s]])) }), [topo, recente, s]), anos = useMemo(() => Object.keys(t), [t]), cheios = Object.keys(topo[s]).length - 1, curto = L < 700, eu = sel[s];
  const linhas = useMemo(() => { const m = new Map<string, (number | null)[]>(); anos.forEach((a, j) => t[a].forEach(([n], i) => { const l = m.get(n) ?? anos.map(() => null); l[j] = i; m.set(n, l); })); return [...m]; }, [t, anos]);
  const alto = curto ? 27 : 31, topoY = 34, H = topoY + 20 * alto + 6, esq = curto ? 26 : 112, dir = curto ? 92 : 124, X = (j: number) => esq + (j / (anos.length - 1)) * (L - esq - dir), Y = (i: number) => topoY + (i + 0.5) * alto, r = curto ? 9 : 11.5;
  const traco = (v: (number | null)[]) => { let d = "", antes = -1; v.forEach((i, j) => { if (i === null) { antes = -1; return; } const x = X(j), y = Y(i); if (antes < 0) d += `M${f1(x)} ${f1(y)}`; else { const x0 = X(antes), y0 = Y(v[antes]!), m = (x - x0) * 0.45; d += `C${f1(x0 + m)} ${f1(y0)} ${f1(x - m)} ${f1(y)} ${f1(x)} ${f1(y)}`; } antes = j; }); return d; };
  const conta = anos.map((a) => t[a].find(([n]) => n === eu)?.[1] ?? null), u = anos.length - 1, saiu = linhas.filter(([, v]) => v[0] !== null && v[cheios] === null).map(([n]) => n), entrou = linhas.filter(([, v]) => v[0] === null && v[cheios] !== null).map(([n]) => n);
  return (
    <section className="nom-corrida" data-fundo="ceu" aria-labelledby="nom-anos">
      <TituloSeccao id="nom-anos">Quem sobe e quem desce<Info sobre="esta tabela"><Ler>Cada coluna é um ano e cada linha é um nome, com o mais dado em cima. Uma linha que sobe é um nome a ganhar lugares. Toque num nome para o seguir.</Ler>Os vinte nomes mais registados em cada ano, segundo o Instituto dos Registos e do Notariado. Uma linha que se interrompe é um nome que saiu dos vinte primeiros nesse ano; não se sabe em que lugar ficou. De 2024 em diante o Instituto só divulgou os dez primeiros, com os registos até outubro em 2024 e até novembro em 2025 e 2026.</Info></TituloSeccao>
      <div className="nom-linha"><Seletor legenda="Nomes de" valor={s} onMudar={(v) => setS(v as Sexo)} opcoes={[{ valor: "f", rotulo: "Rapariga" }, { valor: "m", rotulo: "Rapaz" }]} />
        <p aria-live="polite"><b>{eu}</b>: {conta.map((v, j) => (v === null ? null : [anos[j], v] as const)).filter((x) => x !== null).filter((_, i, l) => i === 0 || i === l.length - 1).map(([a, v]) => `${num(v)} bebés em ${a}${recente[a] ? `, até ${recente[a].ate}` : ""}`).join(" e ")}.</p></div>
      <div ref={ref} className="nom-pista">
        <svg width={L} height={H} role="group" aria-label={`Os nomes mais dados entre ${anos[0]} e ${anos[u]}`}>
          <rect x={X(cheios) + (X(1) - X(0)) / 2} y={0} width={L - X(cheios) - (X(1) - X(0)) / 2} height={topoY + 10 * alto + 4} rx={18} className="nom-prov" />
          {anos.map((a, j) => <text key={a} x={X(j)} y={16} textAnchor="middle" className="nom-ano">{curto ? `’${a.slice(2)}` : a}</text>)}
          {!curto && linhas.filter(([, v]) => v[0] !== null).map(([n, v]) => <text key={n} x={X(0) - 20} y={Y(v[0]!)} textAnchor="end" dominantBaseline="central" className="nom-nome" data-sel={n === eu || undefined} onClick={() => setSel({ ...sel, [s]: n })}>{n}</text>)}
          {[...linhas].sort((a) => (a[0] === eu ? 1 : -1)).map(([n, v]) => (
            <g key={`${s}${n}`} className="nom-fio" data-sel={n === eu || undefined} role="button" tabIndex={0} aria-label={n} onClick={() => setSel({ ...sel, [s]: n })} onPointerEnter={(e) => { if (e.pointerType === "mouse") setSel({ ...sel, [s]: n }); }} onFocus={() => setSel({ ...sel, [s]: n })}>
              <path d={traco(v)} className="nom-alvo" /><path d={traco(v)} className="nom-traco" pathLength={1} />
              {v.map((i, j) => i !== null && <g key={j}><circle cx={X(j)} cy={Y(i)} r={r} data-dica={`${n}, ${anos[j]}: ${num(t[anos[j]][i][1])} bebés`} /><text x={X(j)} y={Y(i)} textAnchor="middle" dominantBaseline="central">{i + 1}</text></g>)}
              {v[u] === null && v[cheios] !== null && v[cheios]! >= 10 && <text x={X(cheios) + r + 8} y={Y(v[cheios]!)} dominantBaseline="central" className="nom-nome" data-sel={n === eu || undefined}>{n}</text>}
              {v[u] !== null && <text x={X(u) + r + 8} y={Y(v[u]!)} dominantBaseline="central" className="nom-nome" data-sel={n === eu || undefined}>{n}</text>}
            </g>))}
        </svg>
      </div>
      <p className="nom-troca"><span>Entraram nos vinte primeiros entre {anos[0]} e {anos[cheios]}: <b>{entrou.join(", ")}</b></span><span>Saíram: <b>{saiu.join(", ")}</b></span></p>
      <p className="nom-nota">Em 2024, 2025 e 2026 só se conhecem os dez primeiros.</p>
    </section>
  );
}
