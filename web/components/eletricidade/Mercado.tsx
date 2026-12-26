"use client";

/**
 * O preço da eletricidade no mercado grossista em cada quarto de hora do dia. O cabo da linha elétrica sobe e desce com o preço, sobre um céu
 * com as horas de luz desse dia em Lisboa. O troço a verde é o conjunto de horas seguidas mais barato.
 */
import { curveMonotoneX, line } from "d3-shape";
import { useEffect, useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cent, type DiaPrecos, horaDe, maisBarata, quartoCerto, type SolDe } from "@/lib/mercadoTipos";
import { MESES } from "@/lib/obitosTipos";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

const SEMANA = ["domingo", "segunda‑feira", "terça‑feira", "quarta‑feira", "quinta‑feira", "sexta‑feira", "sábado"];
const extenso = (d: string) => `${SEMANA[new Date(`${d}T12:00Z`).getUTCDay()]}, ${+d.slice(8)} de ${MESES[+d.slice(5, 7) - 1]}`;
const emHoras = (t: string) => { const h = t.slice(-5); return +h.slice(0, 2) + +h.slice(3) / 60; };
const lisboa = () => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).map((x) => [x.type, x.value])); return { dia: `${p.year}-${p.month}-${p.day}`, q: +p.hour * 4 + Math.floor(+p.minute / 15) }; };
const vizinho = (d: string, n: number) => new Date(Date.parse(`${d}T12:00Z`) + n * 86400000).toISOString().slice(0, 10);
/** As estrelas ficam sempre no mesmo sítio. */
const ESTRELAS = Array.from({ length: 70 }, (_, i) => ({ x: (i * 0.61803) % 1, y: ((i * 0.41421) % 1) * 0.62, r: 0.6 + ((i * 7) % 5) * 0.22 }));

function Poste({ x, y, chao }: { x: number; y: number; chao: number }) {
  const h = chao - y, l = Math.max(11, h * 0.085), nos = Math.max(2, Math.round(h / 44));
  return (
    <g className="elm-poste" transform={`translate(${x.toFixed(1)} 0)`}>
      <path d={`M${-l} ${chao}L-3 ${y + 14}V${y}H3V${y + 14}L${l} ${chao}`} />
      <path className="f" d={Array.from({ length: nos }, (_, i) => { const a = i / nos, b = (i + 1) / nos, la = l + (3 - l) * a, lb = l + (3 - l) * b, ya = chao - (h - 14) * a, yb = chao - (h - 14) * b; return `M${-la} ${ya}L${lb} ${yb}M${la} ${ya}L${-lb} ${yb}M${-lb} ${yb}H${lb}`; }).join("")} />
      <path d={`M-15 ${y + 13}H15M-11 ${y + 30}H11`} />
    </g>
  );
}

