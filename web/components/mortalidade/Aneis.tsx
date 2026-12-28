"use client";

/**
 * Os óbitos de cada dia desde 2014: um anel por ano, do centro para fora, com janeiro no topo. A cor é a média da semana. O ano escolhido
 * abre-se ao lado numa linha, comparado com os cinco anos anteriores.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type AnoObitos, classeObitos, CLASSES_OBITOS, dataDoNumero, type Diaria, lugarNoAno, mediaDaSemana, MESES, numeroDoDia, porExtenso } from "@/lib/obitosTipos";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";
import { naVistaLarga } from "@/lib/vistaLarga";

const n0 = (v: number) => Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\u00a0| /g, "\u202f"), n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const TOPO = -Math.PI / 2, FATIA = (2 * Math.PI) / 366, FUNDO = 0.3;
const CORES = ["--mapa-1", "--mapa-2", "--mapa-3", "--mapa-4", "--mapa-5", "--mrt-extremo"];

export function Aneis({ obitos, anos }: { obitos: Diaria; anos: AnoObitos[] }) {
  const n0dia = useMemo(() => numeroDoDia(obitos.desde), [obitos]), media = useMemo(() => mediaDaSemana(obitos.valores), [obitos]), ultimo = n0dia + obitos.valores.length - 1;
  const [sel, setSel] = useState(ultimo), [caixa, L0] = useLargura<HTMLDivElement>(560), L = Math.min(L0, 620), R = L / 2, [aqui, visto] = useVisto<HTMLDivElement>(0.3);
  const tela = useRef<HTMLCanvasElement>(null), revelado = useRef(1), pintar = useRef<() => void>(() => {});
  const y0 = anos[0].ano, grosso = (R * (1 - FUNDO) - 2) / anos.length, data = dataDoNumero(sel), ano = +data.slice(0, 4), v = obitos.valores[sel - n0dia], mv = media[sel - n0dia], info = anos.find((a) => a.ano === ano)!;

  useEffect(() => {
    const cv = tela.current, c = cv?.getContext("2d");
    if (!cv || !c) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1); cv.width = Math.round(L * dpr); cv.height = Math.round(L * dpr);
    pintar.current = () => {
      const cs = getComputedStyle(cv), cor = CORES.map((x) => cs.getPropertyValue(x).trim()), linha = cs.getPropertyValue("--linha").trim(), ate = revelado.current * 366;
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, L, L);
      c.strokeStyle = linha; c.lineWidth = 1;
      for (let m = 0; m < 12; m++) { const a = TOPO + lugarNoAno(`2024-${String(m + 1).padStart(2, "0")}-01`) * FATIA; c.beginPath(); c.moveTo(R + Math.cos(a) * R * FUNDO, R + Math.sin(a) * R * FUNDO); c.lineTo(R + Math.cos(a) * R, R + Math.sin(a) * R); c.stroke(); }
      c.lineWidth = Math.max(1.5, grosso - Math.max(1, grosso * 0.12));
      media.forEach((x, i) => {
        if (x === null) return;
        const d = dataDoNumero(n0dia + i), k = lugarNoAno(d);
        if (k > ate) return;
        c.strokeStyle = cor[classeObitos(x)]; c.beginPath(); c.arc(R, R, R * FUNDO + (+d.slice(0, 4) - y0 + 0.5) * grosso, TOPO + k * FATIA - 0.002, TOPO + (k + 1) * FATIA + 0.002); c.stroke();
      });
    };
    pintar.current();
    const o = new MutationObserver(() => pintar.current()); o.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const q = window.matchMedia("(prefers-color-scheme: dark)"), f = () => pintar.current(); q.addEventListener("change", f);
    return () => { o.disconnect(); q.removeEventListener("change", f); };
  }, [L, R, grosso, media, n0dia, y0]);

  // Ao entrar no ecrã, o ano corre de janeiro a dezembro em todos os anéis
  useEffect(() => {
    if (!visto || naVistaLarga() || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let antes = 0, id = 0; revelado.current = 0;
    const um = (t: number) => { if (antes) revelado.current = Math.min(1, revelado.current + (t - antes) / 1500); antes = t; pintar.current(); if (revelado.current < 1) id = requestAnimationFrame(um); };
    id = requestAnimationFrame(um); return () => { cancelAnimationFrame(id); revelado.current = 1; };
  }, [visto]);

  const apontar = useCallback((e: React.PointerEvent) => {
    const b = tela.current!.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * 2 - 1, y = ((e.clientY - b.top) / b.height) * 2 - 1, r = Math.hypot(x, y);
    if (r > 1.02 || r < FUNDO * 0.9) return;
    const a = Math.min(anos.length - 1, Math.max(0, Math.floor(((r - FUNDO) * R) / grosso))) + y0, k = Math.floor((((Math.atan2(y, x) - TOPO) / (2 * Math.PI) + 1) % 1) * 366), md = dataDoNumero(numeroDoDia("2024-01-01") + k).slice(5);
    const d = numeroDoDia(`${a}-${md === "02-29" && a % 4 ? "02-28" : md}`);
    setSel(Math.min(ultimo, Math.max(n0dia, d)));
  }, [anos.length, R, grosso, y0, n0dia, ultimo]);
  const ang = TOPO + (lugarNoAno(data) + 0.5) * FATIA, rs = R * FUNDO + (ano - y0 + 0.5) * grosso;

  return (
    <section className="mrt-seccao" aria-labelledby="mrt-dias">
      <TituloSeccao id="mrt-dias" fonte="SNS, Portal da Transparência (certificados de óbito, DGS)">
        Óbitos registados em cada dia, desde {y0}
        <Info sobre="estes valores"><Ler>Cada anel é um ano: {y0} está no centro e {anos.at(-1)!.ano} no exterior. Os meses seguem o sentido dos ponteiros do relógio, com janeiro no topo. Quanto mais escura a cor, mais óbitos por dia. Toque num dia para ver o valor.</Ler>São os certificados de óbito registados pelos médicos em Portugal. A data é a do registo, que pode ser posterior à da morte: aos fins de semana registam‑se menos certificados e à segunda‑feira mais. Por isso a cor usa a média de sete dias. A Direção‑Geral da Saúde publica os valores uma vez por mês.</Info>
      </TituloSeccao>
      <div className="mrt-corpo" ref={aqui}>
        <div className="mrt-roda" ref={caixa}>
          <div style={{ width: L, height: L }} className="mrt-tela">
            <canvas ref={tela} style={{ width: L, height: L }} role="img" aria-label={`Óbitos de cada dia, de ${y0} a ${anos.at(-1)!.ano}`} onPointerDown={apontar} onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) apontar(e); }} />
            <svg viewBox={`0 0 ${L} ${L}`} aria-hidden="true">
              <circle cx={R} cy={R} r={rs} className="mrt-anel" /><circle cx={R + Math.cos(ang) * rs} cy={R + Math.sin(ang) * rs} r={Math.max(6, grosso * 0.52)} className="mrt-marca" />
              {[0, 3, 6, 9].map((m) => { const a = TOPO + (lugarNoAno(`2024-${String(m + 1).padStart(2, "0")}-01`) + 4) * FATIA; return <text key={m} x={R + Math.cos(a) * R * 0.86} y={R + Math.sin(a) * R * 0.86} className="mrt-mes" textAnchor="middle" dominantBaseline="middle">{MESES[m].slice(0, 3)}</text>; })}
            </svg>
            <p className="mrt-centro" aria-live="polite"><b>{v === null ? "–" : n0(v)}</b><span>{+data.slice(8)} {MESES[+data.slice(5, 7) - 1].slice(0, 3)}<br />{ano}</span></p>
          </div>
          <ul className="mrt-classes" aria-label="Óbitos por dia, média de sete dias">{["Menos de 270", ...CLASSES_OBITOS.slice(0, -1).map((c, i) => `${c} a ${CLASSES_OBITOS[i + 1] - 1}`), "450 ou mais"].map((t, i) => <li key={t}><i style={{ background: `var(${CORES[i]})` }} />{t}</li>)}</ul>
        </div>
        <div className="mrt-ano">
          <p className="mrt-dia">A {porExtenso(data)} registaram‑se <b>{v === null ? "–" : n0(v)} óbitos</b>.{mv !== null && <> A média dessa semana foi de {n0(mv)} por dia.</>}</p>
          <div className="mrt-escolha"><Seletor legenda="Ano" valor={String(ano)} onMudar={(a) => { const x = numeroDoDia(`${a}-${data.slice(5) === "02-29" && +a % 4 ? "02-28" : data.slice(5)}`); setSel(Math.min(ultimo, x)); }} opcoes={anos.map((a) => ({ valor: String(a.ano), rotulo: String(a.ano) }))} /></div>
          <LinhaDoAno media={media} n0dia={n0dia} ano={ano} sel={sel} setSel={setSel} />
          <dl className="mrt-contas">
            <div><dt>Óbitos em {ano}{info.dias < 365 && `, até ${porExtenso(dataDoNumero(numeroDoDia(`${ano}-01-01`) + info.dias - 1), false)}`}</dt><dd>{n0(info.soma)}</dd></div>
            <div><dt>Média por dia</dt><dd>{n0(info.soma / info.dias)}</dd></div>
            <div><dt>Diferença para a média dos cinco anos anteriores, nos mesmos dias</dt><dd>{info.antes === null ? "sem dados" : `${info.soma >= info.antes ? "+" : "−"}${n1(Math.abs(info.soma / info.antes - 1) * 100)}\u00a0%`}</dd></div>
            <div><dt>Dia com mais registos</dt><dd>{n0(info.maior.v)}<small>{porExtenso(info.maior.d, false)}</small></dd></div>
          </dl>
        </div>
      </div>
    </section>
  );
}

/** O ano escolhido, dia a dia, sobre a faixa entre o mínimo e o máximo dos cinco anos anteriores. */
function LinhaDoAno({ media, n0dia, ano, sel, setSel }: { media: (number | null)[]; n0dia: number; ano: number; sel: number; setSel: (n: number) => void }) {
  const [caixa, L] = useLargura<HTMLDivElement>(520), A = 236, m = { c: 12, b: 24, e: 36 }, de = 200, ate = 760;
  const { faixa, atual } = useMemo(() => {
    const doAno = (a: number) => { const l: (number | null)[] = Array(366).fill(null); for (let i = 0; i < 366; i++) { const md = dataDoNumero(numeroDoDia("2024-01-01") + i).slice(5), k = numeroDoDia(`${a}-${md === "02-29" && a % 4 ? "02-28" : md}`) - n0dia; if (k >= 0 && k < media.length && dataDoNumero(k + n0dia).startsWith(String(a))) l[i] = media[k]; } return l; };
    const ant = [1, 2, 3, 4, 5].map((k) => doAno(ano - k)), cheios = ant.filter((l) => l.some((x) => x !== null));
    const f = cheios.length < 5 ? null : Array.from({ length: 366 }, (_, i) => { const x = cheios.map((l) => l[i]).filter((y) => y !== null); return x.length ? [Math.min(...x), Math.max(...x), x.reduce((a, b) => a + b, 0) / x.length] : null; });
    return { faixa: f, atual: doAno(ano) };
  }, [ano, media, n0dia]);
  const x = (i: number) => m.e + (i / 365) * (L - m.e), y = (v: number) => m.c + (1 - (Math.min(ate, v) - de) / (ate - de)) * (A - m.c - m.b);
  const caminho = (l: (number | null)[]) => { let d = "", solto = true; l.forEach((v, i) => { if (v === null) { solto = true; return; } d += `${solto ? "M" : "L"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`; solto = false; }); return d; };
  const area = faixa && `${caminho(faixa.map((f) => f && f[1]))}${[...faixa].map((f, i) => [f, i] as const).reverse().filter(([f]) => f).map(([f, i]) => `L${x(i).toFixed(1)} ${y(f![0]).toFixed(1)}`).join("")}Z`, k = lugarNoAno(dataDoNumero(sel)), mv = media[sel - n0dia];
  const mover = (e: React.PointerEvent<SVGSVGElement>) => { const b = e.currentTarget.getBoundingClientRect(), i = Math.round(Math.max(0, Math.min(1, ((e.clientX - b.left) * (L / b.width) - m.e) / (L - m.e))) * 365), md = dataDoNumero(numeroDoDia("2024-01-01") + i).slice(5); setSel(Math.min(n0dia + media.length - 1, numeroDoDia(`${ano}-${md === "02-29" && ano % 4 ? "02-28" : md}`))); };
  return (
    <div className="mrt-linha" ref={caixa}>
      <svg viewBox={`0 0 ${L} ${A}`} width={L} height={A} role="img" aria-label={`Média de óbitos por dia ao longo de ${ano}`} onPointerDown={mover} onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) mover(e); }}>
        {[200, 400, 600].map((v) => <g key={v}><line x1={m.e} x2={L} y1={y(v)} y2={y(v)} className="mrt-grelha" /><text x={m.e - 8} y={y(v)} textAnchor="end" dominantBaseline="middle" className="mrt-eixo">{v}</text></g>)}
        {MESES.map((n, i) => (L > 460 || i % 2 === 0) && <text key={n} x={x(lugarNoAno(`2024-${String(i + 1).padStart(2, "0")}-01`)) + 2} y={A - 6} className="mrt-eixo">{n.slice(0, 3)}</text>)}
        {area && <path d={area} className="mrt-faixa" />}{faixa && <path d={caminho(faixa.map((f) => f && f[2]))} className="mrt-antes" />}
        <path d={caminho(atual)} className="mrt-atual" />
        {mv !== null && <><line x1={x(k)} x2={x(k)} y1={m.c} y2={A - m.b} className="mrt-guia" /><circle cx={x(k)} cy={y(mv)} r={6} className="mrt-ponto" /></>}
      </svg>
      <ul className="mrt-chave"><li><i data-t="atual" />{ano}</li>{faixa && <><li><i data-t="antes" />Média dos cinco anos anteriores</li><li><i data-t="faixa" />Entre o mínimo e o máximo desses anos</li></>}</ul>
    </div>
  );
}
