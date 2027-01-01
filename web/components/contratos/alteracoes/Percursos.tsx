"use client";

/**
 * Os contratos que mais mudaram depois de assinados. Cada um é um círculo dentro de outro: o de dentro é o preço com que foi assinado,
 * o de fora o de agora. Ao escolher um, vê-se o caminho do preço, alteração a alteração.
 */
import { useMemo, useState } from "react";

import { Seletor } from "@/components/Seletor";
import type { ContratoAlterado } from "@/lib/alteracoesTipos";
import { marcasEixo } from "@/lib/desenho";
import { euros, percentagem } from "@/lib/euros";
import { urlBase } from "@/lib/lupaTipos";
import type { NomeRecente } from "@/lib/recentesTipos";

const LISTAS = [{ valor: "maiores", rotulo: "Maior aumento em euros" }, { valor: "vezes", rotulo: "Maior subida em %" }, { valor: "seguidas", rotulo: "Mais vezes alterados" }];
const DATA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" });
const dia = (d: string) => DATA.format(new Date(`${d}T12:00:00Z`)).replace(/ de /g, " ").replace(".", "");
const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
export const nomeDaEmpresa = (m: number, nomes: NomeRecente[]) => (m >= 0 ? nomes[m][1] : m === -1 ? "Pessoa singular" : m === -3 ? "Fornecedor de outro país, sem NIF português" : "Várias empresas");

function Caminho({ c, nomes, ate }: { c: ContratoAlterado; nomes: NomeRecente[]; ate: string }) {
  const [passa, setPassa] = useState<number | null>(null);
  const L = 640, A = 300, e = 112, b = 30, t = 22;
  const p = c[10];
  const ms = p.map((x) => Date.parse(x[0]));
  const [de, a] = [Math.min(...ms), Math.max(Date.parse(ate), ...ms)];
  const topo = Math.max(...p.map((x) => x[1]));
  const marcas = marcasEixo(topo);
  const max = marcas.at(-1)!;
  const x = (v: number) => e + ((v - de) / Math.max(a - de, 1)) * (L - e - 12);
  const y = (v: number) => t + (1 - v / max) * (A - t - b);
  let d = `M${x(ms[0]).toFixed(1)} ${y(p[0][1]).toFixed(1)}`;
  p.slice(1).forEach((q, i) => { d += `H${x(ms[i + 1]).toFixed(1)}V${y(q[1]).toFixed(1)}`; });
  d += `H${x(a).toFixed(1)}`;
  const anos = Array.from({ length: new Date(a).getUTCFullYear() - new Date(de).getUTCFullYear() }, (_, i) => new Date(de).getUTCFullYear() + i + 1);
  const salto = Math.ceil(anos.length / 6);
  const i = passa ?? p.length - 1;
  const q = p[i];
  return (
    <div className="pc">
      <p className="pc-titulo"><a href={urlBase(c[0])} rel="noopener">{c[3] || "Sem descrição"}</a></p>
      <p className="pc-quem">{nomes[c[1]][1]}, com {nomeDaEmpresa(c[2], nomes)}</p>
      <p className="pc-leitura" aria-live="polite"><b>{euros(q[1])}</b> {i === 0 ? <>na assinatura, a {dia(q[0])}</> : <>depois da {i}.ª alteração, a {dia(q[0])}: {q[1] === p[0][1] ? "igual ao inicial" : <>{q[1] > p[0][1] ? "+" : "−"}{percentagem(Math.abs(q[1] / p[0][1] - 1) * 100)} do que o inicial</>}</>}{q[2] !== null && <>, prazo de {n(q[2])} dias</>}</p>
      <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`O preço do contrato ao longo do tempo: de ${euros(p[0][1])} para ${euros(p.at(-1)![1])}, em ${n(p.length - 1)} alterações.`} onPointerLeave={() => setPassa(null)} onPointerMove={(ev) => { const r = ev.currentTarget.getBoundingClientRect(); const v = ((ev.clientX - r.left) / r.width) * L; let m = 0; ms.forEach((k, j) => { if (x(k) <= v + 4) m = j; }); setPassa(m); }}>
        {[0, ...marcas].map((v) => <g key={v}><line x1={e} x2={L} y1={y(v)} y2={y(v)} className="dac-grelha" /><text x={e - 8} y={y(v) + 4} textAnchor="end" className="dac-eixo">{v === 0 ? "0" : euros(v)}</text></g>)}
        {anos.length > 1 && anos.filter((_, k) => k % salto === 0).map((v) => <text key={v} x={x(Date.UTC(v, 0, 1))} y={A - 8} textAnchor="middle" className="dac-eixo">{v}</text>)}
        {anos.length < 2 && <text x={e} y={A - 8} className="dac-eixo">{dia(p[0][0])}</text>}
        {anos.length < 2 && <text x={L - 12} y={A - 8} textAnchor="end" className="dac-eixo">{dia(ate)}</text>}
        <path d={`${d}V${y(0)}H${x(ms[0])}Z`} className="pc-fundo" />
        <line x1={x(ms[0])} x2={L - 12} y1={y(p[0][1])} y2={y(p[0][1])} className="pc-inicio" />
        <path d={d} className="pc-linha" />
        {p.length < 40 && p.map((v, k) => <circle key={k} cx={x(ms[k])} cy={y(v[1])} r={k === i ? 7 : 3.6} className={k === i ? "pc-ponto ativo" : "pc-ponto"} />)}
        {p.length >= 40 && <circle cx={x(ms[i])} cy={y(q[1])} r={7} className="pc-ponto ativo" />}
      </svg>
    </div>
  );
}

