"use client";

/**
 * Cada concelho do continente, dia a dia: a máxima, a mínima ou a chuva no mapa, com uma fita dos dias por cima. Na fita da
 * temperatura, cada dia vai do concelho mais frio ao mais quente; na da chuva, cada gota é a parte do país onde choveu.
 */
import { MapaZoom } from "@/components/MapaZoom";
import { useEffect, useMemo, useState } from "react";

import { Seletor } from "@/components/Seletor";
import { corTemp } from "@/lib/ceus";
import { geometria as carregar, type Geometria } from "@/lib/mapaTerritorio";
import { useLargura } from "@/lib/useLargura";

import "@/components/graficos/graficos.css";
import "./clima.css";

type Medida = "max" | "min" | "mm";
const DIA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const data = (d: string) => new Date(`${d}T12:00:00Z`);
const LIMITES_MM = [0.1, 1, 5, 10, 20, 40];
const g = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1, minimumFractionDigits: 1 }).replace("-", "−")} °C`;
const mm = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1, minimumFractionDigits: 1 })} mm`;

export function TempoConcelhos({ temperatura, chuva, nomes, slugs }: {
  temperatura: { datas: string[]; concelhos: Record<string, ([number, number] | null)[]> };
  chuva: { datas: string[]; concelhos: Record<string, (number | null)[]> } | null;
  nomes: Record<string, string>;
  slugs: Record<string, string>;
}) {
  const [medida, setMedida] = useState<Medida>("max");
  const [dia, setDia] = useState(temperatura.datas[temperatura.datas.length - 1]);
  const [ativo, setAtivo] = useState<string | null>(null);
  const [geo, setGeo] = useState<Geometria | null>(null);
  const [caixa, L] = useLargura<HTMLDivElement>(900);
  useEffect(() => { let v = true; carregar("concelho", null, true).then((x) => { if (v) setGeo(x); }); return () => { v = false; }; }, []);
  const datas = medida === "mm" && chuva ? chuva.datas : temperatura.datas;
  const d = datas.includes(dia) ? dia : datas[datas.length - 1];
  const valoresEm = useMemo(() => {
    const por = new Map<string, Record<string, number>>();
    for (const [k, x] of datas.entries()) {
      const o: Record<string, number> = {};
      if (medida === "mm") { for (const [c, vs] of Object.entries(chuva!.concelhos)) if (vs[k] !== null && vs[k] !== undefined) o[c] = vs[k]!; }
      else for (const [c, vs] of Object.entries(temperatura.concelhos)) { const v = vs[k]; if (v) o[c] = v[medida === "max" ? 1 : 0]; }
      por.set(x, o);
    }
    return por;
  }, [datas, medida, temperatura, chuva]);
  const vs = valoresEm.get(d) ?? {};
  const ordem = Object.entries(vs).sort((a, b) => b[1] - a[1]);
  const ler = medida === "mm" ? mm : g;
  const cor = (v: number) => (medida === "mm" ? undefined : corTemp(v));
  const classe = (v: number) => (medida === "mm" ? ` tc-m${LIMITES_MM.filter((x) => v >= x).length}` : "");
  const a = ativo && vs[ativo] !== undefined ? ativo : null;
  // A fita
  const extremos = datas.map((x) => { const v = Object.values(valoresEm.get(x) ?? {}); return v.length ? { lo: Math.min(...v), hi: Math.max(...v), parte: v.filter((q) => q >= 1).length / v.length } : null; });
  const temps = medida === "mm" ? [0, 1] : extremos.flatMap((e) => (e ? [e.lo, e.hi] : []));
  const [t0, t1] = [Math.min(...temps) - 1, Math.max(...temps) + 1];
  const passo = L / datas.length;
  const A = 86;
  const y = (v: number) => 6 + ((t1 - v) / (t1 - t0)) * (A - 12);
  return (
    <div className="tc2">
      <div className="rc-topo">
        <Seletor legenda="Ver" valor={medida} opcoes={[{ valor: "max", rotulo: "Máxima" }, { valor: "min", rotulo: "Mínima" }, ...(chuva ? [{ valor: "mm", rotulo: "Chuva" }] : [])]} onMudar={(v) => setMedida(v as Medida)} />
        <p className="mc-quadro" aria-live="polite"><b>{DIA.format(data(d)).replace(/^./, (c) => c.toUpperCase())}</b><span>{a ? `${nomes[a]}: ${ler(vs[a])}, ${ordem.findIndex(([c]) => c === a) + 1}.º de ${ordem.length}` : ordem.length ? `de ${ler(ordem[ordem.length - 1][1])} a ${ler(ordem[0][1])}, conforme o concelho` : "sem valores"}</span></p>
      </div>
      <div ref={caixa} className="tc2-fita">
        <svg width={L} height={A + 20} viewBox={`0 0 ${L} ${A + 20}`} role="slider" tabIndex={0} aria-label="Dia" aria-valuemin={0} aria-valuemax={datas.length - 1} aria-valuenow={datas.indexOf(d)} aria-valuetext={DIA.format(data(d))}
          onKeyDown={(e) => { const p = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (p) { e.preventDefault(); setDia(datas[Math.max(0, Math.min(datas.length - 1, datas.indexOf(d) + p))]); } }}
          onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); setDia(datas[Math.max(0, Math.min(datas.length - 1, Math.floor((e.clientX - r.left) / passo)))]); }}
          onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) { const r = e.currentTarget.getBoundingClientRect(); setDia(datas[Math.max(0, Math.min(datas.length - 1, Math.floor((e.clientX - r.left) / passo)))]); } }}>
          {datas.map((x, i) => {
            const e = extremos[i];
            const cx = (i + 0.5) * passo;
            const w = Math.min(passo * 0.6, 20);
            return (
              <g key={x} className={x === d ? "ativo" : undefined}>
                {x === d && <rect x={i * passo} y={0} width={passo} height={A + 20} rx={7} className="mg-foco" />}
                {e && medida !== "mm" && Array.from({ length: 6 }, (_, q) => { const [b, c] = [e.lo + ((e.hi - e.lo) * q) / 6, e.lo + ((e.hi - e.lo) * (q + 1)) / 6]; return <rect key={q} x={cx - w / 2} width={w} y={y(c) - (q === 5 ? 0 : 0.5)} height={y(b) - y(c) + 0.5} fill={corTemp((b + c) / 2)} rx={q === 0 || q === 5 ? 3 : 0} />; })}
                {e && medida === "mm" && <circle cx={cx} cy={A / 2} r={Math.max(Math.sqrt(e.parte) * Math.min(passo * 0.48, 26), 1.5)} className="mg-chuva" />}
                {(datas.length - 1 - i) % Math.max(1, Math.ceil(30 / passo)) === 0 && <text x={cx} y={A + 15} textAnchor="middle">{Number(x.slice(8))}</text>}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="tc2-corpo">
        {!geo ? <div className="tc2-mapa tc2-mapa-espera" aria-hidden="true" /> : (
          <MapaZoom className="tc2-mapa" vista={geo.vista.join(" ")} max={8} role="group" aria-label={`${medida === "max" ? "Temperatura máxima" : medida === "min" ? "Temperatura mínima" : "Chuva"} em cada concelho do continente`} onPointerLeave={() => setAtivo(null)}>
            {geo.formas.map((f) => { const v = vs[f.codigo]; return <a key={f.codigo} href={`/concelhos/${slugs[f.codigo]}`} tabIndex={-1} aria-label={`${f.nome}: ${v === undefined ? "sem valor" : ler(v)}`} onPointerEnter={() => setAtivo(f.codigo)}><path d={f.d} fillRule="evenodd" className={`tc2-area${v === undefined ? " vazia" : classe(v)}${f.codigo === a ? " ativa" : ""}`} style={v === undefined ? undefined : { fill: cor(v) }} /></a>; })}
          </MapaZoom>
        )}
        <div className="tc2-lados">
          {([[medida === "mm" ? "Concelhos com mais precipitação" : "Os mais quentes", ordem.slice(0, 6)], [medida === "mm" ? "Concelhos com menos precipitação" : "Os mais frios", ordem.slice(-6).reverse()]] as const).map(([t, l]) => (
            <div key={t}>
              <h3>{t}</h3>
              <ol>{l.map(([c, v]) => <li key={c} onPointerEnter={() => setAtivo(c)}><i className={classe(v).trim()} style={{ background: cor(v) }} /><a href={`/concelhos/${slugs[c]}`}>{nomes[c]}</a><b>{ler(v)}</b></li>)}</ol>
            </div>
          ))}
          <p className="tc2-escala">{medida === "mm" ? <><span>Sem chuva</span>{[0, 1, 2, 3, 4, 5, 6].map((c) => <i key={c} className={`tc-m${c}`} />)}<span>40 mm ou mais</span></> : <><span>−5°</span>{[-5, 0, 5, 10, 15, 20, 25, 30, 35, 40].map((t) => <i key={t} style={{ background: corTemp(t) }} />)}<span>40°</span></>}</p>
        </div>
      </div>
    </div>
  );
}
