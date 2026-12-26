"use client";

/**
 * Quem chefiou o Governo desde 1820: uma linha por década, cortada em cada mudança de chefe; quanto durou cada um, em cada regime; e quem
 * somou mais tempo. Escolher uma pessoa (ou um dia) acende todas as suas passagens pelo cargo.
 */
import { useEffect, useMemo, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { Rosto } from "@/components/Rosto";
import { TituloSeccao } from "@/components/TituloSeccao";
import { diasEntre, duracao, porAlto, REGIMES, type Mandato, type Regime } from "@/lib/chefesTipos";
import type { PessoaChefe, ResumoRegime } from "@/lib/chefes";
import { FOTOS } from "@/lib/fotos";
import { useLargura } from "@/lib/useLargura";

const n0 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" }), LONGA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }), MES = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", month: "long", year: "numeric" });
const data = (d: string, mes?: boolean) => (mes ? MES : LONGA).format(new Date(`${d}T12:00:00Z`)), COR = Object.fromEntries(REGIMES.map((r) => [r.id, r.cor])) as Record<Regime, string>, NOME = Object.fromEntries(REGIMES.map((r) => [r.id, r.nome])) as Record<Regime, string>;
const quando = (m: Pick<Mandato, "inicio" | "fim" | "mes">) => (m.fim ? (m.inicio === m.fim ? data(m.inicio) : `${data(m.inicio, m.mes)} a ${data(m.fim, m.mes)}`) : `desde ${data(m.inicio)}`);
const DIAS_BONS = [["1908-02-01", "Regicídio"], ["1910-10-05", "Implantação da República"], ["1916-03-09", "Entrada na Grande Guerra"], ["1974-04-25", "25 de Abril"], ["1986-01-01", "Entrada na CEE"]] as const;

export function Chefes({ hoje, mandatos, regimes, pessoas }: { hoje: string; mandatos: Mandato[]; regimes: ResumoRegime[]; pessoas: PessoaChefe[] }) {
  const [nome, setNome] = useState(mandatos[mandatos.length - 1].nome), [dia, setDia] = useState(""), porNome = useMemo(() => new Map(pessoas.map((p) => [p.nome, p])), [pessoas]);
  const irPara = (d: string) => { setDia(d); const m = noDia(mandatos, d, hoje); if (m.length) setNome(m[0].nome); };
  const escolher = (n: string) => { setNome(n); setDia(""); }, p = porNome.get(nome), meus = mandatos.filter((m) => m.nome === nome), nesse = dia ? noDia(mandatos, dia, hoje) : [], depois = dia ? new Set(mandatos.filter((m) => (m.fim ?? hoje) > dia && m.curto !== "Junta").map((m) => m.nome)).size : 0;
  return (
    <>
      <section className="parlamento-seccao" aria-labelledby="chf-decadas">
        <TituloSeccao id="chf-decadas">
          Chefes do Governo em cada década
          <Info sobre="a lista e as datas"><Ler>Cada linha corresponde a dez anos e cada bloco a um chefe do Governo: quanto mais comprido, mais tempo no cargo. A cor indica o regime. Toque num bloco, ou escolha uma data, para ver quem governava.</Ler>A lista e as datas são as do Portal do Governo. Antes de 1834, quando não havia Presidente do Conselho, a lista indica o ministro do Reino ou outro equivalente; até 1826, algumas datas só têm o mês e contam-se a partir do dia 1. Entre 1828 e 1834 houve dois governos ao mesmo tempo: em cima, o absolutista; em baixo, o liberal. Os governos seguidos da mesma pessoa contam como uma só passagem. As fotografias vêm da Wikimedia Commons, com licenças livres.</Info>
        </TituloSeccao>
        <div className="chf-topo">
          <div className="chf-ficha" style={{ "--cor": COR[meus[0]?.regime ?? "democracia"] } as React.CSSProperties} aria-live="polite">
            {FOTOS[nome] ? <Rosto nome={nome} tamanho={76} key={nome} /> : <span className="chf-iniciais" aria-hidden="true">{nome.split(" ").filter((x) => /^[A-ZÁÉÍÓÚÂÊÔ]/.test(x)).map((x) => x[0]).filter((_, i, l) => i === 0 || i === l.length - 1).join("")}</span>}
            <div>
              <h3>{nome}</h3>
              <p className="chf-tempo"><b><Rolo texto={p ? duracao(p.dias) : duracao(meus.reduce((s, m) => s + diasEntre(m.inicio, m.fim ?? hoje), 0))} sempre /></b>{p && p.vezes > 1 && <span>em {p.vezes} passagens pelo cargo</span>}</p>
              <ol>{meus.map((m) => <li key={m.inicio}><i style={{ background: COR[m.regime] }} />{quando(m)}{m.cargo && <small>{m.cargo}{m.lado ? (m.lado === "a" ? ", do lado absolutista" : ", do lado liberal") : ""}{m.governos > 1 ? `, com ${m.governos} governos` : ""}</small>}</li>)}</ol>
            </div>
          </div>
          <div className="chf-dia" data-sem-imagem>
            <label><span>Chefe do Governo numa data à escolha</span><input type="date" min={mandatos[0].inicio} max={hoje} value={dia} onChange={(e) => { if (e.target.value && e.target.value >= mandatos[0].inicio && e.target.value <= hoje) irPara(e.target.value); else setDia(""); }} /></label>
            <div>{DIAS_BONS.map(([d, t]) => <button type="button" key={d} aria-pressed={dia === d} onClick={() => irPara(d)}>{t}</button>)}</div>
            {dia && <p>{nesse.length ? <>A {data(dia)}: <b>{nesse.map((m) => m.nome).join(" e ")}</b>{nesse.length > 1 ? ", um de cada lado" : ""}. {depois > 1 ? <>Desde essa data até hoje, {n0(depois)} pessoas chefiaram o Governo.</> : null}</> : <>A {data(dia)} não há chefe do Governo na lista.</>}</p>}
          </div>
        </div>
        <Decadas mandatos={mandatos} hoje={hoje} nome={nome} escolher={escolher} dia={dia} />
        <ul className="chf-legenda">{REGIMES.map((r) => <li key={r.id}><i style={{ background: r.cor }} />{r.nome}<small>{r.anos}</small></li>)}</ul>
      </section>
      <Duracoes mandatos={mandatos} hoje={hoje} regimes={regimes} nome={nome} escolher={escolher} />
      <Mais pessoas={pessoas} nome={nome} escolher={escolher} />
    </>
  );
}
const noDia = (l: Mandato[], d: string, hoje: string) => { const x = l.filter((m) => m.inicio <= d && (m.fim ?? hoje) > d); return x.length ? x : l.filter((m) => m.inicio <= d && (m.fim ?? hoje) >= d); };

