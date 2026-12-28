"use client";

/**
 * As chamadas para o 112 que chegam ao INEM: um risco por dia, com o dia escolhido por prioridade e por meio enviado; os motivos, mês a
 * mês, com o calendário de cada um; e as saídas de cada tipo de meio por ano.
 */
import { useMemo, useState } from "react";

import { CodigoDias } from "@/components/graficos/CodigoDias";
import { Histograma } from "@/components/graficos/Histograma";
import { MiniAreas } from "@/components/graficos/MiniAreas";
import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { caixa, type Item } from "@/lib/distribuicao";
import { acimaDe, diaSemana, extenso, indiceDe, isoDe, limites, MESES_EIXO } from "@/lib/dias";
import { type DadosEmergencia, MEIOS, PRIORIDADES, TIPOLOGIAS, totalDia } from "@/lib/emergenciaTipos";
import { useLargura } from "@/lib/useLargura";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" });
const n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const soma = (l: number[]) => l.reduce((a, b) => a + b, 0);
const LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function Emergencia({ d, anos, porAno, frases }: { d: DadosEmergencia; anos: string[]; porAno: Record<string, number[]>; frases: React.ReactNode }) {
  return (
    <div className="eme">
      <Dias d={d} />
      <Motivos d={d} />
      <section aria-labelledby="eme-meios">
        <TituloSeccao id="eme-meios">Meios de socorro enviados, de {anos[0]} a {anos[anos.length - 1]}<Info sobre="os meios"><Ler>Cada gráfico é um tipo de meio e mostra as saídas por ano. Cada gráfico tem a sua escala e mostra a evolução de um meio. Os gráficos não são comparáveis entre si.</Ler>São as saídas de cada tipo de meio em cada ano, somadas a partir dos valores diários. A mesma chamada pode mobilizar mais do que um meio: numa paragem cardíaca são enviadas uma ambulância e uma viatura médica. Até 2024 havia ainda as ambulâncias de postos sem ligação ao INEM, que deixaram de ser contadas em separado.</Info></TituloSeccao>
        <MiniAreas anos={anos} unidade="saídas" colunas={3} itens={MEIOS.map((m) => ({ nome: m.nome, nota: m.nota, cor: m.cor, valores: porAno[m.id] }))} />
      </section>
      {frases}
    </div>
  );
}

function Dias({ d }: { d: DadosEmergencia }) {
  const total = useMemo(() => totalDia(d), [d]), fim = total.length - 1, [dia, setDia] = useState(fim), iso = isoDe(d.inicio, dia), t = total[dia] ?? 0;
  const escolher = (k: number) => { if (k >= 0 && k <= fim) setDia(k); };
  const p = PRIORIDADES.map(([id, nome, nota, cor]) => ({ id, nome, nota, cor, v: d.prioridades[id][dia] })).filter((x) => x.v), saidas = MEIOS.map((m) => ({ ...m, v: d.meios[m.id][dia] ?? 0 })), maxS = Math.max(1, ...saidas.map((x) => x.v));
  // Os mesmos dias, contados por intervalo: o que é um dia normal
  const itens = useMemo((): Item[] => total.map((v, k) => ({ id: String(k), nome: extenso(isoDe(d.inicio, k)), v: v ?? 0 })).filter((x) => x.v > 0), [total, d.inicio]), cx = useMemo(() => caixa(itens)!, [itens]);
  return (<>
    <section aria-labelledby="eme-dias">
      <TituloSeccao id="eme-dias">Chamadas de cada dia<Info sobre="estas chamadas"><Ler>Cada linha é um ano e cada risco é um dia, de janeiro a dezembro. Quanto mais escuro, mais chamadas; os dias com mais chamadas estão a vermelho. Toque num dia para ver a prioridade das chamadas e os meios enviados.</Ler>São as chamadas para o 112 que passaram para os centros de orientação de doentes urgentes do INEM. As chamadas dirigidas à polícia ou aos bombeiros não estão incluídas. Em janeiro de 2026 a triagem telefónica passou de três para cinco níveis de prioridade, e por isso os níveis anteriores e posteriores não são comparáveis. O total continua a ser.</Info></TituloSeccao>
      <CodigoDias inicio={d.inicio} valores={total} dia={dia} aoEscolher={escolher} formatar={(v) => `${n0(v)} chamadas`} rotulo={`Chamadas por dia desde ${extenso(d.inicio)}`} legenda="Chamadas por dia" />
      <div className="eme-dia">
        <div className="eme-cabeca">
          <h3>{diaSemana(iso)[0].toUpperCase()}{diaSemana(iso).slice(1)}, {extenso(iso)}</h3>
          <div data-sem-imagem>
            <button type="button" onClick={() => escolher(dia - 1)} disabled={dia <= 0} aria-label="Dia anterior">‹</button>
            <input type="date" aria-label="Escolher o dia" min={d.inicio} max={d.fim} value={iso} onChange={(e) => { if (e.target.value) escolher(indiceDe(d.inicio, e.target.value)); }} />
            <button type="button" onClick={() => escolher(dia + 1)} disabled={dia >= fim} aria-label="Dia seguinte">›</button>
          </div>
        </div>
        <div className="eme-corpo">
          <div>
            <p className="eme-total"><b><Rolo texto={n0(t)} sempre /></b> chamadas, mais do que em {n0(Math.floor(acimaDe(total, t)))} % dos dias desde 2016</p>
            <div className="eme-barra">{p.map((x) => <i key={x.id} style={{ flexGrow: x.v!, background: x.cor }} data-dica={`${x.nome}: ${n0(x.v!)}\n${x.nota}`} />)}</div>
            <ul className="eme-prio">{p.map((x) => <li key={x.id}><i style={{ background: x.cor }} /><span>{x.nome}<small>{x.nota}</small></span><b>{n0(x.v!)}</b></li>)}</ul>
          </div>
          <div>
            <h4>Meios enviados nesse dia</h4>
            <ul className="eme-saidas">{saidas.map((x) => <li key={x.id} data-dica={`${x.nome}\n${x.nota}\n${n0(x.v)} saídas`}><span>{x.nome}</span><p><i style={{ width: `${Math.sqrt(x.v / maxS) * 100}%`, background: x.cor }} /></p><b>{n0(x.v)}</b></li>)}</ul>
            <p className="eme-nota">O comprimento é proporcional à raiz quadrada do valor, para que os meios menos frequentes sejam visíveis.</p>
          </div>
        </div>
      </div>
    </section>
    <section aria-labelledby="eme-normal">
      <TituloSeccao id="eme-normal">Número habitual de chamadas por dia: entre {n0(Math.round(cx.q1))} e {n0(Math.round(cx.q3))} chamadas<Info sobre="este histograma"><Ler>Cada coluna reúne os dias com um número próximo de chamadas e a altura é o número de dias, desde {extenso(d.inicio)}. Metade dos dias está entre os dois números do título. A coluna amarela corresponde ao dia escolhido.</Ler></Info></TituloSeccao>
      <Histograma itens={itens} formatar={n0} comUnidade={(v) => `${n0(Math.round(v))} chamadas`} nomeItens="dias" umItem="dia" rotulo={`Número de dias por número de chamadas, desde ${extenso(d.inicio)}`} destaque={String(dia)} referencia={{ nome: extenso(iso), v: t }} nomear={false} />
    </section>
  </>);
}

