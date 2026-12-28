/** Os desenhos fixos das alterações a contratos: a grelha de preço e variação, os motivos e as entidades. Desenhados no servidor. */
import Link from "@/components/Ligacao";
import { MOTIVOS, type ResumoAlteracoes } from "@/lib/alteracoesTipos";
import { euros, percentagem } from "@/lib/euros";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });

/** Cada quadrado junta os contratos com o mesmo preço inicial (na horizontal) e a mesma mudança (na vertical). */
export function Grelha({ grelha }: { grelha: ResumoAlteracoes["grelha"] }) {
  const L = 760, A = 470, e = 84, b = 38, c = 10;
  const [x0, x1] = [15, 45];
  const [y0, y1] = [-12, 24];
  const lado = (L - e) / (x1 - x0), alto = (A - b - c) / (y1 - y0 + 1);
  const x = (v: number) => e + (v - x0) * lado;
  const y = (v: number) => c + (y1 - v) * alto;
  const max = Math.max(...grelha.map((g) => g[2]));
  const dentro = grelha.filter((g) => g[0] >= x0 && g[0] < x1);
  return (
    <svg className="gr" viewBox={`0 0 ${L} ${A}`} role="img" aria-label="Contratos alterados pelo preço inicial e pela mudança do preço. A maior parte fica entre mais 5 e mais 50 por cento.">
      {dentro.map(([a, v, q]) => <rect key={`${a}|${v}`} x={x(a) + 0.7} y={y(v) + 0.7} width={lado - 1.4} height={alto - 1.4} rx={2.5} className={v >= 10 ? "gr-alto" : v < 0 ? "gr-desce" : "gr-sobe"} style={{ fillOpacity: 0.14 + 0.86 * Math.sqrt(q / max) }}><title>{`${n(q)} ${q === 1 ? "contrato" : "contratos"}: de ${euros(10 ** (a / 5))} a ${euros(10 ** ((a + 1) / 5))}, ${v === y1 ? "mais de +120 %" : v === y0 ? "menos de −55 %" : `${v * 5 > 0 ? "+" : ""}${v * 5} a ${(v + 1) * 5 > 0 ? "+" : ""}${(v + 1) * 5} %`}`}</title></rect>)}
      <line x1={e} x2={L} y1={y(-1)} y2={y(-1)} className="gr-zero" /><line x1={e} x2={L} y1={y(9)} y2={y(9)} className="gr-metade" />
      <text x={L - 4} y={y(9) - 7} textAnchor="end" className="gr-nota">mais de metade acima do preço inicial</text>
      {[-10, 0, 10, 20].map((v) => <text key={v} x={e - 8} y={y(v - 1) + 4} textAnchor="end" className="dac-eixo">{v > 0 ? "+" : v < 0 ? "−" : ""}{Math.abs(v * 5)} %</text>)}
      {[[15, "1 000 €"], [20, "10 mil €"], [25, "100 mil €"], [30, "1 M€"], [35, "10 M€"], [40, "100 M€"]].map(([v, t]) => <text key={t} x={x(v as number)} y={A - 12} textAnchor={v === 15 ? "start" : "middle"} className="dac-eixo" data-menor={v === 20 || v === 30 || v === 40 || undefined}>{t}</text>)}
    </svg>
  );
}

/** À esquerda, o peso de cada motivo no número de alterações; à direita, no dinheiro que elas acrescentaram. */
export function Motivos({ grupos }: { grupos: ResumoAlteracoes["grupos"] }) {
  const L = 760, A = 480, e = 238, d = 238, c = 40, b = 34;
  const total = Object.values(grupos).reduce((t, g) => [t[0] + g[0], t[1] + g[2]], [0, 0]);
  const itens = Object.entries(grupos).map(([k, g]) => ({ k, m: MOTIVOS[k], a: (g[0] / total[0]) * 100, z: (g[2] / total[1]) * 100 })).filter((i) => i.a >= 1.5 || i.z >= 1.5);
  const max = Math.max(...itens.flatMap((i) => [i.a, i.z]));
  const y = (v: number) => c + (1 - Math.sqrt(v / max)) * (A - c - b);
  // Os rótulos afastam-se uns dos outros quando as linhas chegam juntas
  const postos = (lado: "a" | "z") => { const o = [...itens].sort((p, q) => q[lado] - p[lado]); const m = new Map<string, number>(); let antes = -Infinity; for (const i of o) { const v = Math.max(y(i[lado]), antes + 21); m.set(i.k, v); antes = v; } const sobra = antes - (A - 12); if (sobra > 0) { let teto = Infinity; for (const i of o.reverse()) { const v = Math.min(m.get(i.k)!, teto - 21, A - 12); m.set(i.k, v); teto = v; } } return m; };
  const [ya, yz] = [postos("a"), postos("z")];
  // Os nomes compridos partem em duas linhas, para caberem na margem
  const nome = (t: string): string[] => (/^Trabalhos, bens/.test(t) ? ["Trabalhos, bens ou", "serviços complementares"] : [t.replace("Mudança de empresa ou subcontratação", "Mudança de empresa")]);
  const letreiro = (t: string, x: number, y0: number, fim: boolean) => { const l = nome(t); return <text textAnchor={fim ? "end" : "start"} className="mo-texto">{l.map((s, k) => <tspan key={s} x={x} y={y0 + 5 + (k - (l.length - 1) / 2) * 17}>{s}</tspan>)}</text>; };
  return (
    <>
    <ul className="mo-lista">{[...itens].sort((p, q) => q.z - p.z).map((i) => <li key={i.k} className={`gc-${i.m.cor}`}><b>{i.m.nome}</b><span><i style={{ width: `${Math.max(Math.sqrt(i.a / max) * 34, 3)}px` }} />{percentagem(i.a)} <small>das alterações</small></span><span><i style={{ width: `${Math.max(Math.sqrt(i.z / max) * 34, 3)}px` }} />{percentagem(i.z)} <small>do valor acrescentado</small></span></li>)}</ul>
    <svg className="mo" viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`Peso de cada motivo no número de alterações e no valor acrescentado. ${itens.map((i) => `${i.m.nome}: ${percentagem(i.a)} das alterações, ${percentagem(i.z)} do valor acrescentado`).join("; ")}.`}>
      <text x={e} y={16} textAnchor="end" className="mo-topo">Das alterações</text><text x={L - d} y={16} className="mo-topo">Do valor acrescentado</text>
      {itens.map((i) => (
        <g key={i.k} className={`gc-${i.m.cor}`}>
          <line x1={e + 12} y1={y(i.a)} x2={L - d - 12} y2={y(i.z)} className="mo-linha" /><circle cx={e + 12} cy={y(i.a)} r={5.5} className="mo-ponto" /><circle cx={L - d - 12} cy={y(i.z)} r={5.5} className="mo-ponto" />
          <text x={e - 2} y={ya.get(i.k)! + 5} textAnchor="end" className="mo-texto"><tspan className="mo-valor">{percentagem(i.a)}</tspan></text>{letreiro(i.m.nome, e - 52, ya.get(i.k)!, true)}
          <text x={L - d + 2} y={yz.get(i.k)! + 5} className="mo-texto"><tspan className="mo-valor">{percentagem(i.z)}</tspan></text>{letreiro(i.m.nome, L - d + 60, yz.get(i.k)!, false)}
        </g>
      ))}
    </svg>
    </>
  );
}

