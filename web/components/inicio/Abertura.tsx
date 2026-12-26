"use client";

/**
 * A abertura do site: uma frase com o número do momento e a linha dos últimos dez anos, de margem a margem. Por baixo da
 * linha, uma agulha por mês (ou trimestre), como os traços de uma régua; a última é a de agora. Os seis indicadores
 * principais vão passando: a linha de um transforma-se na do seguinte. Passar por cima da linha mede qualquer mês, e
 * cada separador abre a página do indicador com um segundo toque. Parada fora do ecrã, com o rato por cima ou para quem
 * pede menos movimento. Os valores são confirmados na fonte ao abrir a página (lib/vivo.ts).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import Link from "@/components/Ligacao";
import { Variacao } from "@/components/Variacao";
import { partesDoValor, valorComUnidade } from "@/lib/formato";
import { manchete, ultimoDe } from "@/lib/manchetes";
import { meio, periodoLongo } from "@/lib/periodos";
import type { SerieCliente } from "@/lib/tipos";
import { variacaoSerie } from "@/lib/variacao";
import { usarSerieViva } from "@/lib/vivo";
import { ComoLer } from "@/components/Info";

export interface ItemAbertura { slug: string; nome: string; serie: SerieCliente }

const DURACAO = 8000;
/** O desenho: 1000 por 100, esticado à largura do ecrã; a linha acaba aos 92 %. */
const FIM = 920, TOPO = 9, BASE = 92, N = 120;

/** O meio do período em anos (2026,46…). */
const emAnos = (ms: number) => 1970 + ms / 31556952000;

interface Medida { t: number; v: number; p: string }
interface Traco { y: number[]; pontos: Medida[]; min: number; max: number; t0: number; t1: number; passo: number }

/** A série em N posições igualmente espaçadas no tempo, para uma linha se poder transformar noutra. */
function traco(s: SerieCliente): Traco {
  const pontos = s.pontos.filter((p) => p[1] !== null).map((p) => ({ t: emAnos(meio(p[0], s.freq)), v: p[1] as number, p: p[0] }));
  const t1 = pontos[pontos.length - 1].t, t0 = Math.max(pontos[0].t, t1 - 10.6);
  const vis = pontos.filter((p) => p.t >= t0 - 0.01);
  const vs = vis.map((p) => p.v), lo = Math.min(...vs), hi = Math.max(...vs), folga = (hi - lo) * 0.16 || 1;
  const min = lo - folga, max = hi;
  const alt = (v: number) => BASE - ((v - min) / (max - min || 1)) * (BASE - TOPO);
  const y: number[] = [];
  let j = 0;
  for (let i = 0; i < N; i++) {
    const t = t0 + ((t1 - t0) * i) / (N - 1);
    while (j < vis.length - 2 && vis[j + 1].t < t) j++;
    const a = vis[j], b = vis[Math.min(j + 1, vis.length - 1)];
    const f = b.t === a.t ? 0 : Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)));
    y.push(alt(a.v + (b.v - a.v) * f));
  }
  return { y, pontos: vis, min, max, t0, t1, passo: Math.max(1, Math.round(((vis[1]?.t ?? t0 + 1 / 12) - vis[0].t) * 12)) };
}
const xDe = (i: number) => (i / (N - 1)) * FIM;
const caminho = (y: number[]) => "M" + y.map((v, i) => `${xDe(i).toFixed(1)} ${v.toFixed(2)}`).join("L");
const agulhas = (y: number[]) => { let d = ""; for (let i = 1; i < N - 1; i++) d += `M${xDe(i).toFixed(1)} ${BASE + 6}V${Math.min(BASE + 5.9, y[i] + 5.5).toFixed(2)}`; return d; };

/** Confirma o indicador na fonte e devolve a série com os valores novos. */
function Vivo({ serie, aoMudar }: { serie: SerieCliente; aoMudar: (s: SerieCliente) => void }) {
  const viva = usarSerieViva(serie, true);
  const mudou = viva.novos > 0 || viva.revistos > 0;
  useEffect(() => { if (mudou) aoMudar(viva.serie); }, [mudou, viva.serie, aoMudar]);
  return null;
}

