"use client";

/** A produção de um dia em cada quarto de hora, o preço de cada hora desde 2024 num mapa de cores e a média de cada mês desde 2010. */
import { useEffect, useMemo, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cent, classePreco, type DadosMercado, FONTES_MERCADO, horaDe, type Horarios } from "@/lib/mercadoTipos";
import { MESES } from "@/lib/obitosTipos";
import { marcasEixo } from "@/lib/desenho";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

const n0 = (v: number) => Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\u00a0| /g, "\u202f"), extenso = (d: string) => `${+d.slice(8)} de ${MESES[+d.slice(5, 7) - 1]} de ${d.slice(0, 4)}`;

/** As fontes empilhadas ao longo do dia, com a linha do consumo por cima. */
export function ProducaoDoDia({ d, fonte }: { d: DadosMercado["producao"]; fonte: string }) {
  const [q, setQ] = useState(52), [caixa, L] = useLargura<HTMLDivElement>(760), [ref, visto] = useVisto<HTMLDivElement>(0.25), A = L < 560 ? 280 : 360, M = { c: 14, b: 26 };
  const f = useMemo(() => FONTES_MERCADO.filter((x) => Math.max(...d[x.id]) >= 1), [d]), n = d.consumo.length, k = Math.min(q, n - 1);
  const camadas = useMemo(() => { const base = Array(n).fill(0) as number[]; return f.map((x) => { const a = [...base]; d[x.id].forEach((v, i) => { base[i] += Math.max(0, v); }); return { ...x, a, b: [...base] }; }); }, [f, d, n]);
  const topo = Math.max(...camadas.at(-1)!.b, ...d.consumo) * 1.04, x = (i: number) => (i / (n - 1)) * L, y = (v: number) => M.c + (1 - v / topo) * (A - M.c - M.b), area = (c: (typeof camadas)[number]) => `M${c.b.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("L")}L${[...c.a].map((v, i) => [v, i] as const).reverse().map(([v, i]) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("L")}Z`;
  const prod = f.filter((z) => z.id !== "importacao" && z.id !== "baterias"), tot = prod.reduce((s, z) => s + d[z.id][k], 0), ren = prod.filter((z) => z.renovavel).reduce((s, z) => s + d[z.id][k], 0), marcas = marcasEixo(topo).filter((z) => z > 0 && z < topo);
  const mover = (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(); setQ(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - b.left) / b.width) * (n - 1))))); };
  return (
    <section aria-labelledby="elm-producao">
      <TituloSeccao id="elm-producao" fonte={fonte}>
        Produção e consumo a {extenso(d.dia)}
        <Info sobre="este dia"><Ler>As faixas de cor são as fontes que abastecem o país em cada quarto de hora, empilhadas. A linha escura é o consumo. Quando as faixas ultrapassam a linha, a eletricidade a mais é exportada ou usada para bombear água para as albufeiras. Quando a faixa da importação é larga, uma parte vem de Espanha.</Ler>É o último dia completo publicado pela REN. Os valores são a potência média em cada quarto de hora, em megawatts (MW).</Info>
      </TituloSeccao>
      <p className="elm-frase" aria-live="polite">Às {horaDe(k)}, o consumo era de <b>{n0(d.consumo[k])}&nbsp;MW</b> e <b>{Math.round((ren / tot) * 100)}&nbsp;%</b> da eletricidade produzida em Portugal tinha origem renovável.</p>
      <div className="elm-dia" ref={ref} data-visto={visto ? "" : undefined}>
        <div ref={caixa}><svg viewBox={`0 0 ${L} ${A}`} width={L} height={A} role="img" aria-label={`Produção por fonte e consumo em cada quarto de hora de ${extenso(d.dia)}`} onPointerDown={mover} onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) mover(e); }}>
          {camadas.map((c, i) => <path key={c.id} d={area(c)} fill={c.cor} className="elm-camada" style={{ "--i": i } as React.CSSProperties} />)}
          {marcas.map((m) => <g key={m} className="elm-marca"><line x1={0} x2={L} y1={y(m)} y2={y(m)} /><text x={6} y={y(m) - 6}>{n0(m)} MW</text></g>)}
          <path d={`M${d.consumo.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("L")}`} className="elm-consumo" />
          {[0, 6, 12, 18, 24].map((t) => <text key={t} x={Math.max(2, Math.min(L - 2, (t / 24) * L))} y={A - 6} textAnchor={t === 0 ? "start" : t === 24 ? "end" : "middle"} className="elm-eixo">{t}h</text>)}
          <line x1={x(k)} x2={x(k)} y1={M.c} y2={A - M.b} className="elm-corte" /><circle cx={x(k)} cy={y(d.consumo[k])} r={6} className="elm-pontoc" />
        </svg></div>
        <ul>{[...f].reverse().map((z) => <li key={z.id} style={{ "--c": z.cor, "--w": Math.max(0, d[z.id][k]) / Math.max(...f.map((w) => d[w.id][k])) } as React.CSSProperties}><i /><span>{z.nome}</span><b>{n0(d[z.id][k])}</b><em /></li>)}<li data-linha><i /><span>Consumo</span><b>{n0(d.consumo[k])}</b></li></ul>
      </div>
    </section>
  );
}

