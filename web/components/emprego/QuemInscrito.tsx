"use client";

/**
 * Quem está inscrito como desempregado, no continente ou num concelho (dados do IEFP): os números do mês, um retrato
 * de cem pessoas (cada uma é 1 % dos inscritos) por sexo, idade, escolaridade, tempo de inscrição e o que procuram,
 * os motivos de quem se inscreveu no mês, a evolução desde 2013 e os concelhos onde mais desceu e mais subiu num ano.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import type { DadosDesemprego, Parte } from "@/lib/desempregoRegistadoTipos";
import { numero, numeroComSinal } from "@/lib/formato";
import { periodoCurto, periodoLongo } from "@/lib/periodos";

import "./quem.css";

const ID_MAPA = "pt.emprego.desemprego-registado";

const DIMENSOES: { parte: Parte; rotulo: string; cores: string[] }[] = [
  { parte: "sexo", rotulo: "Sexo", cores: ["var(--homens)", "var(--mulheres)"] },
  { parte: "idade", rotulo: "Idade", cores: ["var(--qi-2)", "var(--qi-3)", "var(--qi-4)", "var(--qi-6)"] },
  { parte: "escolaridade", rotulo: "Escolaridade", cores: ["var(--qi-1)", "var(--qi-2)", "var(--qi-3)", "var(--qi-4)", "var(--qi-5)", "var(--qi-6)"] },
  { parte: "duracao", rotulo: "Inscritos há", cores: ["var(--qi-2)", "var(--qi-5)"] },
  { parte: "procura", rotulo: "O que procuram", cores: ["var(--qi-2)", "var(--qi-5)"] },
];

/** Reparte 100 pessoas pelos grupos (o método dos maiores restos: a soma dá sempre 100). */
function cem(valores: number[]): number[] {
  const total = valores.reduce((s, v) => s + v, 0);
  if (!total) return valores.map(() => 0);
  const exatos = valores.map((v) => (v / total) * 100);
  const inteiros = exatos.map(Math.floor);
  let falta = 100 - inteiros.reduce((s, v) => s + v, 0);
  const ordem = exatos.map((e, i) => [e - Math.floor(e), i]).sort((a, b) => b[0] - a[0]);
  for (const [, i] of ordem) { if (falta-- <= 0) break; inteiros[i] += 1; }
  return inteiros;
}

const pct = (v: number, t: number) => `${numero(t ? (v / t) * 100 : 0, 0)} %`;