export function Abertura({ itens }: { itens: ItemAbertura[] }) {
  const [series, setSeries] = useState(() => itens.map((i) => i.serie));
  const [k, setK] = useState(0);
  const [parado, setParado] = useState(false);
  const [visivel, setVisivel] = useState(false);
  const [reduzido, setReduzido] = useState(true);
  const [medida, setMedida] = useState<Medida | null>(null);
  const raiz = useRef<HTMLElement>(null), linha = useRef<SVGPathElement>(null), regua = useRef<SVGPathElement>(null), ultima = useRef<SVGPathElement>(null), ponto = useRef<HTMLSpanElement>(null);
  const tracos = useMemo(() => series.map(traco), [series]);
  const atual = useRef<number[]>(tracos[0].y);
  const mudarSerie = useMemo(() => itens.map((_, i) => (s: SerieCliente) => setSeries((l) => l.map((x, j) => (j === i ? s : x)))), [itens]);

  useEffect(() => {
    setReduzido(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const obs = new IntersectionObserver(([e]) => setVisivel(e.isIntersecting), { threshold: 0.3 });
    if (raiz.current) obs.observe(raiz.current);
    return () => obs.disconnect();
  }, []);

  const pintar = useCallback((y: number[]) => {
    linha.current?.setAttribute("d", caminho(y));
    regua.current?.setAttribute("d", agulhas(y));
    ultima.current?.setAttribute("d", `M${FIM} ${BASE + 6}V${(y[N - 1] + 5.5).toFixed(2)}`);
    if (ponto.current) ponto.current.style.top = `${y[N - 1]}%`;
  }, []);

  // De uma linha para a outra: parte de onde o desenho está, para se poder mudar a meio
  useEffect(() => {
    const de = [...atual.current], para = tracos[k].y;
    if (reduzido) { atual.current = para; pintar(para); return; }
    let q = 0;
    const t0 = performance.now();
    const passo = (t: number) => {
      const p = Math.min(1, (t - t0) / 950);
      atual.current = para.map((v, i) => {
        // A mudança corre da esquerda para a direita
        const f = Math.min(1, Math.max(0, p * 1.6 - (i / N) * 0.6)), e = f < 0.5 ? 4 * f * f * f : 1 - (-2 * f + 2) ** 3 / 2;
        return de[i] + (v - de[i]) * e;
      });
      pintar(atual.current);
      if (p < 1) q = requestAnimationFrame(passo);
    };
    q = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(q);
  }, [k, tracos, reduzido, pintar]);

  const anda = visivel && !parado && !reduzido;
  useEffect(() => {
    if (!anda) return;
    const t = window.setTimeout(() => setK((x) => (x + 1) % itens.length), DURACAO);
    return () => window.clearTimeout(t);
  }, [anda, k, itens.length]);

  const s = series[k], tr = tracos[k], m = manchete(itens[k].slug, s);
  const anos: number[] = [];
  for (let a = Math.ceil(tr.t0); a <= tr.t1; a++) if (a % 2 === 0) anos.push(a);
  const xT = (t: number) => ((t - tr.t0) / (tr.t1 - tr.t0)) * (FIM / 10);
  const yV = (v: number) => BASE - ((v - tr.min) / (tr.max - tr.min || 1)) * (BASE - TOPO);
  const medir = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const t = tr.t0 + ((e.clientX - r.left) / r.width / (FIM / 1000)) * (tr.t1 - tr.t0);
    setMedida(tr.pontos.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)));
  };

  return (
    <section ref={raiz} className="abre" aria-labelledby="titulo-inicio" data-anda={anda || undefined}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setParado(true); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") setParado(false); }} onFocus={() => setParado(true)}>
      {visivel && itens.map((it, i) => <Vivo key={it.slug} serie={it.serie} aoMudar={mudarSerie[i]} />)}
      <div className="abre-frase" key={itens[k].slug}>
        <h1 id="titulo-inicio" data-nome="Portugal em dados oficiais">{m.antes} <b>{m.valor}</b> {m.depois}</h1>
        <p>{m.apoio}<ComoLer>A altura da linha é o valor em cada data dos últimos dez anos e o traço amarelo marca o mais recente. Passe o rato ou toque para ver os outros valores. A seta indica se o valor subiu ou desceu; «melhorou» e «piorou» indicam se a variação é favorável.</ComoLer></p>
      </div>
      <div className="abre-linha" onPointerMove={medir} onPointerDown={medir} onPointerLeave={() => setMedida(null)} role="img" aria-label={`${itens[k].nome}: a evolução nos últimos dez anos, até ${periodoLongo(ultimoDe(s)?.[0] ?? "", s.freq)}`}>
        <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
          <path ref={regua} className="abre-regua" d={agulhas(tracos[0].y)} />
          <path ref={ultima} className="abre-regua abre-regua-agora" d={`M${FIM} ${BASE + 6}V${(tracos[0].y[N - 1] + 5.5).toFixed(2)}`} />
          <path ref={linha} className="abre-traco" d={caminho(tracos[0].y)} />
        </svg>
        <span ref={ponto} className="abre-ponto" data-escondido={medida ? "" : undefined} style={{ left: `${FIM / 10}%`, top: `${tracos[0].y[N - 1]}%` }} />
        {medida && (
          <>
            <span className="abre-ponto abre-ponto-medida" style={{ left: `${xT(medida.t)}%`, top: `${yV(medida.v)}%` }} />
            <span className="abre-dica" data-lado={xT(medida.t) > 80 ? "esquerda" : xT(medida.t) < 12 ? "direita" : undefined} style={{ left: `${xT(medida.t)}%`, top: `${yV(medida.v)}%` }}>
              <b>{valorComUnidade(medida.v, s.unidade, s.casas)}</b>{periodoLongo(medida.p, s.freq)}
            </span>
          </>
        )}
        <div className="abre-anos" aria-hidden="true">{anos.map((a) => <span key={a} style={{ left: `${xT(a)}%` }}>{a}</span>)}</div>
      </div>
      <ul className="abre-separadores">
        {itens.map((it, i) => {
          const u = ultimoDe(series[i]), p = partesDoValor((u?.[1] as number) ?? 0, series[i].unidade, series[i].casas), v = variacaoSerie(series[i]);
          return (
            <li key={it.slug} data-ativo={i === k || undefined}>
              <button type="button" aria-pressed={i === k} onClick={() => { setK(i); setParado(true); }}>
                <i aria-hidden="true" />
                <span className="abre-nome">{it.nome}</span>
                <span className="abre-valor">{p.numero}<small>{p.sufixo.split(" ")[0]}</small></span>
                {v && <Variacao v={v} freq={series[i].freq} unidade={series[i].unidade} curta />}
              </button>
              <Link href={`/indicadores/${it.slug}`} className="abre-abrir" aria-label={`Abrir ${it.nome}`}>Abrir</Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
