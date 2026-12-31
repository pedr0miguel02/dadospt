"use client";

/**
 * Um indicador nos países da União Europeia, de três maneiras: as bandeiras numa régua (a distância é o valor), o mapa e a evolução
 * ano a ano. Por baixo, a lista por ordem.
 */
import { useEffect, useMemo, useState } from "react";

import { CampoEscolha } from "@/components/filtros/Filtros";
import Link from "@/components/Ligacao";
import { Seletor } from "@/components/Seletor";
import { ficheiroBandeira, larguraBandeira } from "@/lib/bandeiras";
import { enxame } from "@/lib/desenho";
import type { HistoriaEuropeia } from "@/lib/dados";
import { arredondar, partesDoValor, valorComUnidade } from "@/lib/formato";
import { EUROPA_ALTURA, EUROPA_LARGURA, PAISES_MAPA } from "@/lib/mapaEuropa";
import { PAISES_UE, paisPorCodigo } from "@/lib/paisesUE";
import { periodoLongo } from "@/lib/periodos";
import type { Frequencia } from "@/lib/tipos";
import { useLargura } from "@/lib/useLargura";

import "@/components/graficos/graficos.css";

export interface IndicadorVista {
  slug: string; nome: string; unidade: string; casas: number; freq: Frequencia; periodo: string;
  paises: { codigo: string; nome: string; valor: number }[];
  referencia: { codigo: string; nome: string; valor: number } | null;
}
const media = (c: string) => /^(EU|EA)/.test(c);
/** Marcas redondas entre dois valores, no máximo seis. */
function marcas(lo: number, hi: number, quantas = 5): number[] {
  const cru = (hi - lo || 1) / quantas;
  const p = 10 ** Math.floor(Math.log10(cru));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= cru) ?? cru;
  const r: number[] = [];
  for (let v = Math.ceil(lo / passo - 1e-9) * passo; v <= hi + passo * 1e-6; v += passo) r.push(Math.round(v * 1e9) / 1e9);
  return r;
}
const curto = (v: number, i: IndicadorVista) => { const p = partesDoValor(v, i.unidade, i.casas); return p.numero; };