function useLargura(): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setW(Math.max(280, el.clientWidth));
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** A evolução desde 2013, com o ponto mais alto, o mais baixo e o último, e o valor de cada mês ao passar. */
function Evolucao({ serie, nome }: { serie: [string, number][]; nome: string }) {
  const [caixa, w] = useLargura();
  const [aqui, setAqui] = useState<number | null>(null);
  const estreito = w < 520;
  const H = estreito ? 200 : 240;
  const M = { e: estreito ? 44 : 56, d: 14, c: 30, b: 26 };
  const vals = serie.map((x) => x[1]);
  const max = Math.max(...vals), min = Math.min(...vals);
  const kMax = vals.indexOf(max), kMin = vals.lastIndexOf(min);
  const topo = max * 1.08;
  const X = (k: number) => M.e + (k / Math.max(1, serie.length - 1)) * (w - M.e - M.d);
  const Y = (v: number) => M.c + (1 - v / topo) * (H - M.c - M.b);
  const linha = serie.map((p, k) => `${k ? "L" : "M"}${X(k).toFixed(1)},${Y(p[1]).toFixed(1)}`).join("");
  const area = `${linha}L${X(serie.length - 1).toFixed(1)},${Y(0)}L${X(0).toFixed(1)},${Y(0)}Z`;
  const passo = topo > 300_000 ? 100_000 : topo > 30_000 ? 10_000 : topo > 3_000 ? 1_000 : topo > 300 ? 100 : topo > 30 ? 10 : 1;
  const grelha: number[] = [];
  for (let v = 0; v <= topo; v += passo * (topo / passo > 6 ? 2 : 1)) grelha.push(v);
  const anos = serie.map((p, k) => [p[0], k] as const).filter(([m]) => m.endsWith("-01") && Number(m.slice(0, 4)) % (estreito ? 4 : 2) === 0);
  const mover = (cx: number) => {
    const r = caixa.current?.getBoundingClientRect();
    if (!r) return;
    const k = Math.round(((cx - r.left - M.e) / (w - M.e - M.d)) * (serie.length - 1));
    setAqui(Math.max(0, Math.min(serie.length - 1, k)));
  };
  const ult = serie.length - 1;
  const rotulo = (k: number, texto: string, cima: boolean) => {
    const x = X(k), y = Y(vals[k]) + (cima ? -11 : 19);
    const ancora = x > w - 110 ? "end" : x < M.e + 60 ? "start" : "middle";
    return <text x={x} y={y} textAnchor={ancora} className="qi-ev-rotulo">{texto}</text>;
  };
  return (
    <div className="qi-ev" ref={caixa}>
      <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} role="img"
        aria-label={`${nome}: ${numero(vals[0], 0)} desempregados inscritos em ${periodoLongo(serie[0][0], "mensal")}, ${numero(vals[ult], 0)} em ${periodoLongo(serie[ult][0], "mensal")}. O máximo foi ${numero(max, 0)} (${periodoLongo(serie[kMax][0], "mensal")}) e o mínimo ${numero(min, 0)} (${periodoLongo(serie[kMin][0], "mensal")}).`}
        onPointerMove={(e) => mover(e.clientX)} onPointerDown={(e) => mover(e.clientX)} onPointerLeave={() => setAqui(null)}>
        <defs>
          <linearGradient id="qi-ev-grad" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--azulejo)" stopOpacity="0.28" />
            <stop offset="1" stopColor="var(--azulejo)" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {grelha.map((v) => (
          <g key={v} className="qi-ev-grelha">
            <line x1={M.e} x2={w - M.d} y1={Y(v)} y2={Y(v)} />
            <text x={M.e - 6} y={Y(v) + 4} textAnchor="end">{v >= 1000 ? `${numero(v / 1000, 0)} mil` : numero(v, 0)}</text>
          </g>
        ))}
        {anos.map(([m, k]) => <text key={m} className="qi-ev-ano" x={X(k)} y={H - 6} textAnchor="middle">{m.slice(0, 4)}</text>)}
        <path d={area} fill="url(#qi-ev-grad)" />
        <path d={linha} className="qi-ev-linha" />
        <circle cx={X(kMax)} cy={Y(max)} r={4} className="qi-ev-marca" />
        {kMin !== ult && <circle cx={X(kMin)} cy={Y(min)} r={4} className="qi-ev-marca" />}
        <circle cx={X(ult)} cy={Y(vals[ult])} r={5} className="qi-ev-fim" />
        {rotulo(kMax, `${numero(max, 0)} em ${periodoCurto(serie[kMax][0], "mensal")}`, true)}
        {kMin !== ult && Math.abs(kMin - kMax) > 12 && rotulo(kMin, `${numero(min, 0)} em ${periodoCurto(serie[kMin][0], "mensal")}`, false)}
        {aqui !== null && (
          <g className="qi-ev-aqui" aria-hidden="true">
            <line x1={X(aqui)} x2={X(aqui)} y1={M.c} y2={Y(0)} />
            <circle cx={X(aqui)} cy={Y(vals[aqui])} r={4.5} />
          </g>
        )}
      </svg>
      <p className="qi-ev-leitura" aria-live="polite">
        {aqui !== null
          ? <><b>{numero(vals[aqui], 0)}</b> no fim de {periodoLongo(serie[aqui][0], "mensal")}</>
          : <><b>{numero(vals[ult], 0)}</b> no fim de {periodoLongo(serie[ult][0], "mensal")}, {numero((1 - vals[ult] / max) * 100, 0)}&nbsp;% abaixo do máximo, de {periodoLongo(serie[kMax][0], "mensal")}</>}
      </p>
    </div>
  );
}