export function Entidades({ d }: { d: ResumoAlteracoes }) {
  const topo = d.entidades.slice(0, 10);
  const max = Math.max(...topo.map((e) => e[3]));
  return (
    <ol className="ae">
      {topo.map(([k, contratos, alteracoes, mais]) => (
        <li key={k}>
          <span className="ct-bola"><i style={{ width: `${Math.max(Math.sqrt(mais / max) * 40, 5)}px` }} /></span>
          <span className="ae-nome">{d.nomes[k][0] ? <Link href={`/contratos/alteracoes?q=${d.nomes[k][0]}#al-procurar`}>{d.nomes[k][1]}</Link> : d.nomes[k][1]}<small>{n(alteracoes)} {alteracoes === 1 ? "alteração" : "alterações"} a {n(contratos)} {contratos === 1 ? "contrato" : "contratos"}</small></span>
          <b>+{euros(mais)}</b>
        </li>
      ))}
    </ol>
  );
}

/** Mês a mês: para cima, os euros que as alterações acrescentaram; para baixo, os que tiraram. */
export function MesAMes({ meses }: { meses: ResumoAlteracoes["meses"] }) {
  const L = 760, A = 600, e = 82, b = 30, c = 26;
  const max = Math.max(...meses.map((m) => m[2])), min = Math.min(...meses.map((m) => m[3]));
  const x = (i: number) => e + (i / (meses.length - 1)) * (L - e - 6);
  const y = (v: number) => c + ((max - v) / (max - min)) * (A - c - b);
  const linha = (k: 2 | 3) => meses.map((m, i) => `${x(i).toFixed(1)} ${y(m[k]).toFixed(1)}`).join("L");
  const passo = 10 ** Math.floor(Math.log10(max)) * (max / 10 ** Math.floor(Math.log10(max)) > 4 ? 2 : 1);
  const alto = meses.reduce((m, v, i) => (v[2] > meses[m][2] ? i : m), 0);
  const nome = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${meses[alto][0]}-15T12:00:00Z`));
  return (
    <svg className="mm" viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`Euros acrescentados e retirados aos contratos em cada mês. O mês com mais aumentos foi ${nome}, com ${euros(meses[alto][2])}.`}>
      {Array.from({ length: Math.floor(max / passo) + 1 }, (_, i) => i * passo).map((v) => <g key={v}><line x1={e} x2={L} y1={y(v)} y2={y(v)} className={v ? "dac-grelha" : "gr-zero"} /><text x={e - 8} y={y(v) + 4} textAnchor="end" className="dac-eixo">{v ? euros(v) : "0"}</text></g>)}
      <path d={`M${x(0)} ${y(0)}L${linha(2)}L${x(meses.length - 1)} ${y(0)}Z`} className="mm-sobe" /><path d={`M${x(0)} ${y(0)}L${linha(3)}L${x(meses.length - 1)} ${y(0)}Z`} className="mm-desce" />
      <path d={`M${linha(2)}`} className="mm-traco" />
      {meses.map((m, i) => (m[0].endsWith("-01") ? <text key={m[0]} x={x(i)} y={A - 6} textAnchor={i === 0 ? "start" : "middle"} className="dac-eixo">{m[0].slice(0, 4)}</text> : null))}
      <circle cx={x(alto)} cy={y(meses[alto][2])} r={5.5} className="mm-ponto" /><text x={x(alto) + (alto > meses.length * 0.7 ? -11 : 11)} y={y(meses[alto][2]) + 5} textAnchor={alto > meses.length * 0.7 ? "end" : "start"} className="mm-nota">{euros(meses[alto][2])} em {nome}</text>
    </svg>
  );
}