const ROTULOS = ["zero ou menos", "até 4", "4 a 8", "8 a 12", "12 a 16", "16 a 20", "20 ou mais"], CORES = ["--elm-zero", "--mapa-1", "--mapa-2", "--mapa-3", "--mapa-4", "--mapa-5", "--elm-alto"], DIA = 86400000;

/** Uma coluna por dia e uma linha por hora. Ao lado, a média de cada hora no período escolhido. */
export function HorasDoAno({ fonte, desde, ultimo }: { fonte: string; desde: string; ultimo: string }) {
  const [h, setH] = useState<Horarios | null>(null), [per, setPer] = useState("12"), [sel, setSel] = useState<[number, number] | null>(null), [caixa, L] = useLargura<HTMLDivElement>(900), [ref, visto] = useVisto<HTMLDivElement>(0.05), tela = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (visto && !h) fetch("/dados/eletricidade-horas.json").then((r) => (r.ok ? r.json() : Promise.reject())).then(setH).catch(() => undefined); }, [visto, h]);
  const d0 = Date.parse(`${desde}T00:00Z`), totalDias = h ? h.precos.length / 24 : (Date.parse(`${ultimo}T00:00Z`) - d0) / DIA + 1, anos = Array.from({ length: +ultimo.slice(0, 4) - +desde.slice(0, 4) + 1 }, (_, i) => String(+desde.slice(0, 4) + i));
  const i0 = per === "12" ? Math.max(0, totalDias - 365) : Math.round((Date.parse(`${per}-01-01T00:00Z`) - d0) / DIA), nd = per === "12" ? Math.min(365, totalDias) : Math.min(totalDias - i0, (Date.parse(`${+per + 1}-01-01T00:00Z`) - Date.parse(`${per}-01-01T00:00Z`)) / DIA), alt = L < 560 ? 12 : 15, A = alt * 24, larg = L / nd;
  const medias = useMemo(() => Array.from({ length: 24 }, (_, q) => { if (!h) return null; let s = 0, n = 0; for (let j = i0; j < i0 + nd; j++) { const v = h.precos[j * 24 + q]; if (v !== null && v !== undefined) { s += v; n++; } } return n ? s / n : null; }), [h, i0, nd]), maior = Math.max(1, ...medias.map((v) => v ?? 0));
  useEffect(() => {
    const cv = tela.current, c = cv?.getContext("2d");
    if (!cv || !c || !h) return;
    const pintar = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1), cs = getComputedStyle(cv), cor = CORES.map((x) => cs.getPropertyValue(x).trim()); cv.width = Math.round(L * dpr); cv.height = Math.round(A * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, L, A);
      for (let j = 0; j < nd; j++) for (let q = 0; q < 24; q++) { const v = h.precos[(i0 + j) * 24 + q]; if (v === null || v === undefined) continue; c.fillStyle = cor[classePreco(v)]; c.fillRect(j * larg, q * alt, larg + 0.35, alt - 1); }
    };
    pintar(); const o = new MutationObserver(pintar), m = window.matchMedia("(prefers-color-scheme: dark)"); o.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); m.addEventListener("change", pintar);
    return () => { o.disconnect(); m.removeEventListener("change", pintar); };
  }, [h, L, A, i0, nd, larg, alt]);
  const s = sel && sel[0] < nd ? sel : null, v = s && h ? h.precos[(i0 + s[0]) * 24 + s[1]] : null, dataDe = (j: number) => new Date(d0 + (i0 + j) * DIA).toISOString().slice(0, 10), mn = medias.indexOf(Math.min(...medias.map((z) => z ?? 1e9))), mx = medias.indexOf(Math.max(...medias.map((z) => z ?? -1e9)));
  const mover = (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(); setSel([Math.max(0, Math.min(nd - 1, Math.floor(((e.clientX - b.left) / b.width) * nd))), Math.max(0, Math.min(23, Math.floor(((e.clientY - b.top) / b.height) * 24)))]); };
  return (
    <section aria-labelledby="elm-horas">
      <TituloSeccao id="elm-horas" fonte={fonte}>
        Preço de cada hora desde {desde.slice(0, 4)}
        <Info sobre="este mapa"><Ler>Cada coluna é um dia e cada linha é uma hora, da meia‑noite em cima às 23h em baixo. Quanto mais escura a cor, mais cara a eletricidade nessa hora. O amarelo marca as horas com preço igual ou inferior a zero. As barras à direita são a média de cada hora no período escolhido.</Ler>O preço é o do mercado grossista para Portugal, em cêntimos por kWh. Há preços iguais ou inferiores a zero quando a produção é superior à procura, sobretudo com muito sol, vento ou chuva.</Info>
      </TituloSeccao>
      <div className="elm-topo"><Seletor legenda="Período" valor={per} onMudar={(z) => { setPer(z); setSel(null); }} opcoes={[{ valor: "12", rotulo: "Últimos 12 meses" }, ...anos.map((a) => ({ valor: a, rotulo: a }))]} /></div>
      <p className="elm-frase" aria-live="polite">{s && v !== null && v !== undefined ? <>{extenso(dataDe(s[0]))}, das {s[1]}h às {s[1] + 1}h: <b>{cent(v)} cêntimos por kWh</b>.</> : h ? <>Em média, a hora mais barata foi das <b>{mn}h às {mn + 1}h</b> ({cent(medias[mn]!)} cêntimos por kWh) e a mais cara das <b>{mx}h às {mx + 1}h</b> ({cent(medias[mx]!)}).</> : "A carregar os preços…"}</p>
      <div className="elm-mapa" ref={ref}>
        <div className="elm-linhas" aria-hidden="true" style={{ height: A }}>{[0, 6, 12, 18, 23].map((t) => <span key={t} style={{ top: (t + 0.5) * alt }}>{t}h</span>)}</div>
        <div className="elm-tela" ref={caixa}><canvas ref={tela} style={{ height: A }} role="img" aria-label="Preço de cada hora de cada dia, em classes de cor" onPointerDown={mover} onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) mover(e); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") setSel(null); }} />{s && <i style={{ left: `${((s[0] + 0.5) / nd) * 100}%`, top: (s[1] + 0.5) * alt }} />}
          <p aria-hidden="true">{Array.from({ length: nd }, (_, j) => j).filter((j) => dataDe(j).endsWith("-01") && nd - j > 12).map((j) => <span key={j} style={{ left: `${(j / nd) * 100}%` }}>{L < 560 ? MESES[+dataDe(j).slice(5, 7) - 1].slice(0, 1) : MESES[+dataDe(j).slice(5, 7) - 1].slice(0, 3)}</span>)}</p>
        </div>
        <ul className="elm-medias" aria-label="Média de cada hora" style={{ height: A }}>{medias.map((z, q) => <li key={q} data-dica={z === null ? undefined : `Das ${q}h às ${q + 1}h\nMédia: ${cent(z)} cêntimos por kWh`} data-dest={q === mn || q === mx || undefined}><i style={{ width: `${(Math.max(0, z ?? 0) / maior) * 100}%` }} />{(q === mn || q === mx) && z !== null && <b>{cent(z)}</b>}</li>)}</ul>
      </div>
      <ul className="elm-classes" aria-label="Preço, em cêntimos por kWh"><li data-t>Cêntimos por kWh</li>{ROTULOS.map((t, j) => <li key={t}><i style={{ background: `var(${CORES[j]})` }} />{t}</li>)}</ul>
    </section>
  );
}

