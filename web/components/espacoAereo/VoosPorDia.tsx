"use client";

/** Voos em cada dia desde 2013: uma linha por ano, um traço por dia, com a cor tanto mais forte quanto mais voos. */
import { useMemo, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { useLargura } from "@/lib/useLargura";

const NB = "\u00a0", mil = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" }), DIA = 86_400_000;
const MESES = ["jan.", "fev.", "mar.", "abr.", "maio", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
const REGIOES = { lisboa: { nome: "Lisboa", cortes: [500, 1000, 1500, 2000] }, santaMaria: { nome: "Santa Maria", cortes: [150, 300, 450, 600] } } as const;
type Regiao = keyof typeof REGIOES;
const escreve = (t: number) => new Date(t).toLocaleDateString("pt-PT", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function VoosPorDia({ inicio, series, fonte }: { inicio: string; series: Record<Regiao, number[]>; fonte: React.ReactNode }) {
  const [reg, setReg] = useState<Regiao>("lisboa"), [ref, W] = useLargura<HTMLDivElement>(1100), [sel, setSel] = useState<number | null>(null), svg = useRef<SVGSVGElement>(null);
  const v = series[reg], { cortes } = REGIOES[reg], t0 = Date.parse(inicio), a0 = +inicio.slice(0, 4), aN = new Date(t0 + (v.length - 1) * DIA).getUTCFullYear(), anos = aN - a0 + 1;
  const recorde = useMemo(() => v.reduce((m, x, i) => (x >= v[m] ? i : m), 0), [v]), i = sel ?? recorde;
  const E = 46, L = Math.max(260, W - E - 2), alto = W < 560 ? 17 : 24, vao = 3, topo = 22, H = topo + anos * (alto + vao), dl = L / 366;
  // Todos os anos têm 366 lugares, para que o mesmo dia fique por baixo do mesmo dia: 29 de fevereiro fica vazio nos anos comuns
  const lugar = (n: number) => { const d = new Date(t0 + n * DIA), a = d.getUTCFullYear(); let k = Math.round((d.getTime() - Date.UTC(a, 0, 1)) / DIA); if (k > 58 && new Date(Date.UTC(a, 1, 29)).getUTCMonth() !== 1) k++; return [a - a0, k] as const; };
  const tracos = useMemo(() => {
    const p = Array.from({ length: 5 }, () => [] as string[]);
    v.forEach((x, n) => { const [l, k] = lugar(n), c = cortes.filter((q) => x >= q).length; p[c].push(`M${(E + k * dl).toFixed(1)} ${topo + l * (alto + vao)}h${(dl + 0.35).toFixed(1)}v${alto}h${(-dl - 0.35).toFixed(1)}z`); });
    return p.map((q) => q.join(""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v, dl, alto]);
  const aponta = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect(), k = Math.floor((e.clientX - r.left - E) / dl), l = Math.floor((e.clientY - r.top - topo) / (alto + vao));
    if (k < 0 || k > 365 || l < 0 || l >= anos) return;
    const a = a0 + l, bis = new Date(Date.UTC(a, 1, 29)).getUTCMonth() === 1; if (!bis && k === 59) return;
    const n = Math.round((Date.UTC(a, 0, 1) - t0) / DIA) + k - (!bis && k > 59 ? 1 : 0); if (n >= 0 && n < v.length) setSel(n);
  };
  const [li, ki] = lugar(i), legenda = [`menos de ${mil(cortes[0])}`, ...cortes.slice(0, 3).map((c, n) => `${mil(c)} a ${mil(cortes[n + 1] - 1)}`), `${mil(cortes[3])} ou mais`];
  const xi = E + ki * dl, yi = topo + li * (alto + vao);
  return (
    <section className="ea-dias" aria-labelledby="ea-dias">
      <TituloSeccao id="ea-dias">Voos por dia desde {a0}<Info sobre="os voos por dia"><Ler>Cada linha é um ano e cada traço é um dia, de janeiro a dezembro. Quanto mais forte é a cor, mais voos houve nesse dia. A faixa clara de 2020 e de 2021 corresponde à pandemia. O espaço vazio no fim de fevereiro é o dia 29, que só existe nos anos bissextos. Passe o rato ou o dedo para ver o número de cada dia.</Ler>Contam os voos com regras de voo por instrumentos que passaram na região, mesmo que não tenham aterrado em Portugal. Um voo que passe nas duas regiões conta em cada uma delas, por isso os dois valores não se somam.</Info></TituloSeccao>
      <div className="ea-dias-topo">
        <Seletor legenda="Região" valor={reg} onMudar={(x) => { setReg(x as Regiao); setSel(null); }} opcoes={(Object.keys(REGIOES) as Regiao[]).map((id) => ({ valor: id, rotulo: REGIOES[id].nome }))} />
        <p className="ea-dia" aria-live="polite"><b>{mil(v[i])}</b> <span>voos em {escreve(t0 + i * DIA)}{i === recorde ? <small> O dia com mais voos</small> : null}</span></p>
      </div>
      <div ref={ref}>
        <svg ref={svg} width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" data-sem-movimento="" aria-label={`Voos por dia na região de ${REGIOES[reg].nome}, de ${a0} a ${aN}. O dia com mais voos foi ${escreve(t0 + recorde * DIA)}, com ${mil(v[recorde])}.`} onPointerMove={aponta} onPointerDown={aponta} onPointerLeave={(e) => { if (e.pointerType === "mouse") setSel(null); }}>
          {MESES.map((m, n) => { const x = E + [0, 31, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335][n] * dl; return W < 560 && n % 2 ? null : <text key={m} x={x} y={13} className="ea-mes">{m}</text>; })}
          {Array.from({ length: anos }, (_, n) => <text key={n} x={0} y={topo + n * (alto + vao) + alto / 2} dy="0.35em" className="ea-ano" data-sel={n === li || undefined}>{a0 + n}</text>)}
          {tracos.map((d, n) => <path key={n} d={d} className={`ea-c${n}`} />)}
          <rect x={xi - 2} y={yi - 2} width={Math.max(dl, 2) + 4} height={alto + 4} rx={2.500} className="ea-marca" />
        </svg>
      </div>
      <ul className="ea-escala" aria-label="Voos por dia">{legenda.map((t, n) => <li key={t}><i className={`ea-c${n}`} />{t}</li>)}</ul>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