function Decadas({ mandatos, hoje, nome, escolher, dia }: { mandatos: Mandato[]; hoje: string; nome: string; escolher: (n: string) => void; dia: string }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1100), M = W < 560 ? 38 : 54, H = W < 560 ? 27 : 32, G = 5, L = W - M, vista = useRef<SVGSVGElement>(null), [viva, setViva] = useState(false), anoH = Number(hoje.slice(0, 4)), ultima = Math.floor(anoH / 10) * 10, decadas = Array.from({ length: (ultima - 1820) / 10 + 1 }, (_, i) => 1820 + i * 10);
  useEffect(() => { const el = vista.current; if (!el) return; const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setViva(true); o.disconnect(); } }, { rootMargin: "0px 0px -12% 0px" }); o.observe(el); return () => o.disconnect(); }, []);
  const pecas = useMemo(() => decadas.map((a) => {
    const t0 = Date.UTC(a, 0, 1), t1 = Date.UTC(a + 10, 0, 1), x = (t: number) => ((t - t0) / (t1 - t0)) * L;
    return mandatos.flatMap((m, i) => { const i0 = Date.parse(m.inicio), i1 = Date.parse(m.fim ?? hoje); if (i1 < t0 || i0 >= t1) return []; const p = Math.max(0, x(Math.max(i0, t0))), q = x(Math.min(i1, t1)); return [{ m, i, x: p, w: Math.max(q - p, 1.2) }]; });
  }), [mandatos, hoje, L]); // eslint-disable-line react-hooks/exhaustive-deps
  const A = decadas.length * (H + G) + 20, y = (k: number) => 20 + k * (H + G), kd = dia ? Math.floor((Number(dia.slice(0, 4)) - 1820) / 10) : -1, xd = dia ? M + ((Date.parse(dia) - Date.UTC(1820 + kd * 10, 0, 1)) / (Date.UTC(1830 + kd * 10, 0, 1) - Date.UTC(1820 + kd * 10, 0, 1))) * L : 0;
  return (
    <div ref={caixa} className="chf-decadas">
      <svg ref={vista} data-denso data-viva={viva ? "" : undefined} width={W} height={A} viewBox={`0 0 ${W} ${A}`} role="group" aria-label="Chefes do Governo de Portugal, uma linha por década, de 1820 até hoje">
        {Array.from({ length: 10 }, (_, i) => <g key={i} className="chf-ano"><text x={M + (i / 10) * L + 3} y={12}>{W < 560 ? i : `…${i}`}</text><line x1={M + (i / 10) * L} x2={M + (i / 10) * L} y1={16} y2={A - G} /></g>)}
        {decadas.map((a, k) => (
          <g key={a} transform={`translate(0 ${y(k)})`}>
            <text className="chf-decada" x={M - 8} y={H / 2} textAnchor="end">{a}</text>
            <g className="chf-linha" style={{ animationDelay: `${k * 45}ms` }}>
              {pecas[k].map(({ m, i, x, w }) => {
                const meia = m.lado ? H / 2 - 0.75 : H, y0 = m.lado === "l" ? H / 2 + 0.75 : 0, cabe = w > m.curto.length * 6.7 + 12, eu = m.nome === nome;
                return (
                  <g key={i} className={`chf-peca${eu ? " eleita" : ""}`} onClick={() => escolher(m.nome)} data-dica={`${m.nome}\n${quando(m)}\n${duracao(diasEntre(m.inicio, m.fim ?? hoje))}`}>
                    <rect x={M + x + (w > 4 ? 0.6 : 0)} y={y0} width={w > 4 ? w - 1.2 : Math.max(w - 0.5, 0.9)} height={meia} rx={w > 10 ? 3 : 0.5} style={{ fill: i % 2 ? COR[m.regime] : `color-mix(in oklab, ${COR[m.regime]} 80%, #fff)` }} />
                    {cabe && !m.lado && <text x={M + x + w / 2} y={H / 2} textAnchor="middle">{m.curto}</text>}
                  </g>
                );
              })}
            </g>
          </g>
        ))}
        {dia && <g className="chf-marca" transform={`translate(${xd} ${y(kd)})`}><line y1={-4} y2={H + 4} /><path d="M-5-10h10l-5 7z" /></g>}
      </svg>
    </div>
  );
}