/** A média de cada mês desde 2010: uma coluna por mês, com a cor da classe de preço. */
export function MediasMensais({ d, fonte, ate }: { d: DadosMercado["mensal"]; fonte: string; /** O último dia já contado no último mês. */ ate: string }) {
  const u = d.valores.findLastIndex((x) => x !== null), [k, setK] = useState(u), [caixa, L] = useLargura<HTMLDivElement>(1160), [ref, visto] = useVisto<HTMLDivElement>(0.2), n = u + 1, A = L < 560 ? 230 : 290, m = { c: 12, b: 24 }, topo = Math.max(...d.valores.map((x) => x ?? 0)) * 1.05, base = +d.desde.slice(0, 4) * 12 + +d.desde.slice(5, 7) - 1, nome = (i: number) => `${MESES[(base + i) % 12]} de ${Math.floor((base + i) / 12)}`, w = L / n, y = (v: number) => (v / topo) * (A - m.c - m.b), v = d.valores[k], a = k >= 12 ? d.valores[k - 12] : null;
  const mover = (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(); setK(Math.max(0, Math.min(u, Math.floor(((e.clientX - b.left) / b.width) * n)))); };
  return (
    <section aria-labelledby="elm-meses">
      <TituloSeccao id="elm-meses" fonte={fonte}>
        Preço médio de cada mês, desde {d.desde.slice(0, 4)}
        <Info sobre="as médias mensais"><Ler>Cada coluna é um mês. Quanto mais alta e mais escura, mais cara foi a eletricidade no mercado grossista. Toque num mês para ver o valor.</Ler>É a média dos preços de todas as horas do mês, sem ajuste à inflação.</Info>
      </TituloSeccao>
      <p className="elm-frase" aria-live="polite">{nome(k).replace(/^./, (c) => c.toUpperCase())}{k === u && ` (até dia ${+ate.slice(8)})`}: <b>{v === null ? "sem dados" : `${cent(v)} cêntimos por kWh`}</b>{v !== null && a ? <>, {v >= a ? "mais" : "menos"} {Math.abs(Math.round((v / a - 1) * 100))}&nbsp;% do que um ano antes</> : null}.</p>
      <div ref={ref}><div ref={caixa}><svg viewBox={`0 0 ${L} ${A}`} width={L} height={A} className="elm-mensal" data-visto={visto ? "" : undefined} role="img" aria-label={`Preço médio mensal, de ${nome(0)} a ${nome(u)}`} onPointerDown={mover} onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) mover(e); }}>
        {d.valores.slice(0, n).map((z, i) => (z === null ? null : <rect key={i} x={i * w + w * 0.08} width={w * 0.84} y={A - m.b - y(z)} height={y(z)} rx={Math.min(3, w / 4)} style={{ "--i": i, fill: i === k ? "var(--tinta)" : `var(${CORES[classePreco(z)]})` } as React.CSSProperties} />))}
        {[50, 100, 150, 200, 250].filter((z) => z < topo).map((z) => <g key={z} className="elm-marca"><line x1={0} x2={L} y1={A - m.b - y(z)} y2={A - m.b - y(z)} /><text x={2} y={A - m.b - y(z) - 5}>{cent(z, 0)} cênt.</text></g>)}
        {Array.from({ length: Math.ceil(n / 12) }, (_, i) => i).filter((i) => L > 760 || i % (L < 420 ? 4 : 2) === 0).filter((i) => L - i * 12 * w > 32).map((i) => <text key={i} x={i * 12 * w + 2} y={A - 6} className="elm-eixo">{+d.desde.slice(0, 4) + i}</text>)}
      </svg></div></div>
    </section>
  );
}