const CORES = ["var(--mapa-1)", "var(--mapa-2)", "var(--mapa-3)", "var(--mapa-4)", "var(--mapa-5)", "var(--cdd-extremo)"];
function Motivos({ d }: { d: DadosEmergencia }) {
  const n = d.meses.length, [ordem, setOrdem] = useState<"total" | "sobe" | "desce">("total"), [eleito, setEleito] = useState("dispneia");
  const l = useMemo(() => Object.keys(TIPOLOGIAS).filter((k) => d.tipos[k]).map((k) => { const v = d.tipos[k], a = soma(v.slice(n - 12)), b = soma(v.slice(n - 24, n - 12)); return { k, nome: TIPOLOGIAS[k], v, a, var: b >= 100 ? ((a - b) / b) * 100 : null }; }), [d, n]);
  const ord = [...l].sort((x, y) => (ordem === "total" ? y.a - x.a : ordem === "sobe" ? (y.var ?? -1e9) - (x.var ?? -1e9) : (x.var ?? 1e9) - (y.var ?? 1e9)));
  const mesN = (m: string) => `${LONGOS[Number(m.slice(5)) - 1]} de ${m.slice(0, 4)}`, e = l.find((x) => x.k === eleito)!;
  return (
    <section aria-labelledby="eme-motivos">
      <TituloSeccao id="eme-motivos">Motivos das chamadas<Info sobre="os motivos"><Ler>Cada linha é um motivo e cada risco é um mês. A cor compara cada mês com os restantes meses do mesmo motivo: quanto mais escura, mais chamadas do que o habitual. Escolha um motivo para comparar os anos.</Ler>É o problema registado por quem atende a chamada, não um diagnóstico. Cada risco é um mês, de {mesN(d.meses[0])} a {mesN(d.meses[n - 1])}, comparado com os outros meses do mesmo motivo: mais escuro, mais chamadas; a vermelho, os meses mais extremos. Os problemas psiquiátricos incluem o comportamento suicida. Não estão incluídas categorias administrativas nem categorias com muito poucos casos.</Info></TituloSeccao>
      <div className="eme-motivos cdd">
        <div className="cab"><button type="button" aria-pressed={ordem === "total"} onClick={() => setOrdem("total")}>Motivo</button><span className="anos">{d.meses.map((m, i) => (m.endsWith("-01") && Number(m.slice(0, 4)) % 2 === 1 ? <small key={m} style={{ left: `${(i / n) * 100}%` }}>{m.slice(0, 4)}</small> : null))}</span><span className="dir">12 meses</span><button type="button" className="dir" aria-pressed={ordem !== "total"} onClick={() => setOrdem(ordem === "sobe" ? "desce" : "sobe")} title="Ordenar pela variação">Variação {ordem === "sobe" ? "↓" : ordem === "desce" ? "↑" : ""}</button></div>
        <ol>
          {ord.map((x) => {
            const lim = limites(x.v), cl = (v: number) => { let c = 0; while (c < lim.length && v >= lim[c]) c++; return c ? Math.min(c + (5 - lim.length), 5) : 0; }, cam = CORES.map(() => "");
            x.v.forEach((v, i) => { cam[cl(v)] += `M${i} 0h1.04v10h-1.04z`; });
            return (
              <li key={x.k} className={x.k === eleito ? "eleito" : undefined}>
                <button type="button" onClick={() => setEleito(x.k)} aria-pressed={x.k === eleito}>{x.nome}</button>
                <svg data-denso viewBox={`0 0 ${n} 10`} preserveAspectRatio="none" role="img" aria-label={`${x.nome} em cada mês`} onClick={() => setEleito(x.k)}
                  onPointerMove={(ev) => { const r = ev.currentTarget.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.floor(((ev.clientX - r.left) / r.width) * n))); ev.currentTarget.setAttribute("data-dica", `${x.nome}\n${mesN(d.meses[i])}: ${n0(x.v[i])} chamadas`); }} data-dica={`${x.nome}\n${n0(x.a)} chamadas em doze meses`}>
                  {cam.map((c, i) => (c ? <path key={i} d={c} fill={CORES[i]} shapeRendering="crispEdges" /> : null))}
                </svg>
                <b>{n0(x.a)}</b><em>{x.var === null ? "" : `${Math.abs(x.var) < 0.05 ? "" : x.var > 0 ? "+" : "−"}${n1(Math.abs(x.var))} %`}</em>
              </li>
            );
          })}
        </ol>
      </div>
      <Calendario nome={e.nome} valores={e.v} meses={d.meses} />
    </section>
  );
}