const ESCALA: [number, string][] = [[1, "1 dia"], [7, "1 semana"], [30.4, "1 mês"], [182, "6 meses"], [365, "1 ano"], [1461, "4 anos"], [3652, "10 anos"], [13384, "36"]];
/** Cada passagem é um ponto, à distância do que durou (escala logarítmica); os que coincidem empilham-se. */
function Duracoes({ mandatos, hoje, regimes, nome, escolher }: { mandatos: Mandato[]; hoje: string; regimes: ResumoRegime[]; nome: string; escolher: (n: string) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1000), fino = W < 640, M = fino ? 0 : 236, R = fino ? 4.6 : 6, L = W - M - 16, x = (d: number) => Math.round((8 + (Math.log(Math.max(d, 0.8) / 0.8) / Math.log(13600 / 0.8)) * L) * 100) / 100; // arredondado: o servidor e o navegador nem sempre dão o mesmo logaritmo
  const filas = useMemo(() => REGIMES.map((r) => {
    const l = mandatos.filter((m) => m.regime === r.id && m.curto !== "Junta").map((m) => ({ m, d: diasEntre(m.inicio, m.fim ?? hoje) })).sort((a, b) => a.d - b.d), postos: { x: number; y: number }[] = [];
    for (const { d } of l) { const px = x(d); let y = 0; for (let t = 0; t < 60; t++) { y = (t % 2 ? 1 : -1) * Math.ceil(t / 2) * R * 0.95; if (postos.every((p) => (p.x - px) ** 2 + (p.y - y) ** 2 >= (2 * R + 0.6) ** 2)) break; } postos.push({ x: px, y }); }
    return { r, l, postos, alt: Math.max(...postos.map((p) => Math.abs(p.y)), 0) + R };
  }), [mandatos, hoje, L, R]); // eslint-disable-line react-hooks/exhaustive-deps
  const alturas = filas.map((f) => Math.max(f.alt * 2 + 22, 56) + (fino ? 40 : 0)), A = alturas.reduce((s, h) => s + h, 0) + 24; let topo = 0;
  const rep = regimes.find((r) => r.id === "republica")!;
  return (
    <section className="parlamento-seccao" aria-labelledby="chf-duracao">
      <TituloSeccao id="chf-duracao">
        Na Primeira República, metade dos mandatos não ultrapassou {porAlto(rep.mediana)}
        <Info sobre="quanto durou cada um"><Ler>Cada ponto é uma passagem pela chefia do Governo: quanto mais à direita, mais tempo durou. A escala não é linear e vai de dias a meses e anos. O traço é a mediana: metade das passagens durou menos.</Ler>Cada ponto é uma passagem pela chefia do Governo, sem interrupção. A escala é logarítmica, para mostrar no mesmo gráfico durações de dias e de anos. O traço marca a mediana: metade durou menos, metade durou mais. A Junta Revolucionária de 1915 e a de 1917 e a Junta de Salvação Nacional não entram.</Info>
      </TituloSeccao>
      <p className="parlamento-nota">Quanto tempo seguido esteve cada chefe do Governo no cargo, em cada regime.</p>
      <div ref={caixa} className="chf-duracoes">
        <svg data-denso width={W} height={A} viewBox={`0 0 ${W} ${A}`} role="group" aria-label="Duração de cada passagem pela chefia do Governo, por regime">
          {ESCALA.filter((_, i) => W >= 940 || [0, 2, 4, 5, 7].includes(i)).map(([d, t]) => <g key={d} className="chf-ano"><line x1={M + x(d)} x2={M + x(d)} y1={0} y2={A - 20} /><text x={M + x(d)} y={A - 5} textAnchor={d === 1 ? "start" : d > 9000 ? "end" : "middle"}>{d > 9000 ? "36 anos" : t}</text></g>)}
          {filas.map((f, k) => {
            const q = regimes.find((z) => z.id === f.r.id)!, y0 = topo, h = alturas[k], cy = y0 + (fino ? 40 : 0) + (h - (fino ? 40 : 0)) / 2; topo += h;
            return (
              <g key={f.r.id}>
                <line className="chf-sep" x1={0} x2={W} y1={y0} y2={y0} />
                <text className="chf-regime" x={0} y={fino ? y0 + 18 : cy - 7} style={{ fill: `color-mix(in oklab, ${f.r.cor} 72%, var(--tinta))` }}>{f.r.curto}</text>
                <text className="chf-regime-nota" x={0} y={fino ? y0 + 34 : cy + 11}>{q.pessoas} pessoas, metade até {porAlto(q.mediana)}</text>
                <line className="chf-mediana" x1={M + x(q.mediana)} x2={M + x(q.mediana)} y1={cy - f.alt - 5} y2={cy + f.alt + 5} style={{ stroke: f.r.cor }} />
                {f.l.map(({ m, d }, i) => <circle key={`${m.inicio}${m.nome}`} className={`chf-ponto${m.nome === nome ? " eleito" : ""}`} cx={M + f.postos[i].x} cy={cy + f.postos[i].y} r={R} style={{ fill: f.r.cor, animationDelay: `${i * 9}ms` }} onClick={() => escolher(m.nome)} data-dica={`${m.nome}\n${duracao(d)}${m.fim ? "" : ", até hoje"}\n${quando(m)}`} />)}
              </g>
            );
          })}
        </svg>
      </div>
      <p className="parlamento-nota">Fonte: Portal do Governo.</p>
    </section>
  );
}