function Regua({ i }: { i: IndicadorVista }) {
  const [ref, L] = useLargura<HTMLDivElement>(760);
  const [passa, setPassa] = useState<string | null>(null);
  const r = L < 520 ? 10.5 : 14;
  const m = r + 6;
  const ps = i.paises.filter((p) => !media(p.codigo));
  const vals = i.paises.map((p) => p.valor);
  const [lo, hi] = [Math.min(...vals), Math.max(...vals)];
  const x = (v: number) => m + ((v - lo) / (hi - lo || 1)) * (L - 2 * m);
  const ys = enxame(ps.map((p) => ({ x: x(p.valor), r: p.codigo === "PT" ? r * 1.35 : r })), 2);
  const cima = Math.max(...ys.map((y) => -y)) + r * 1.4 + 34, baixo = Math.max(...ys) + r * 1.4 + 34;
  const a = ps.find((p) => p.codigo === (passa ?? "PT"));
  const ref_ = i.referencia;
  const t = ref_ ? x(ref_.valor) : 0;
  return (
    <div ref={ref} className="ve-regua">
      <p className="ve-leitura" aria-live="polite">{a && <><b>{a.nome}</b> {valorComUnidade(a.valor, i.unidade, i.casas)}</>}</p>
      <svg width={L} height={cima + baixo} viewBox={`0 ${-cima} ${L} ${cima + baixo}`} role="img" aria-label={`${i.nome} nos países da União Europeia, do menor valor (${valorComUnidade(lo, i.unidade, i.casas)}) ao maior (${valorComUnidade(hi, i.unidade, i.casas)}). A lista por ordem está a seguir.`} onPointerLeave={() => setPassa(null)}>
        {marcas(lo, hi, L < 520 ? 3 : 5).map((v) => <g key={v}><line x1={x(v)} x2={x(v)} y1={-cima + 26} y2={baixo - 24} className="ve-marca" /><text x={x(v)} y={baixo - 8} textAnchor={x(v) < 30 ? "start" : x(v) > L - 30 ? "end" : "middle"} className="ve-eixo">{curto(v, { ...i, casas: v % 1 === 0 ? 0 : Math.max(1, i.casas) })}</text></g>)}
        {ref_ && <g className="ve-media"><line x1={t} x2={t} y1={-cima + 22} y2={baixo - 24} /><text x={t} y={-cima + 14} textAnchor={t < 90 ? "start" : t > L - 90 ? "end" : "middle"}>{ref_.codigo.startsWith("EU") ? "Média da UE" : "Média da Zona Euro"}</text></g>}
        {ps.map((p, k) => {
          const q = p.codigo === "PT" ? r * 1.35 : r;
          const w = q * 2 * Math.max(larguraBandeira(p.codigo, 100) / 100, 1);
          return (
            <g key={p.codigo} style={{ transform: `translate(${x(p.valor).toFixed(1)}px, ${ys[k].toFixed(1)}px)` }} className={`ve-ponto${p.codigo === "PT" ? " pt" : ""}${passa === p.codigo ? " ativo" : ""}`} onPointerEnter={() => setPassa(p.codigo)} onPointerDown={() => setPassa(p.codigo)}>
              <clipPath id={`ve-${p.codigo}`}><circle r={q} /></clipPath>
              <image href={ficheiroBandeira(p.codigo)!} x={-w / 2} y={-q} width={w} height={q * 2} preserveAspectRatio="xMidYMid slice" clipPath={`url(#ve-${p.codigo})`} />
              <circle r={q} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function Mapa({ i }: { i: IndicadorVista }) {
  const [passa, setPassa] = useState<string | null>(null);
  const ps = i.paises.filter((p) => !media(p.codigo));
  const ordem = [...ps].sort((a, b) => a.valor - b.valor);
  // Cinco grupos com o mesmo número de países; valores iguais ficam no mesmo grupo
  const cortes = [1, 2, 3, 4].map((k) => ordem[Math.floor((k * ordem.length) / 5)].valor);
  const grupo = (v: number) => 1 + cortes.filter((c) => v >= c).length;
  const por = new Map(PAISES_UE.map((p) => [p.numerico, ps.find((x) => x.codigo === p.codigo)]));
  const a = ps.find((p) => p.codigo === (passa ?? "PT"));
  const faixas = [1, 2, 3, 4, 5].map((g) => ({ g, v: ordem.filter((p) => grupo(p.valor) === g).map((p) => p.valor) })).filter((f) => f.v.length);
  return (
    <div className="ve-mapa">
      <p className="ve-leitura" aria-live="polite">{a && <><b>{a.nome}</b> {valorComUnidade(a.valor, i.unidade, i.casas)}</>}</p>
      <svg viewBox={`0 0 ${EUROPA_LARGURA} ${EUROPA_ALTURA}`} role="img" aria-label={`Mapa da União Europeia: ${i.nome}. A lista por ordem está a seguir.`} onPointerLeave={() => setPassa(null)}>
        {PAISES_MAPA.map((m) => { const p = por.get(m.id); return <path key={m.id} d={m.d} className={p ? `ve-pais m${grupo(p.valor)}${p.codigo === (passa ?? "") ? " ativo" : ""}` : m.nome ? "ve-pais sem" : "ve-fora"} onPointerEnter={p ? () => setPassa(p.codigo) : undefined} onPointerDown={p ? () => setPassa(p.codigo) : undefined} />; })}
        <path d={PAISES_MAPA.find((m) => m.id === "620")!.d} className="ve-contorno" />
      </svg>
      <ul className="ve-legenda">{faixas.map((f) => <li key={f.g}><i className={`m${f.g}`} />{f.v[0] === f.v.at(-1) ? curto(f.v[0], i) : `${curto(f.v[0], i)} a ${curto(f.v.at(-1)!, i)}`}</li>)}</ul>
    </div>
  );
}

const guardadas = new Map<string, HistoriaEuropeia>();
function Tempo({ i }: { i: IndicadorVista }) {
  const [ref, L] = useLargura<HTMLDivElement>(760);
  const [h, setH] = useState<HistoriaEuropeia | null>(guardadas.get(i.slug) ?? null);
  const [erro, setErro] = useState(false);
  const [com, setCom] = useState("");
  const [k, setK] = useState<number | null>(null);
  useEffect(() => {
    let vivo = true;
    const g = guardadas.get(i.slug);
    setErro(false); setK(null); setH(g ?? null);
    if (!g) fetch(`/dados/europa/${i.slug}.json`).then((r) => (r.ok ? r.json() : Promise.reject())).then((d: HistoriaEuropeia) => { guardadas.set(i.slug, d); if (vivo) setH(d); }).catch(() => { if (vivo) setErro(true); });
    return () => { vivo = false; };
  }, [i.slug]);
  const A = L < 520 ? 300 : 400, e = 8, b = 30, t = 14, d = L < 520 ? 14 : 20;
  if (erro) return <div ref={ref} className="ve-tempo"><p className="ve-leitura">Não foi possível carregar a evolução.</p></div>;
  if (!h) return <div ref={ref} className="ve-tempo" style={{ minHeight: A + 110 }}><p className="ve-leitura">A carregar a evolução…</p></div>;
  const n = h.periodos.length;
  const todos = Object.values(h.paises).flat().filter((v): v is number => v !== null);
  const [lo, hi] = [Math.min(...todos), Math.max(...todos)];
  const x = (j: number) => e + (n === 1 ? 0.5 : j / (n - 1)) * (L - e - d);
  const y = (v: number) => t + (1 - (v - lo) / (hi - lo || 1)) * (A - t - b);
  const linha = (v: (number | null)[]) => { let s = "", novo = true; v.forEach((q, j) => { if (q === null) { novo = true; return; } s += `${novo ? "M" : "L"}${x(j).toFixed(1)} ${y(q).toFixed(1)}`; novo = false; }); return s; };
  const ref_ = i.referencia?.codigo;
  const outro = com && h.paises[com] ? com : ref_ && h.paises[ref_] ? ref_ : "ES";
  const j = k ?? n - 1;
  const nome = (c: string) => i.paises.find((p) => p.codigo === c)?.nome ?? paisPorCodigo(c)?.nome ?? c;
  const v = (c: string) => { const q = h.paises[c]?.[j]; return q === null || q === undefined ? "sem valor" : valorComUnidade(q, i.unidade, i.casas); };
  const passo = Math.ceil(n / (L < 520 ? 5 : 9));
  const opcoes = Object.keys(h.paises).filter((c) => c !== "PT").map((c) => ({ valor: c, rotulo: nome(c) })).sort((p, q) => Number(media(q.valor)) - Number(media(p.valor)) || p.rotulo.localeCompare(q.rotulo, "pt"));
  return (
    <div ref={ref} className="ve-tempo">
      <div className="ve-tempo-topo">
        <p className="ve-leitura" aria-live="polite">{periodoLongo(h.periodos[j], i.freq).replace(/^./, (c) => c.toUpperCase())}: <b className="pt">Portugal</b> {v("PT")}, <b className="outro">{nome(outro)}</b> {v(outro)}</p>
        <div className="fl" data-sem-imagem=""><CampoEscolha rotulo="Comparar com" valor={outro} opcoes={opcoes} aoMudar={setCom} /></div>
      </div>
      <svg width={L} height={A} viewBox={`0 0 ${L} ${A}`} role="img" aria-label={`${i.nome} de ${h.periodos[0].slice(0, 4)} a ${h.periodos[n - 1].slice(0, 4)}, em Portugal e nos outros países da União Europeia.`} onPointerMove={(ev) => { const r = ev.currentTarget.getBoundingClientRect(); setK(Math.max(0, Math.min(n - 1, Math.round(((ev.clientX - r.left - e) / (L - e - d)) * (n - 1))))); }} onPointerLeave={() => setK(null)}>
        {marcas(lo, hi, 4).map((m) => <g key={m}><line x1={0} x2={L} y1={y(m)} y2={y(m)} className="ve-marca" /><text x={0} y={y(m) - 5} className="ve-eixo">{curto(m, { ...i, casas: m % 1 === 0 ? 0 : Math.max(1, i.casas) })}</text></g>)}
        {Object.entries(h.paises).filter(([c]) => c !== "PT" && c !== outro && !media(c)).map(([c, s]) => <path key={c} d={linha(s)} className="ve-fio" />)}
        <path d={linha(h.paises[outro] ?? [])} className="ve-linha outro" /><path d={linha(h.paises.PT)} className="ve-linha pt" />
        <line x1={x(j)} x2={x(j)} y1={t} y2={A - b} className="ve-cursor" />
        {[outro, "PT"].map((c) => { const q = h.paises[c]?.[j]; return q === null || q === undefined ? null : <circle key={c} cx={x(j)} cy={y(q)} r={6} className={`ve-bola ${c === "PT" ? "pt" : "outro"}`} />; })}
        {h.periodos.map((p, q) => ((n - 1 - q) % passo === 0 ? <text key={p} x={x(q)} y={A - 8} textAnchor={q === 0 ? "start" : q === n - 1 ? "end" : "middle"} className="ve-eixo">{p.slice(0, 4)}</text> : null))}
      </svg>
      <p className="ve-nota">Cada linha cinzenta é um país.{i.freq !== "anual" && " Compara-se o mesmo período de cada ano."}</p>
    </div>
  );
}

export function VistasEuropa({ i }: { i: IndicadorVista }) {
  const [vista, setVista] = useState("regua");
  const ordem = useMemo(() => [...i.paises].sort((a, b) => b.valor - a.valor), [i]);
  const lugares = new Map<string, number>();
  let conta = 0;
  for (const p of ordem) if (!media(p.codigo)) { conta++; const igual = ordem.find((q) => !media(q.codigo) && arredondar(q.valor, i.casas) === arredondar(p.valor, i.casas)); lugares.set(p.codigo, igual && lugares.has(igual.codigo) ? lugares.get(igual.codigo)! : conta); }
  return (
    <div className="ve">
      <div data-sem-imagem=""><Seletor legenda="Ver" valor={vista} opcoes={[{ valor: "regua", rotulo: "Régua" }, { valor: "mapa", rotulo: "Mapa" }, { valor: "tempo", rotulo: "Evolução" }]} onMudar={setVista} /></div>
      {vista === "regua" ? <Regua i={i} /> : vista === "mapa" ? <Mapa i={i} /> : <Tempo i={i} />}
      <ol className="ve-lista" aria-label={`${i.nome}, por ordem, do valor mais alto ao mais baixo`}>
        {ordem.map((p) => (
          <li key={p.codigo} className={p.codigo === "PT" ? "pt" : media(p.codigo) ? "media" : undefined}>
            <span className="ve-lugar">{media(p.codigo) ? "" : `${lugares.get(p.codigo)}.º`}</span>
            <span className="ve-bandeira">{ficheiroBandeira(p.codigo) ? <img src={ficheiroBandeira(p.codigo)!} width={larguraBandeira(p.codigo, 15)} height={15} alt="" loading="lazy" decoding="async" /> : <span aria-hidden="true">€</span>}</span>
            {paisPorCodigo(p.codigo) ? <Link href={`/europa/${paisPorCodigo(p.codigo)!.slug}`}>{p.nome}</Link> : <span>{p.nome}</span>}
            <b>{curto(p.valor, i)}</b>
          </li>
        ))}
      </ol>
    </div>
  );
}
