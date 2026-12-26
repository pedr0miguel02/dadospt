"use client";

/**
 * Como se espalham os valores de cada grupo, em linhas: em caixas (metade dos valores dentro da caixa, uma agulha nvalor do meio) ou em
 * violinos (mais largo onde há mais valores). Os rótulos, a escala e a ordem são os mesmos nas duas vistas. Passar ou carregar numa
 * linha diz os números por extenso; um item em destaque (um concelho, um curso) fica assinalado na linha dele.
 */
import { useMemo, useState } from "react";

import { caixa, densidade, marcas, noEixo, pedeLog, type Caixa, type Grupo } from "@/lib/distribuicao";
import { useLargura } from "@/lib/useLargura";

import "./distribuicao.css";

export type Vista = "caixas" | "violinos";
type Linha = { g: Grupo; c: Caixa };

export function Distribuicao({ grupos, vista, formatar, comUnidade, itens, umItem, rotulo, destaque = null, aoEscolher, minimo = 5, limites }: {
  grupos: Grupo[];
  vista: Vista;
  formatar: (v: number) => string;
  /** O valor com a unidade, para as frases. */
  comUnidade: (v: number) => string;
  /** O que é cada valor: «concelhos», «cursos», «dias». */
  itens: string;
  umItem: string;
  rotulo: string;
  destaque?: string | null;
  aoEscolher?: (id: string) => void;
  /** Os grupos com menos valores do que isto mostram os pontos, sem caixa. */
  minimo?: number;
  /** Os limites da escala, quando não são os dos valores. */
  limites?: [number, number];
}) {
  const [cx, W] = useLargura<HTMLDivElement>(1160), [aberta, setAberta] = useState<string | null>(null);
  const pe = W < 700, esq = pe ? 0 : Math.min(236, W * 0.22), dir = pe ? 0 : 104, A = vista === "violinos" ? (pe ? 70 : 62) : pe ? 58 : 44, topo = pe ? 0 : 6;
  const linhas = useMemo(() => grupos.map((g) => ({ g, c: caixa(g.itens) })).filter((l): l is Linha => l.c !== null), [grupos]);
  const vs = useMemo(() => linhas.flatMap((l) => l.g.itens.map((i) => i.v)), [linhas]);
  const log = !limites && pedeLog(vs), min = limites?.[0] ?? Math.min(...vs), max = limites?.[1] ?? Math.max(...vs), t = (v: number) => (log ? Math.log(v) : v), folga = (t(max) - t(min)) * (vista === "violinos" && !limites ? 0.05 : 0.015) || 1, lo = t(min) - folga, hi = t(max) + folga;
  const x = (v: number) => esq + 8 + ((t(v) - lo) / (hi - lo)) * (W - esq - dir - 16);
  const eixo = log ? [1, 2, 5].flatMap((m) => Array.from({ length: 13 }, (_, k) => m * 10 ** (k - 4))).filter((v) => v >= min && v <= max).sort((a, b) => a - b).filter((_, i, l) => l.length < 7 || i % Math.ceil(l.length / 6) === 0) : marcas(min, max, pe ? 4 : 8);
  const H = topo + linhas.length * A, meio = pe ? (vista === "violinos" ? 46 : 40) : A / 2, meia = vista === "violinos" ? (pe ? 19 : 24) : 0;
  const violinos = useMemo(() => (vista === "violinos" ? linhas.map((l) => { const a = t(l.c.min), b = t(l.c.max), f = (b - a) * 0.16 || folga; return l.g.itens.length >= minimo ? { a: Math.max(lo, a - f), b: Math.min(hi, b + f), d: densidade(l.g.itens.map((i) => t(i.v)), Math.max(lo, a - f), Math.min(hi, b + f)) } : null; }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [vista, linhas, lo, hi]);
  const sel = linhas.find((l) => l.g.id === aberta), pos = (u: number) => esq + 8 + ((u - lo) / (hi - lo)) * (W - esq - dir - 16);
  const dica = ({ g, c }: Linha) => (c.n < minimo ? `${g.nome}\n${c.n} ${c.n === 1 ? umItem : itens}${c.n === 1 ? "" : `, de ${formatar(c.min)} a ${comUnidade(c.max)}`}` : `${g.nome}: ${c.n} ${itens}\nValor do meio: ${comUnidade(c.med)}\nMetade entre ${formatar(c.q1)} e ${comUnidade(c.q3)}\nDe ${formatar(c.min)} a ${comUnidade(c.max)}`);
  return (
    <div className="dst" ref={cx}>
      <Chave vista={vista} itens={itens} />
      <svg data-denso className="dst-desenho" width={W} height={H + 26} viewBox={`0 0 ${W} ${H + 26}`} role="group" aria-label={rotulo}>
        {eixo.map((v) => { const t = noEixo(v, max, formatar), m = t.length * 3.6 + 1; return <g key={v} className="dst-marca"><line x1={x(v)} x2={x(v)} y1={0} y2={H} /><text x={Math.min(Math.max(x(v), m), W - m)} y={H + 19} textAnchor="middle">{t}</text></g>; })}
        {linhas.map((l, j) => {
          const { g, c } = l, y = topo + j * A, poucos = c.n < minimo, v = violinos[j], h = pe ? 15 : 17, marcado = destaque ? g.itens.find((i) => i.id === destaque) : undefined;
          return (
            <g key={g.id} className="dst-linha" data-aberta={aberta === g.id || undefined} style={{ transform: `translateY(${y}px)`, "--i": j } as React.CSSProperties} role="button" tabIndex={0} aria-label={dica(l).replace(/\n/g, ". ")}
              data-dica={dica(l)} onClick={() => setAberta(aberta === g.id ? null : g.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setAberta(aberta === g.id ? null : g.id); } }}>
              <rect className="alvo" x={0} y={1} width={W} height={A - 2} rx={12} />
              <text className="nome halo" x={pe ? 6 : 10} y={pe ? 17 : meio + 5}>{g.nome}</text>
              <text className="meio halo" x={W - (pe ? 6 : 10)} y={pe ? 17 : meio + 5} textAnchor="end">{poucos ? `${c.n} ${c.n === 1 ? umItem : itens}` : comUnidade(c.med)}</text>
              {poucos ? g.itens.map((i) => <circle key={i.id} className="solto" cx={x(i.v)} cy={meio} r={3.4} />) : vista === "caixas" ? (
                <g className="caixa">
                  <path className="bigode" d={`M${x(c.de)} ${meio}H${x(c.q1)}M${x(c.q3)} ${meio}H${x(c.ate)}M${x(c.de)} ${meio - 5}v10M${x(c.ate)} ${meio - 5}v10`} />
                  <rect className="corpo" x={x(c.q1)} y={meio - h / 2 - 1.5} width={Math.max(3, x(c.q3) - x(c.q1))} height={h + 3} rx={Math.min(8, Math.max(1.5, (x(c.q3) - x(c.q1)) / 2))} />
                  {c.soltos.map((i) => <circle key={i.id} className="solto" cx={x(i.v)} cy={meio} r={pe ? 2.2 : 2.8} />)}
                </g>
              ) : v && (
                <g className="violino">
                  <path className="corpo" d={`M${v.d.map((d, i) => `${pos(v.a + ((v.b - v.a) * i) / (v.d.length - 1)).toFixed(1)} ${(meio - d * meia).toFixed(1)}`).join("L")}L${[...v.d].reverse().map((d, i) => `${pos(v.b - ((v.b - v.a) * i) / (v.d.length - 1)).toFixed(1)} ${(meio + d * meia).toFixed(1)}`).join("L")}Z`} />
                  <path className="metade" d={`M${x(c.q1)} ${meio}H${x(c.q3)}`} />
                </g>
              )}
              {!poucos && <line className="agulha" x1={x(c.med)} x2={x(c.med)} y1={meio - (meia ? 13 : h / 2 + 5)} y2={meio + (meia ? 13 : h / 2 + 5)} />}
              {marcado && <g className="marcado"><circle cx={x(marcado.v)} cy={meio} r={6} /></g>}
            </g>
          );
        })}
      </svg>
      {sel && (
        <div className="dst-aberta" aria-live="polite">
          <p><b>{sel.g.nome}.</b> {sel.c.n >= minimo ? <>Metade dos {sel.c.n} {itens} fica entre {formatar(sel.c.q1)} e {comUnidade(sel.c.q3)}. O valor mediano é {comUnidade(sel.c.med)}.</> : <>Só {sel.c.n} {sel.c.n === 1 ? umItem : itens}.</>}</p>
          <Pontas l={sel} formatar={comUnidade} aoEscolher={aoEscolher} />
        </div>
      )}
    </div>
  );
}

function Pontas({ l, formatar, aoEscolher }: { l: Linha; formatar: (v: number) => string; aoEscolher?: (id: string) => void }) {
  const o = [...l.g.itens].sort((a, b) => b.v - a.v), tres = o.length > 6 ? [o.slice(0, 3), o.slice(-3).reverse()] : [o];
  return <>{tres.map((xs, k) => <p key={k}><span>{o.length > 6 ? (k ? "Mais baixos" : "Mais altos") : "Diferença entre o mais alto e o mais baixo"}</span>{xs.map((i) => (aoEscolher ? <button key={i.id} type="button" onClick={() => aoEscolher(i.id)}>{i.nome} <b>{formatar(i.v)}</b></button> : <em key={i.id}>{i.nome} <b>{formatar(i.v)}</b></em>))}</p>)}</>;
}

/** Como se lê, em desenho: uma linha de exemplo com os nomes das partes. */
function Chave({ vista, itens }: { vista: Vista; itens: string }) {
  return (
    <p className="dst-chave" aria-hidden="true">
      {vista === "caixas" ? (
        <><span><svg width="46" height="20" viewBox="0 0 46 20"><rect className="corpo" x="1" y="1" width="44" height="18" rx="8" /></svg>metade dos {itens}</span>
          <span><svg width="8" height="22" viewBox="0 0 8 22"><line className="agulha" x1="4" x2="4" y1="2.500" y2="19.500" /></svg>valor mediano</span>
          <span><svg width="34" height="12" viewBox="0 0 34 12"><path className="bigode" d="M1 6H33M1 1v10M33 1v10" /></svg>quase todos</span>
          <span><svg width="8" height="8" viewBox="0 0 8 8"><circle className="solto" cx="4" cy="4" r="3" /></svg>valores extremos</span></>
      ) : (
        <><span><svg width="52" height="22" viewBox="0 0 52 22"><path className="corpo" d="M1 11C10 10 12 1 20 1S32 9 51 11C32 13 28 21 20 21S10 12 1 11Z" /></svg>mais largo, mais {itens} com esse valor</span>
          <span><svg width="34" height="8" viewBox="0 0 34 8"><path className="metade" d="M3 4H31" /></svg>metade dos {itens}</span>
          <span><svg width="8" height="22" viewBox="0 0 8 22"><line className="agulha" x1="4" x2="4" y1="2.500" y2="19.500" /></svg>valor mediano</span></>
      )}
    </p>
  );
}