export function Mercado({ dias, sol, fonte }: { dias: DiaPrecos[]; sol: Record<string, SolDe>; fonte: string }) {
  const u = dias.length - 1, [i, setI] = useState(u), [hoje, setHoje] = useState<{ dia: string; q: number } | null>(null), [q, setQ] = useState(48), [horas, setHoras] = useState(3), [caixa, L] = useLargura<HTMLDivElement>(1160), [ref, visto] = useVisto<HTMLDivElement>(0.3);
  useEffect(() => {
    const ver = () => setHoje(lisboa()), h = lisboa(), k = dias.findIndex((d) => d.dia === h.dia); ver();
    if (k >= 0) { setI(k); setQ(Math.min(dias[k].precos.length - 1, h.q)); }
    const id = setInterval(ver, 60000); return () => clearInterval(id);
  }, [dias]);
  const d = dias[i], p = d.precos, n = p.length, k = Math.min(q, n - 1), hora = (x: number) => horaDe(quartoCerto(d.dia, x)), estreito = L < 620, A = estreito ? 380 : 460, chao = A - 58, topo = 92, W = L;
  const min = Math.min(0, ...p), max = Math.max(...dias.flatMap((x) => x.precos)), vivos = useAnimadoLista(p.length === 96 ? p : [...p, ...Array(Math.max(0, 96 - p.length)).fill(p.at(-1))]);
  const x = (v: number) => (v / 96) * W, y = (v: number) => topo + (1 - (v - min) / (max - min)) * (chao - topo - 78), traco = line<number>().curve(curveMonotoneX).digits(1).x((j) => x(j + 0.5)).y((j) => y(vivos[j] ?? p[j]));
  const indices = Array.from({ length: n }, (_, j) => j), cabo = traco(indices)!, barato = maisBarata(p, horas), troco = barato ? traco(indices.slice(barato.i, barato.i + horas * 4))! : "", passo = estreito ? 16 : 8;
  const media = p.reduce((a, b) => a + b, 0) / n, baixo = p.indexOf(Math.min(...p)), alto = p.indexOf(Math.max(...p)), eHoje = hoje?.dia === d.dia, agora = eHoje ? Math.min(hoje!.q, n - 1) : null;
  const s = sol[d.dia] ?? { crepusculoInicio: "06:30", nasce: "07:00", poe: "19:00", crepusculoFim: "19:30" }, [c0, n0, p0, c1] = [s.crepusculoInicio, s.nasce, s.poe, s.crepusculoFim].map(emHoras), h = (k + 0.5) / 4, dia = h > n0 && h < p0, noite = h < c0 || h > c1, arco = dia ? Math.sin(((h - n0) / (p0 - n0)) * Math.PI) : Math.sin((((h > p0 ? h - p0 : h + 24 - p0) / (24 - p0 + n0)) * Math.PI)), astro = topo - 20 - arco * 34;
  const parar: [number, string][] = [[0, "#0a1231"], [Math.max(0, c0 - 0.7), "#121d4b"], [c0, "#33336f"], [n0, "#f0a37a"], [n0 + 1.2, "#a5cff5"], [(n0 + p0) / 2, "#6fb1f3"], [p0 - 1.2, "#a5cff5"], [p0, "#ef8a62"], [c1, "#372f6c"], [Math.min(24, c1 + 0.7), "#121d4b"], [24, "#0a1231"]];
  const mover = (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(); setQ(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - b.left) / b.width) * 96)))); };
  const rotulo = (x: DiaPrecos) => (hoje && x.dia === hoje.dia ? "Hoje" : hoje && x.dia === vizinho(hoje.dia, 1) ? "Amanhã" : hoje && x.dia === vizinho(hoje.dia, -1) ? "Ontem" : `${+x.dia.slice(8)} ${MESES[+x.dia.slice(5, 7) - 1].slice(0, 3)}`);
  const perto = k > 72 ? "fim" : k < 24 ? "ini" : undefined;
  return (
    <section className="elm" aria-labelledby="elm-preco">
      <TituloSeccao id="elm-preco" fonte={fonte}>
        Preço da eletricidade no mercado, por hora
        <Info sobre="este preço"><Ler>O cabo mostra o preço ao longo do dia: quanto mais alto, mais cara a eletricidade. Deslize pelo desenho para ver cada quarto de hora. O troço a verde é o conjunto de horas seguidas com a média mais baixa, para a duração escolhida.</Ler>É o preço grossista do mercado ibérico (OMIE) para Portugal, igual para todos os comercializadores e fixado no dia anterior, por volta das 13h. Só as tarifas indexadas acompanham este preço em cada hora. A fatura inclui ainda as redes, a margem do comercializador, as taxas e o IVA. O céu mostra as horas de luz em Lisboa. As horas são as de Portugal continental. A última hora do dia seguinte só é conhecida no próprio dia.</Info>
      </TituloSeccao>
      <div className="elm-topo">
        <Seletor legenda="Dia" valor={String(i)} onMudar={(v) => setI(+v)} opcoes={dias.map((x, j) => ({ valor: String(j), rotulo: rotulo(x) }))} />
        <p className="elm-frase" aria-live="polite">{extenso(d.dia).replace(/^./, (c) => c.toUpperCase())}. Média do dia: <b>{cent(media)} cêntimos por kWh</b>. Mínimo às {hora(baixo)} ({cent(p[baixo])}) e máximo às {hora(alto)} ({cent(p[alto])}).</p>
      </div>
      <div className="elm-cena" ref={ref} data-visto={visto ? "" : undefined}>
        <div ref={caixa}>
          <svg viewBox={`0 0 ${W} ${A}`} width={W} height={A} role="slider" tabIndex={0} aria-label="Preço em cada quarto de hora. Use as setas para percorrer o dia." aria-valuemin={0} aria-valuemax={n - 1} aria-valuenow={k} aria-valuetext={`${hora(k)}: ${cent(p[k])} cêntimos por kWh`} onPointerDown={mover} onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) mover(e); }} onKeyDown={(e) => { const s2 = { ArrowLeft: -1, ArrowRight: 1, PageUp: 4, PageDown: -4 }[e.key]; if (s2) { e.preventDefault(); setQ(Math.max(0, Math.min(n - 1, k + s2))); } }}>
            <defs>
              <linearGradient id="elm-ceu" x1="0" x2="1">{parar.map(([t, c]) => <stop key={t} offset={t / 24} stopColor={c} />)}</linearGradient>
              <linearGradient id="elm-chao" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#13244a" /><stop offset="1" stopColor="#0c1730" /></linearGradient>
            </defs>
            <rect width={W} height={A} fill="url(#elm-ceu)" />
            {ESTRELAS.filter((e) => e.x * 24 < c0 - 0.4 || e.x * 24 > c1 + 0.4).map((e, j) => <circle key={j} cx={e.x * W} cy={8 + e.y * chao} r={e.r} className="elm-estrela" style={{ "--a": (j % 7) * 0.5 } as React.CSSProperties} />)}
            <g transform={`translate(${x(k + 0.5)} ${astro})`} className="elm-astro">{dia ? <><circle r={24} fill="#ffe28a" opacity={0.35} /><circle r={14} fill="#fff3c4" /></> : <><circle r={13} fill={noite ? "#e9eefc" : "#f6e4da"} /><circle cx={6} cy={-4} r={11} fill={noite ? "#0f1941" : "#6b4a77"} opacity={noite ? 1 : 0} /></>}</g>
            <path d={`M0 ${chao - 18}C${W * 0.12} ${chao - 52} ${W * 0.22} ${chao - 6} ${W * 0.36} ${chao - 26}S${W * 0.58} ${chao - 58} ${W * 0.72} ${chao - 22}S${W * 0.92} ${chao - 40} ${W} ${chao - 14}V${A}H0Z`} fill="#24407a" opacity={0.55} />
            <rect y={chao} width={W} height={A - chao} fill="url(#elm-chao)" />
            {barato && <rect x={x(barato.i)} width={x(horas * 4)} y={topo - 30} height={chao - topo + 30} className="elm-banda" />}
            {Array.from({ length: 96 / passo + 1 }, (_, j) => j * passo).filter((j) => j <= n).map((j) => { const z = Math.min(n - 1, Math.max(0, j)); return <Poste key={j} x={Math.max(14, Math.min(W - 14, x(j)))} y={y(((vivos[z] ?? p[z]) + (vivos[Math.max(0, z - 1)] ?? p[Math.max(0, z - 1)])) / 2)} chao={chao + 5} />; })}
            <path d={cabo} className="elm-cabo-f" /><path d={cabo} className="elm-cabo" pathLength={1} />{troco && <path d={troco} className="elm-barato" />}
            {Array.from({ length: estreito ? 5 : 9 }, (_, j) => j * (estreito ? 6 : 3)).map((t) => <text key={t} x={Math.max(6, Math.min(W - 6, x(t * 4)))} y={A - 20} textAnchor={t === 0 ? "start" : t === 24 ? "end" : "middle"} className="elm-hora">{t === 24 ? "24h" : `${t}h`}</text>)}
            {agora !== null && agora !== k && <g transform={`translate(${x(agora + 0.5)} 0)`}><line y1={y(p[agora])} y2={chao} className="elm-agora" /><circle cy={y(p[agora])} r={5} fill="#fff" /></g>}
            <line x1={x(k + 0.5)} x2={x(k + 0.5)} y1={y(p[k])} y2={chao} className="elm-guia" /><circle cx={x(k + 0.5)} cy={y(p[k])} r={15} className="elm-halo" /><circle cx={x(k + 0.5)} cy={y(p[k])} r={7} className="elm-faisca" />
          </svg>
        </div>
        <p className="elm-valor" data-lim={perto} style={{ left: `${((k + 0.5) / 96) * 100}%`, top: y(p[k]) }}><span>{agora === k ? "Agora" : hora(k)}</span><b><Rolo texto={cent(p[k])} sempre /></b><small>cênt./kWh</small></p>
      </div>
      <div className="elm-janela">
        <p aria-live="polite">{barato ? <>{horas === 1 ? "A hora mais barata" : `As ${horas} horas seguidas mais baratas`}: <b>das {hora(barato.i)} às {hora(barato.i + horas * 4)}</b>, em média a {cent(barato.media)} cêntimos por kWh.</> : "Sem dados suficientes."}</p>
        <label data-sem-imagem><span>Duração: {horas} {horas === 1 ? "hora" : "horas"}</span><input type="range" min={1} max={8} value={horas} onChange={(e) => setHoras(+e.target.value)} style={{ "--p": `${((horas - 1) / 7) * 100}%` } as React.CSSProperties} /></label>
      </div>
      <p className="elm-nota">Para comparar tarifas, incluindo as indexadas, use o simulador <Link href="/simuladores/conta-da-luz">Fatura da eletricidade</Link>.</p>
    </section>
  );
}