/** Um ano sobre os outros: os doze meses do motivo escolhido, com o ano em curso e o anterior em destaque. */
function Calendario({ nome, valores, meses }: { nome: string; valores: number[]; meses: string[] }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1100), A = 270, E = 54, D = 48, max = Math.max(1, ...valores) * 1.04;
  const x = (m: number) => E + (m / 11) * (W - E - D), y = (v: number) => 12 + (1 - v / max) * (A - 12), anos = [...new Set(meses.map((m) => m.slice(0, 4)))], u = anos[anos.length - 1], p = anos[anos.length - 2];
  const passo = (() => { const b = 10 ** Math.floor(Math.log10(max / 3)); return [1, 2, 5, 10].map((q) => q * b).find((q) => max / q <= 4) ?? b * 10; })(), marcas = Array.from({ length: Math.floor(max / passo) + 1 }, (_, i) => i * passo);
  const linha = (a: string) => meses.map((m, i) => [m, i] as const).filter(([m]) => m.startsWith(a)).map(([m, i]) => ({ m: Number(m.slice(5)) - 1, v: valores[i] }));
  return (
    <div className="eme-cal">
      <h3>{nome}: comparação entre anos</h3>
      <div ref={caixa}>
        <svg data-denso width={W} height={A + 26} viewBox={`0 0 ${W} ${A + 26}`} role="group" aria-label={`${nome}: chamadas em cada mês, por ano`}>
          {marcas.map((m) => <g key={m}><line x1={E} x2={W - D} y1={y(m)} y2={y(m)} className="gr" /><text x={E - 8} y={y(m) + 4} textAnchor="end">{n0(m)}</text></g>)}
          {MESES_EIXO.map((m, i) => <text key={m} x={x(i)} y={A + 18} textAnchor="middle">{W < 560 ? m[0].toUpperCase() : m}</text>)}
          {anos.map((a) => { const l = linha(a), c = a === u ? "agora" : a === p ? "antes" : "outro"; return <g key={a} className={c}><path d={l.map((q, i) => `${i ? "L" : "M"}${x(q.m).toFixed(1)} ${y(q.v).toFixed(1)}`).join("")} />{l.map((q) => <circle key={q.m} cx={x(q.m)} cy={y(q.v)} r={c === "agora" ? 4 : 5} data-dica={`${nome}\n${LONGOS[q.m]} de ${a}: ${n0(q.v)} chamadas`} />)}{c !== "outro" && <text className="ano halo" x={x(l[l.length - 1].m) + 8} y={y(l[l.length - 1].v) + 4}>{a}</text>}</g>; })}
        </svg>
      </div>
    </div>
  );
}