export function QuemInscrito({ d }: { d: DadosDesemprego }) {
  const [escolha, setEscolha] = useState("");
  const [dim, setDim] = useState<Parte>("sexo");
  const [mapa, setMapa] = useState<{ periodos: string[]; valores: Record<string, Record<string, number>> } | null>(null);
  const topo = useRef<HTMLDivElement>(null);
  const nomes = useMemo(() => new Map(d.concelhos.map((c) => [c.codigo, c.nome])), [d]);
  const det = escolha ? d.detalhe[escolha] : d.continente;
  const nome = escolha ? nomes.get(escolha)! : "Continente";
  const mes = periodoLongo(d.mes, "mensal");
  const mesSo = mes.split(" ")[0];
  const variacao = escolha
    ? d.variacoes.find((v) => v.codigo === escolha)
    : { codigo: "", agora: d.variacoes.reduce((s, v) => s + v.agora, 0), antes: d.variacoes.reduce((s, v) => s + v.antes, 0) };

  // A série de um concelho vem dos valores do mapa, que só se pedem quando se escolhe um concelho
  useEffect(() => {
    if (!escolha || mapa) return;
    let vivo = true;
    fetch(`/dados/mapa/${ID_MAPA}`).then((r) => (r.ok ? r.json() : null)).then((m) => { if (vivo && m) setMapa(m); }).catch(() => {});
    return () => { vivo = false; };
  }, [escolha, mapa]);
  const serie: [string, number][] | null = !escolha
    ? d.serieContinente
    : mapa ? mapa.periodos.filter((p) => mapa.valores[p]?.[escolha] !== undefined).map((p) => [p, mapa.valores[p][escolha]]) : null;

  const D = DIMENSOES.find((x) => x.parte === dim)!;
  const valores = det.partes[dim];
  const pessoas = cem(valores);
  const cores = pessoas.flatMap((n, i) => Array.from({ length: n }, () => i));
  const motivos = det.partes.motivos.map((v, i) => ({ v, r: d.rotulos.motivos[i] })).sort((a, b) => b.v - a.v);
  const maxMotivo = Math.max(1, ...motivos.map((m) => m.v));
  const difs = d.variacoes.map((v) => ({ ...v, dif: v.agora - v.antes })).filter((v) => v.antes > 0);
  const desceu = [...difs].sort((a, b) => a.dif - b.dif).filter((v) => v.dif < 0).slice(0, 5);
  const subiu = [...difs].sort((a, b) => b.dif - a.dif).filter((v) => v.dif > 0).slice(0, 5);
  const escolher = (c: string) => {
    setEscolha(c);
    topo.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="qi" ref={topo}>
      <div className="qi-topo">
        <label className="qi-escolha">
          <span>Ver</span>
          <select value={escolha} onChange={(e) => setEscolha(e.target.value)}>
            <option value="">Continente</option>
            {d.distritos.map((di) => (
              <optgroup key={di.codigo} label={di.nome}>
                {d.concelhos.filter((c) => c.distrito === di.codigo).map((c) => <option key={c.codigo} value={c.codigo}>{c.nome}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <p className="qi-nota">
          O IEFP só publica por concelho o continente. Os Açores ({numero(d.pais.acores, 0)} inscritos) e a Madeira
          ({numero(d.pais.madeira, 0)}) têm serviços de emprego próprios.
        </p>
      </div>

      <dl className="qi-numeros">
        <div>
          <dt>Inscritos no fim de {mes}</dt>
          <dd className="qi-num">{numero(det.total, 0)}</dd>
          {variacao && variacao.antes > 0 && (
            <dd className="qi-var" data-sentido={variacao.agora < variacao.antes ? "desce" : variacao.agora > variacao.antes ? "sobe" : undefined}>
              {numeroComSinal(variacao.agora - variacao.antes, 0)} ({numeroComSinal(((variacao.agora - variacao.antes) / variacao.antes) * 100, 1)}&nbsp;%) num ano
            </dd>
          )}
        </div>
        <div>
          <dt>Inscreveram-se em {mesSo}</dt>
          <dd className="qi-num">{numero(det.novos, 0)}</dd>
          <dd className="qi-var">{pct(det.partes.novos[1], det.novos)} mulheres</dd>
        </div>
        <div>
          <dt>Colocados pelo IEFP em {mesSo}</dt>
          <dd className="qi-num">{numero(det.colocacoes, 0)}</dd>
          <dd className="qi-var">em ofertas de emprego recebidas pelos centros</dd>
        </div>
      </dl>

      <div className="qi-grelha">
        <section className="qi-retrato" aria-labelledby="qi-t-retrato">
          <h3 id="qi-t-retrato">Distribuição por cada cem inscritos</h3>
          <div className="qi-abas" role="group" aria-label="Ver por">
            {DIMENSOES.map((x) => (
              <button key={x.parte} type="button" aria-pressed={x.parte === dim} onClick={() => setDim(x.parte)}>{x.rotulo}</button>
            ))}
          </div>
          <div className="qi-pessoas" role="img" aria-label={`${nome}, por ${D.rotulo.toLowerCase()}: ${d.rotulos[dim].map((r, i) => `${r}, ${pct(valores[i], det.total)}`).join("; ")}.`}>
            <svg width="0" height="0" aria-hidden="true" style={{ position: "absolute" }}>
              <symbol id="qi-pessoa" viewBox="0 0 20 32">
                <circle cx="10" cy="6" r="5.2" />
                <path d="M2.4 31V19.5C2.4 14.6 5.6 12.6 10 12.6s7.6 2 7.6 6.9V31z" />
              </symbol>
            </svg>
            {cores.map((c, i) => (
              <svg key={i} viewBox="0 0 20 32" className="qi-pessoa" style={{ color: D.cores[c], transitionDelay: `${(i % 20) * 12 + Math.floor(i / 20) * 18}ms` }} aria-hidden="true">
                <use href="#qi-pessoa" />
              </svg>
            ))}
          </div>
          <ul className="qi-legenda">
            {d.rotulos[dim].map((r, i) => (
              <li key={r}>
                <i style={{ background: D.cores[i] }} />
                <span>{r}</span>
                <b>{pct(valores[i], det.total)}</b>
                <small>{numero(valores[i], 0)}</small>
              </li>
            ))}
          </ul>
        </section>

        <section className="qi-motivos" aria-labelledby="qi-t-motivos">
          <h3 id="qi-t-motivos">Motivo da inscrição em {mesSo}</h3>
          <ol>
            {motivos.map((m) => (
              <li key={m.r} title={`${m.r}: ${numero(m.v, 0)} (${pct(m.v, det.novos)})`}>
                <span className="qi-m-nome">{m.r}</span>
                <span className="qi-m-barra"><i style={{ width: `${(m.v / maxMotivo) * 100}%` }} /></span>
                <b>{numero(m.v, 0)}</b>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <section className="qi-evolucao" aria-labelledby="qi-t-ev">
        <h3 id="qi-t-ev">{nome} desde 2013</h3>
        {serie && serie.length > 1 ? <Evolucao key={escolha || "continente"} serie={serie} nome={nome} /> : <p className="qi-espera">A carregar a série do concelho…</p>}
      </section>

      <section className="qi-ano" aria-labelledby="qi-t-ano">
        <h3 id="qi-t-ano">Num ano, de {periodoCurto(`${Number(d.mes.slice(0, 4)) - 1}${d.mes.slice(4)}`, "mensal")} a {periodoCurto(d.mes, "mensal")}</h3>
        <div className="qi-ano-listas">
          {[{ titulo: "Maiores descidas", lista: desceu }, { titulo: "Maiores subidas", lista: subiu }].map((g) => (
            <div key={g.titulo}>
              <h4>{g.titulo}</h4>
              {g.lista.length ? (
                <ol>
                  {g.lista.map((v) => (
                    <li key={v.codigo}>
                      <button type="button" onClick={() => escolher(v.codigo)} aria-pressed={escolha === v.codigo}>
                        <span>{nomes.get(v.codigo)}</span>
                        <b data-sentido={v.dif < 0 ? "desce" : "sobe"}>{numeroComSinal(v.dif, 0)}</b>
                        <small>{numero(v.antes, 0)} → {numero(v.agora, 0)}</small>
                      </button>
                    </li>
                  ))}
                </ol>
              ) : <p className="qi-espera">Nenhum concelho.</p>}
            </div>
          ))}
        </div>
      </section>
      <p className="qi-fonte">
        Fonte: <a href={d.url} rel="noopener">{d.fonte}</a>. Os números são os inscritos no fim do mês; as percentagens são
        partes do total do concelho ou do continente.
      </p>
    </div>
  );
}
