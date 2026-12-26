"use client";

/** Quando é que há mais acidentes: um mostrador de carro com as horas, os dias ou os meses. O comprimento é o número de vítimas; a cor, quantas em mil morreram. */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosEstradas, num } from "@/lib/estradas";

const TONS = ["#ffd9cf", "#fbb09d", "#f2775b", "#cf4425", "#8a230e"];
const MESES = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."], DIAS = ["seg.", "ter.", "qua.", "qui.", "sex.", "sáb.", "dom."];
const OPCOES = [
  { k: "hora", n: "Hora", curtos: ["0h às 3h", "3h às 6h", "6h às 9h", "9h às 12h", "12h às 15h", "15h às 18h", "18h às 21h", "21h às 24h"], frase: ["da meia-noite às 3 horas", "das 3 às 6 horas", "das 6 às 9 horas", "das 9 às 12 horas", "das 12 às 15 horas", "das 15 às 18 horas", "das 18 às 21 horas", "das 21 horas à meia-noite"] },
  { k: "dia", n: "Dia da semana", curtos: DIAS, frase: ["às segundas-feiras", "às terças-feiras", "às quartas-feiras", "às quintas-feiras", "às sextas-feiras", "aos sábados", "aos domingos"] },
  { k: "mes", n: "Mês", curtos: MESES, frase: ["em janeiro", "em fevereiro", "em março", "em abril", "em maio", "em junho", "em julho", "em agosto", "em setembro", "em outubro", "em novembro", "em dezembro"] },
] as const;
const f1 = (v: number) => v.toFixed(1);
export function Relogio({ anos, dims }: Pick<DadosEstradas, "anos" | "dims">) {
  const [q, setQ] = useState(0), o = OPCOES[q], [s, setS] = useState(5), a0 = anos[0], a1 = anos[anos.length - 1];
  // Junta os anos todos: num só ano, as mortes em cada fatia seriam poucas para comparar
  const fatias = useMemo(() => o.curtos.map((n, i) => { let V = 0, M = 0; for (const a of anos) { V += dims[o.k].v[String(a)].V![i]!; M += dims[o.k].v[String(a)].M![i]!; } return { n, V, M, g: (M / V) * 1000 }; }), [o, anos, dims]);
  const N = fatias.length, i = Math.min(s, N - 1), maior = Math.max(...fatias.map((f) => f.V)), media = fatias.reduce((x, f) => x + f.V, 0) / N, menorG = Math.min(...fatias.map((f) => f.g)), maiorG = Math.max(...fatias.map((f) => f.g));
  const cor = (g: number) => TONS[Math.min(4, Math.floor(((g - menorG) / (maiorG - menorG || 1)) * 5))], R = 152, r0 = 58, e = fatias[i];
  const fatia = (k: number, r: number) => { const f = 0.022, a = (k / N) * 2 * Math.PI - Math.PI / 2 + f, b = ((k + 1) / N) * 2 * Math.PI - Math.PI / 2 - f, p = (x: number, y: number) => `${f1(x * Math.cos(y))} ${f1(x * Math.sin(y))}`; return `M${p(r0, a)}L${p(r, a)}A${f1(r)} ${f1(r)} 0 0 1 ${p(r, b)}L${p(r0, b)}A${r0} ${r0} 0 0 0 ${p(r0, a)}Z`; };
  const meio = ((i + 0.5) / N) * 360;
  return (
    <section className="est-relogio" aria-labelledby="est-quando">
      <TituloSeccao id="est-quando">Vítimas por hora, dia da semana e mês<Info sobre="este mostrador"><Ler>O gráfico é um relógio de 24 horas. O comprimento de cada fatia é o número de mortos e feridos nessas horas. A cor é a gravidade: quanto mais escura, mais mortos em cada mil vítimas. Os botões permitem ver os dias da semana ou os meses.</Ler>As vítimas são todas as pessoas mortas ou feridas em acidentes de viação entre {a0} e {a1}, somadas. A gravidade é o número de mortos em cada mil vítimas: de madrugada há menos acidentes, mas com maior gravidade.</Info></TituloSeccao>
      <Seletor legenda="Ver por" valor={String(q)} onMudar={(v) => { setQ(Number(v)); setS(Number(v) === 0 ? 5 : Number(v) === 1 ? 6 : 7); }} opcoes={OPCOES.map((x, k) => ({ valor: String(k), rotulo: x.n }))} />
      <div className="est-relogio-corpo">
        <svg viewBox="-215 -215 430 430" role="group" aria-label={`Vítimas por ${o.n.toLowerCase()}`}>
          <circle r={204} className="est-aro" />{Array.from({ length: 48 }, (_, k) => <path key={k} className="est-risco" d="M0-196V-203" transform={`rotate(${k * 7.5})`} />)}
          {fatias.map((x, k) => <path key={`${q}-${k}`} className="est-fatia" data-sel={k === i || undefined} fill={cor(x.g)} d={fatia(k, r0 + (R - r0) * (x.V / maior))} style={{ animationDelay: `${k * 45}ms` }} />)}
          {fatias.map((x, k) => { const a = ((k + 0.5) / N) * 2 * Math.PI - Math.PI / 2; return <g key={k}><path d={fatia(k, 204)} fill="transparent" className="est-alvo" role="button" tabIndex={0} aria-label={`${x.n}: ${num(x.V)} vítimas`} onPointerEnter={(ev) => { if (ev.pointerType === "mouse") setS(k); }} onClick={() => setS(k)} onFocus={() => setS(k)} /><text x={f1(177 * Math.cos(a))} y={f1(177 * Math.sin(a))} textAnchor="middle" dominantBaseline="central" data-sel={k === i || undefined}>{q === 0 ? `${k * 3}–${k * 3 + 3}h` : x.n}</text></g>; })}
          <g className="est-ponteiro" style={{ transform: `rotate(${meio}deg)` }}><path d="M-5 0L0-84L5 0Z" /></g><circle r={44} className="est-cubo" /><text className="est-cubo-t" y={1} textAnchor="middle" dominantBaseline="central">{num(e.g, 1)}</text>
        </svg>
        <div className="est-leitura" aria-live="polite">
          <p className="est-quando">{o.frase[i].charAt(0).toUpperCase() + o.frase[i].slice(1)}</p>
          <p className="est-grande"><b><Rolo texto={num(e.V)} sempre /></b><span>mortos e feridos entre {a0} e {a1}{Math.abs(e.V / media - 1) > 0.03 ? <>, {num(Math.abs(e.V / media - 1) * 100)}&nbsp;% {e.V > media ? "acima" : "abaixo"} da média</> : null}</span></p>
          <p className="est-grande"><b><Rolo texto={num(e.g, 1)} sempre /></b><span>morreram em cada mil vítimas ({num(e.M)} pessoas)</span></p>
          <div className="est-legenda"><span>{num(menorG, 1)}</span><i>{TONS.map((t) => <em key={t} style={{ background: t }} />)}</i><span>{num(maiorG, 1)}</span><small>mortos em cada mil vítimas</small></div>
        </div>
      </div>
    </section>
  );
}