function Mais({ pessoas, nome, escolher }: { pessoas: PessoaChefe[]; nome: string; escolher: (n: string) => void }) {
  const [todos, setTodos] = useState(false), max = pessoas[0].dias / 365.25, l = pessoas.slice(0, todos ? pessoas.length : 14);
  return (
    <section className="parlamento-seccao" aria-labelledby="chf-mais">
      <TituloSeccao id="chf-mais">Tempo total na chefia do Governo<Info sobre="esta lista"><Ler>Cada barra é uma pessoa e o comprimento é o tempo total na chefia do Governo. Uma barra com vários segmentos corresponde a vários mandatos separados. A cor indica o regime.</Ler>Soma dos dias de todas as passagens de cada pessoa pela chefia do Governo. Cada segmento da barra é uma passagem, com a cor do regime. O dia da saída não se conta.</Info></TituloSeccao>
      <ol className="chf-mais">
        {l.map((p, i) => (
          <li key={p.nome}>
            <button type="button" aria-pressed={p.nome === nome} onClick={() => { escolher(p.nome); document.getElementById("chf-decadas")?.scrollIntoView({ block: "start" }); }}>
              <small>{i + 1}</small><span>{p.nome}</span><b>{duracao(p.dias)}</b>
              <i>{p.tempos.map(([r, a, f, d], k) => <em key={k} data-dica={`${p.nome}\n${quando({ inicio: a, fim: f })}\n${duracao(d)}`} style={{ width: `${(d / 365.25 / max) * 100}%`, background: COR[r], animationDelay: `${i * 40}ms` }} title={undefined} />)}</i>
            </button>
          </li>
        ))}
      </ol>
      <button type="button" className="chf-todos" data-sem-imagem onClick={() => setTodos(!todos)}>{todos ? "Ver só os primeiros" : `Ver as ${n0(pessoas.length)} pessoas`}</button>
      <p className="parlamento-nota">Fonte: Portal do Governo.</p>
    </section>
  );
}
