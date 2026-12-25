"use client";

/**
 * Desde o 25 de Abril: uma fita dos anos que se puxa, uma régua do tempo com três faixas (Belém, São Bento e a
 * Assembleia), uma reprodução que pára em cada posse e em cada eleição, o retrato do dia escolhido (quem chefiava
 * o Estado e o Governo, com as fotografias, e a Assembleia em hemiciclo), as contas até esse dia e os
 * primeiros-ministros, cada um com os seus governos na mesma régua.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { FitaAnos } from "@/components/eleicoes/FitaAnos";
import { Hemiciclo } from "@/components/eleicoes/Hemiciclo";
import { Simbolos } from "@/components/eleicoes/Pecas";
import { ComoLer, Info, Ler } from "@/components/Info";
import { Rosto } from "@/components/Rosto";
import { nomeGoverno, type DadosDemocracia, type EventoD, type GovernoD } from "@/lib/democraciaTipos";
import { numero } from "@/lib/formato";
import { corVar, ordemEspetro, partido } from "@/lib/partidos";
import { dataLonga } from "@/lib/periodos";
import { TituloSeccao } from "@/components/TituloSeccao";

const DIA = 86_400_000;
/** A sigla do partido na data: o CDS só passou a chamar-se CDS-PP em 1993. */
const sigla = (id: string, data: string) => (id === "cds" && data < "1993-01-01" ? "CDS" : partido(id).sigla);
const lista = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} e ${xs[xs.length - 1]}` : xs[0] ?? "");
const diasEntre = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / DIA);
const dataDe = (inicio: string, n: number) => new Date(Date.parse(`${inicio}T12:00:00Z`) + Math.round(n) * DIA).toISOString().slice(0, 10);

/** O padrão de um Governo: as cores dos partidos em faixas, ou riscado (provisórios) ou ponteado (iniciativa presidencial). */
function fundo(g: GovernoD): string {
  if (!g.partidos.length) return g.tipo === "provisorio" ? "url(#dm-provisorio)" : "url(#dm-presidencial)";
  return corVar(g.partidos[0]);
}

function useLargura(): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(900);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setW(Math.max(300, el.clientWidth));
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

export function Democracia({ d }: { d: DadosDemocracia }) {
  const total = diasEntre(d.inicio, d.hoje);
  const [dia, setDiaEstado] = useState(total);
  const diaRef = useRef(total);
  const setDia = (v: number) => { diaRef.current = v; setDiaEstado(v); };
  const [aTocar, setATocar] = useState(false);
  const [depressa, setDepressa] = useState(false);
  const depressaRef = useRef(false);
  depressaRef.current = depressa;
  const [caixa, w] = useLargura();
  const estreito = w < 560;
  const svg = useRef<SVGSVGElement>(null);
  const arrastar = useRef(false);

  // As paragens da reprodução: os dias com acontecimentos (posses e eleições)
  const paragens = useMemo(() => {
    const m = new Map<string, EventoD[]>();
    for (const e of d.eventos) m.set(e.data, [...(m.get(e.data) ?? []), e]);
    return [...m.entries()].map(([data, evs]) => ({ data, dia: diasEntre(d.inicio, data), evs, eleicao: evs.some((e) => e.faixa === "ar") }));
  }, [d]);
  const [paragem, setParagem] = useState<number | null>(null);
  const rep = useRef({ k: 0, fase: "ir" as "ir" | "parar", t0: -1, de: 0 });

  // A reprodução: a agulha corre até ao acontecimento seguinte e pára o tempo de o ler
  useEffect(() => {
    if (!aTocar) return;
    const r = rep.current;
    let id = 0;
    const passo = (t: number) => {
      if (r.t0 < 0) r.t0 = t;
      const vel = depressaRef.current ? 2.4 : 1;
      if (r.fase === "ir") {
        const alvo = r.k < paragens.length ? paragens[r.k].dia : total;
        const dur = Math.min(1400, Math.max(420, ((alvo - r.de) / 365) * 380)) / vel;
        const p = Math.min(1, (t - r.t0) / dur);
        setDia(r.de + (alvo - r.de) * (1 - (1 - p) ** 3));
        if (p >= 1) {
          if (r.k >= paragens.length) { setATocar(false); setParagem(null); return; }
          r.fase = "parar"; r.t0 = t; setParagem(r.k);
        }
      } else if (t - r.t0 > (1700 + 900 * (paragens[r.k].evs.length - 1)) / vel) {
        r.k += 1; r.fase = "ir"; r.t0 = t; r.de = diaRef.current;
      }
      id = requestAnimationFrame(passo);
    };
    id = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aTocar, paragens, total]);

  const tocar = () => {
    if (aTocar) { setATocar(false); setParagem(null); return; }
    let de = diaRef.current;
    if (de >= total - 1) { de = 0; setDia(0); }
    const k = de < 0.5 ? 0 : paragens.findIndex((p) => p.dia > de + 0.5);
    rep.current = { k: k < 0 ? paragens.length : k, fase: "ir", t0: -1, de };
    setATocar(true);
  };
  // Um passo: a agulha desliza até ao acontecimento anterior ou ao seguinte
  const salto = useRef(0);
  const parar = () => { setATocar(false); setParagem(null); cancelAnimationFrame(salto.current); };
  const irPara = (alvo: number) => {
    cancelAnimationFrame(salto.current);
    const de = diaRef.current, t0 = performance.now();
    const dur = Math.min(900, Math.max(380, (Math.abs(alvo - de) / 365) * 260));
    const anda = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      setDia(de + (alvo - de) * (1 - (1 - p) ** 3));
      if (p < 1) salto.current = requestAnimationFrame(anda);
    };
    salto.current = requestAnimationFrame(anda);
  };
  const passo = (sentido: 1 | -1) => {
    setATocar(false); setParagem(null);
    const n = diaRef.current;
    const p = sentido > 0 ? paragens.find((x) => x.dia > n + 0.5) : [...paragens].reverse().find((x) => x.dia < n - 0.5);
    if (p) irPara(p.dia);
  };

  const data = dataDe(d.inicio, dia);
  const seguinte = paragens.find((x) => x.dia > dia + 0.5) ?? null;
  const anterior = [...paragens].reverse().find((x) => x.dia < dia - 0.5) ?? null;
  const atual = paragem !== null ? paragens[paragem] : null;
  const mostrarData = aTocar && atual ? atual.data : data;
  const diaMostrado = aTocar && atual ? atual.dia : dia;
  const cronica = atual && aTocar ? atual : [...paragens].reverse().find((p) => p.data <= data) ?? null;
  const presidente = [...d.presidentes].reverse().find((p) => p.inicio <= data) ?? d.presidentes[0];
  const governo = [...d.governos].reverse().find((g) => g.inicio <= data) ?? null;
  const eleicao = [...d.eleicoes].reverse().find((e) => e.data <= data) ?? null;
  const totalDeputados = eleicao ? eleicao.cands.reduce((s, c) => s + c.mandatos, 0) : 0;
  const doGoverno = eleicao && governo && governo.partidos.length
    ? eleicao.cands.filter((c) => c.partidos.some((p) => governo.partidos.includes(p.id))).reduce((s, c) => s + c.mandatos, 0)
    : null;
  const contas = {
    governos: d.governos.filter((g) => g.inicio <= data).length,
    pms: new Set(d.governos.filter((g) => g.inicio <= data).map((g) => g.pm)).size,
    presidentes: d.presidentes.filter((p) => p.inicio <= data && !p.nome.startsWith("Junta")).length,
    eleicoes: d.eleicoes.filter((e) => e.data <= data).length,
  };

  // A régua: posições em píxeis
  const M = { e: 6, d: 6 };
  const X = (n: number) => M.e + (n / total) * (w - M.e - M.d);
  const xData = (iso: string | null) => X(iso ? Math.min(total, diasEntre(d.inicio, iso)) : total);
  const L = estreito
    ? { pr: { y: 22, h: 22 }, gov: { y: 66, h: 28 }, ar: { y: 116, h: 104 }, eixo: 236, altura: 248 }
    : { pr: { y: 24, h: 28 }, gov: { y: 76, h: 36 }, ar: { y: 136, h: 132 }, eixo: 288, altura: 300 };

  const anos: number[] = [];
  const cada = estreito ? 10 : 5;
  for (let a = Math.ceil(1974 / cada) * cada; a <= Number(d.hoje.slice(0, 4)); a += cada) anos.push(a);

  // As camadas que não mudam com a agulha
  const camadas = useMemo(() => (
    <>
      <defs>
        <pattern id="dm-provisorio" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" className="dm-padrao-fundo" />
          <rect width="2.2" height="6" className="dm-padrao-risco" />
        </pattern>
        <pattern id="dm-presidencial" width="5" height="5" patternUnits="userSpaceOnUse">
          <rect width="5" height="5" className="dm-padrao-fundo" />
          <circle cx="2.5" cy="2.5" r="1.1" className="dm-padrao-risco" />
        </pattern>
      </defs>
      <text className="dm-faixa-nome" x={M.e} y={L.pr.y - 7}>Presidente da República</text>
      {d.presidentes.map((p, k) => {
        const x0 = xData(p.inicio), x1 = xData(p.fim);
        const nome = p.nome.startsWith("Junta") ? "" : p.nome;
        const curto = p.curto;
        const cabe = (t: string) => t.length * (estreito ? 5.6 : 6.6) + 10 < x1 - x0;
        return (
          <g key={p.inicio} className="dm-pr" data-par={k % 2 ? "" : undefined}>
            <rect x={x0} y={L.pr.y} width={Math.max(0.8, x1 - x0 - 1)} height={L.pr.h} rx={3}>
              <title>{`${p.nome}: ${dataLonga(p.inicio)} a ${p.fim ? dataLonga(p.fim) : "hoje"}`}</title>
            </rect>
            {nome && (cabe(nome) || cabe(curto)) && (
              <text x={x0 + 6} y={L.pr.y + L.pr.h / 2 + 4} aria-hidden="true">{cabe(nome) ? nome : curto}</text>
            )}
          </g>
        );
      })}
      <text className="dm-faixa-nome" x={M.e} y={L.gov.y - 7}>Governo</text>
      {d.governos.map((g) => {
        const x0 = xData(g.inicio), x1 = xData(g.fim);
        const larg = Math.max(0.8, x1 - x0 - 1);
        const ps = g.partidos;
        return (
          <g key={`${g.tipo}-${g.n}`} className="dm-gov">
            <title>{`${nomeGoverno(g)}: ${g.pm}${ps.length ? ` (${lista(ps.map((p) => sigla(p, g.inicio)))})` : g.nota ? ` (${g.nota.toLowerCase()})` : ""}, ${dataLonga(g.inicio)} a ${g.fim ? dataLonga(g.fim) : "hoje"}`}</title>
            {ps.length > 1
              ? ps.map((p, k) => <rect key={p} x={x0} y={L.gov.y + (k * L.gov.h) / ps.length} width={larg} height={L.gov.h / ps.length} style={{ fill: corVar(p) }} />)
              : <rect x={x0} y={L.gov.y} width={larg} height={L.gov.h} style={{ fill: fundo(g) }} />}
            {larg > (g.n.length * 7 + 6) && !estreito && (
              <text x={x0 + larg / 2} y={L.gov.y + L.gov.h / 2 + 4} textAnchor="middle" aria-hidden="true">{g.n}</text>
            )}
          </g>
        );
      })}
      <text className="dm-faixa-nome" x={M.e} y={L.ar.y - 7}>Assembleia: deputados de cada partido</text>
      {d.eleicoes.map((e, k) => {
        const x0 = xData(e.data), x1 = xData(d.eleicoes[k + 1]?.data ?? null);
        const tot = e.cands.reduce((s, c) => s + c.mandatos, 0);
        let y = L.ar.y;
        const ordem = [...e.cands].sort((a, b) => ordemEspetro(a.id) - ordemEspetro(b.id) || b.votos - a.votos);
        return (
          <g key={e.id} className="dm-ar">
            {ordem.map((c) => {
              const h = (c.mandatos / tot) * L.ar.h;
              const r = <rect key={c.sigla} x={x0} y={y} width={Math.max(0.8, x1 - x0 - 1)} height={Math.max(0.5, h - 0.6)} style={{ fill: c.cor }}>
                <title>{`${e.constituinte ? "Assembleia Constituinte" : "Legislativas"} de ${dataLonga(e.data)}: ${c.sigla}, ${c.mandatos} ${c.mandatos === 1 ? "deputado" : "deputados"} de ${tot}`}</title>
              </rect>;
              y += h;
              return r;
            })}
          </g>
        );
      })}
      <line className="dm-metade" x1={xData(d.eleicoes[0]?.data ?? d.inicio)} x2={X(total)} y1={L.ar.y + L.ar.h / 2} y2={L.ar.y + L.ar.h / 2} />
      {anos.map((a) => (
        <g key={a} className="dm-ano">
          <line x1={xData(`${a}-01-01`)} x2={xData(`${a}-01-01`)} y1={L.eixo - 12} y2={L.eixo - 6} />
          <text x={xData(`${a}-01-01`)} y={L.eixo + 8} textAnchor="middle">{a}</text>
        </g>
      ))}
    </>
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [w, estreito, d, total]);

  const mover = (cx: number) => {
    const r = svg.current?.getBoundingClientRect();
    if (!r) return;
    const n = ((cx - r.left) / r.width * w - M.e) / (w - M.e - M.d) * total;
    setDia(Math.max(0, Math.min(total, n)));
  };

  // Os primeiros-ministros, pela ordem em que chegaram ao cargo
  const pms = useMemo(() => {
    const out: { nome: string; governos: GovernoD[] }[] = [];
    for (const g of d.governos) {
      const p = out.find((x) => x.nome === g.pm);
      if (p) p.governos.push(g); else out.push({ nome: g.pm, governos: [g] });
    }
    return out;
  }, [d]);
  const pct = (iso: string | null) => (Math.min(total, iso ? diasEntre(d.inicio, iso) : total) / total) * 100;
  const agoraPct = (dia / total) * 100;

  return (
    <div className="dm">
      <section className="dm-heroi" aria-label="O dia escolhido">
        <div className="dm-dia" aria-live={aTocar ? "off" : "polite"}>
          {/* A reprodução mostra a data do acontecimento (fica parada o tempo de se ler); ao arrastar, a da agulha */}
          <p className="dm-data" key={mostrarData}>{dataLonga(mostrarData)}</p>
          <p className="dm-contador">{diaMostrado < 0.5 ? "O primeiro dia" : `Dia ${numero(Math.round(diaMostrado) + 1, 0)} desde o 25 de Abril`}</p>
          {cronica && (
            <ul className="dm-cronica" key={`${cronica.data}-${aTocar}`} aria-label={aTocar ? "O que aconteceu neste dia" : "O último acontecimento até este dia"}>
              {!aTocar && cronica.data !== mostrarData && <li className="dm-cronica-quando">O último acontecimento: {dataLonga(cronica.data)}</li>}
              {cronica.evs.map((e, k) => (
                <li key={k} data-faixa={e.faixa} style={{ animationDelay: `${k * 0.45}s` }}>
                  <b>{e.titulo}</b>
                  <span className="dm-cronica-cara" aria-hidden="true">
                    {e.pessoa ? <Rosto nome={e.pessoa} tamanho={estreito ? 40 : 44} />
                      : e.partidos?.length ? <Simbolos ids={e.partidos} cores={e.partidos.map(corVar)} altura={24} /> : null}
                  </span>
                  <span className="dm-cronica-texto">{e.texto}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <FitaAnos inicio={d.inicio} hoje={d.hoje} total={total} dia={dia} paragens={paragens} largura={w} estreito={estreito}
        aoMudar={setDia} aoPegar={parar} />

      <section className="dm-regua-seccao" aria-labelledby="dm-regua">
        <h2 id="dm-regua" className="sr-only">A régua do tempo desde 1974<Info rotulo="Como se lê este gráfico"><Ler>O tempo corre da esquerda para a direita. Em cima estão os Presidentes, a seguir os governos, com a cor do partido, e em baixo a Assembleia: quanto mais larga a faixa de uma cor, mais deputados tinha esse partido.</Ler></Info></h2>
        <div className="dm-controlos">
          <button type="button" className="dm-tocar" aria-pressed={aTocar} onClick={tocar}>
            <svg viewBox="0 0 24 24" width={18} height={18} aria-hidden="true">
              {aTocar ? <path d="M8 5.5v13M16 5.5v13" /> : <path d="M8 5.2v13.6L19 12z" />}
            </svg>
            <span>{aTocar ? "Pausar" : dia >= total - 1 ? "Ver desde 1974" : "Continuar"}</span>
          </button>
          <button type="button" className="dm-depressa" aria-pressed={depressa} onClick={() => setDepressa((x) => !x)}
            title="Passar os acontecimentos mais depressa">2×</button>
          <div className="dm-passos" role="group" aria-label="Andar um acontecimento de cada vez">
            <button type="button" onClick={() => passo(-1)} disabled={!anterior} aria-label="Acontecimento anterior"
              title={anterior ? `Acontecimento anterior: ${dataLonga(anterior.data)}` : undefined}>
              <svg viewBox="0 0 24 24" width={18} height={18} aria-hidden="true"><path d="M14.5 6 8.5 12l6 6" /></svg>
            </button>
            <button type="button" onClick={() => passo(1)} disabled={!seguinte} aria-label="Acontecimento seguinte"
              title={seguinte ? `Acontecimento seguinte: ${dataLonga(seguinte.data)}` : undefined}>
              <svg viewBox="0 0 24 24" width={18} height={18} aria-hidden="true"><path d="m9.5 6 6 6-6 6" /></svg>
            </button>
          </div>
        </div>
        <div className="dm-regua" ref={caixa}>
          <svg ref={svg} viewBox={`0 0 ${w} ${L.altura}`} width={w} height={L.altura} role="img"
            aria-label={`Régua do tempo de 1974 a ${d.hoje.slice(0, 4)}: os Presidentes da República, os governos coloridos pelos partidos e os deputados de cada partido na Assembleia.`}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); arrastar.current = true; parar(); mover(e.clientX); }}
            onPointerMove={(e) => { if (arrastar.current) mover(e.clientX); }}
            onPointerUp={() => { arrastar.current = false; }} onPointerCancel={() => { arrastar.current = false; }}>
            {camadas}
            {aTocar && atual && atual.evs.map((e) => {
              const y = e.faixa === "pr" ? L.pr.y + L.pr.h / 2 : e.faixa === "gov" ? L.gov.y + L.gov.h / 2 : L.ar.y + L.ar.h / 2;
              return <circle key={`${atual.data}-${e.faixa}`} className="dm-pulso" cx={X(atual.dia)} cy={y} r={10} aria-hidden="true" />;
            })}
            <g className="dm-agulha" style={{ transform: `translateX(${X(dia)}px)` }} aria-hidden="true">
              <line x1={0} x2={0} y1={L.pr.y - 4} y2={L.ar.y + L.ar.h + 4} />
              <circle cx={0} cy={L.pr.y - 4} r={5} />
            </g>
          </svg>
        </div>
        <ul className="dm-legenda" aria-hidden="true">
          <li><i className="dm-legenda-prov" />Governo provisório</li>
          <li><i className="dm-legenda-pres" />Iniciativa presidencial</li>
          <li><i className="dm-legenda-metade" />Metade dos deputados</li>
        </ul>
      </section>

        <dl className="dm-contas" aria-label="As contas até ao dia escolhido">
          <div><dt>Governos</dt><dd>{contas.governos}</dd></div>
          <div><dt>Primeiros-ministros</dt><dd>{contas.pms}</dd></div>
          <div><dt>Presidentes da República</dt><dd>{contas.presidentes}</dd></div>
          <div>
            <dt>
              Eleições para a Assembleia
              <Info sobre="as eleições contadas">Com a da Assembleia Constituinte, em 1975.</Info>
            </dt>
            <dd>{contas.eleicoes}</dd>
          </div>
        </dl>

      <section className="dm-retrato" aria-label="Quem estava em funções no dia escolhido">
          <dl className="dm-cargos">
          <div>
            <dt>Presidente da República</dt>
            <dd className="dm-cara">
              <Rosto nome={presidente.nome} tamanho={64} key={presidente.nome} classe="dm-rosto" />
              <span>
                <strong>{presidente.nome}</strong>
                <small>{presidente.nome.startsWith("Junta") ? "Até à nomeação do Presidente" : `Desde ${dataLonga(presidente.inicio)}`}</small>
              </span>
            </dd>
          </div>
          <div>
            <dt>Governo</dt>
            <dd className="dm-cara">
              <Rosto nome={governo ? governo.pm : "Junta de Salvação Nacional"} tamanho={64} key={governo?.pm ?? "junta"} classe="dm-rosto" />
              <span>
              {governo ? (
                <>
                  <strong>
                    {governo.pm}
                    {governo.partidos.length > 0 && <Simbolos ids={governo.partidos} cores={governo.partidos.map(corVar)} altura={20} />}
                  </strong>
                  <small>
                    {nomeGoverno(governo)}, desde {dataLonga(governo.inicio)}
                    {governo.partidos.length ? `: ${lista(governo.partidos.map((p) => sigla(p, governo.inicio)))}` : governo.nota ? `: ${governo.nota.toLowerCase()}` : ""}
                  </small>
                  {governo.nota && governo.partidos.length > 0 && <small className="dm-nota">{governo.nota}.</small>}
                </>
              ) : (
                <><strong>Junta de Salvação Nacional</strong><small>O I Governo Provisório toma posse a 16 de maio de 1974</small></>
              )}
              </span>
            </dd>
          </div>
          <div className="dm-cargo-ar">
            <dt>Assembleia{eleicao && <ComoLer>Cada ponto é um deputado eleito, com a cor do partido, da esquerda para a direita.</ComoLer>}</dt>
            <dd>
              {eleicao ? (
                <>
                  <Hemiciclo cands={eleicao.cands} rotulo={`${eleicao.constituinte ? "Assembleia Constituinte" : "Assembleia da República"} eleita a ${dataLonga(eleicao.data)}: ${totalDeputados} deputados`} classe="dm-hemiciclo" />
                  <small>
                    {eleicao.constituinte ? "Assembleia Constituinte" : "Legislativas"} de {dataLonga(eleicao.data)}
                    {doGoverno !== null && <>: {doGoverno} dos {totalDeputados} deputados eram dos partidos do Governo</>}
                  </small>
                </>
              ) : <small>As primeiras eleições livres foram a 25 de abril de 1975.</small>}
            </dd>
          </div>
        </dl>
      </section>

      <section className="parlamento-seccao" aria-labelledby="dm-pms">
        <TituloSeccao id="dm-pms">
          Quem chefiou o Governo
          <Info sobre="os primeiros-ministros"><Ler>Cada linha é uma pessoa e o tempo corre da esquerda para a direita. A barra são os anos em que chefiou o Governo, com a cor do partido; o número à direita são os dias que lá esteve.</Ler>Uma linha por primeiro-ministro, pela ordem em que chegou ao cargo, com os seus governos na mesma régua do tempo. À
            direita, os dias como primeiro-ministro até ao dia escolhido (a soma dos dias dos seus governos).
          </Info>
        </TituloSeccao>
        <ol className="dm-pms" style={{ "--agora": `${agoraPct}%` } as React.CSSProperties}>
          <li className="dm-pms-eixo" aria-hidden="true">
            <span />
            <span className="dm-pm-pista dm-pm-anos">
              {[1980, 1990, 2000, 2010, 2020].filter((a) => `${a}` <= d.hoje.slice(0, 4)).map((a) => (
                <b key={a} style={{ left: `${pct(`${a}-01-01`)}%` }}>{a}</b>
              ))}
            </span>
            <span />
          </li>
          {pms.map((p) => {
            const diasAte = p.governos.reduce((s, g) => {
              const ini = diasEntre(d.inicio, g.inicio), fim = Math.min(dia, g.fim ? diasEntre(d.inicio, g.fim) : total);
              return s + Math.max(0, fim - ini);
            }, 0);
            const atual = governo && p.governos.includes(governo);
            return (
              <li key={p.nome} data-atual={atual ? "" : undefined} data-futuro={diasAte <= 0 ? "" : undefined}>
                <span className="dm-pm-nome"><Rosto nome={p.nome} tamanho={30} /><span>{p.nome}</span></span>
                <span className="dm-pm-pista">
                  {p.governos.map((g) => (
                    <i key={`${g.tipo}-${g.n}`} title={`${nomeGoverno(g)}: ${dataLonga(g.inicio)} a ${g.fim ? dataLonga(g.fim) : "hoje"}`}
                      style={{ left: `${pct(g.inicio)}%`, width: `${Math.max(0.35, pct(g.fim) - pct(g.inicio))}%`, background: g.partidos.length ? corVar(g.partidos[0]) : undefined }}
                      data-sem={g.partidos.length ? undefined : g.tipo} />
                  ))}
                  <b className="dm-pm-veu" aria-hidden="true" />
                </span>
                <span className="dm-pm-dias">{diasAte > 0 ? `${numero(Math.round(diasAte), 0)} dias` : ""}</span>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