export function Percursos({ listas, nomes, ate }: { listas: Record<string, ContratoAlterado[]>; nomes: NomeRecente[]; ate: string }) {
  const [qual, setQual] = useState("maiores");
  const [id, setId] = useState<string | null>(null);
  const cs = listas[qual];
  const max = useMemo(() => Math.max(...cs.map((c) => c[8])), [cs]);
  const c = cs.find((x) => x[0] === id) ?? cs[0];
  // Em percentagem, todos os círculos de dentro têm o mesmo tamanho; em euros, cada um tem o seu
  const raio = (k: ContratoAlterado) => { const fora = qual === "vezes" ? 46 : Math.max(Math.sqrt(k[8] / max) * 46, 7); return [fora, fora * Math.sqrt(Math.min(k[6] / k[8], 1))]; };
  return (
    <div className="pcs">
      <div data-sem-imagem=""><Seletor legenda="Ver" valor={qual} opcoes={LISTAS} onMudar={(v) => { setQual(v); setId(null); }} /></div>
      <div className="pcs-corpo">
        <ul className="pcs-campo">
          {cs.map((k) => {
            const [f, d] = raio(k);
            return (
              <li key={k[0]}>
                <button type="button" aria-pressed={k[0] === c[0]} onClick={() => setId(k[0])}>
                  <svg viewBox={`0 0 100 ${(2 * f + 4).toFixed(1)}`} aria-hidden="true"><circle cx={50} cy={2 * f + 2 - f} r={f} className="pcs-fora" /><circle cx={50} cy={2 * f + 2 - d} r={d} className="pcs-dentro" /></svg>
                  <b>{qual === "seguidas" ? `${n(k[9])} vezes` : qual === "vezes" ? `+${percentagem((k[8] / k[6] - 1) * 100)}` : `+${euros(k[8] - k[6])}`}</b>
                  <small>{nomes[k[1]][1]}</small>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="pcs-lado">
          <Caminho key={c[0]} c={c} nomes={nomes} ate={ate} />
          <ul className="pcs-legenda"><li><i className="dentro" />Preço na assinatura</li><li><i className="fora" />Preço atual</li></ul>
        </div>
      </div>
    </div>
  );
}
