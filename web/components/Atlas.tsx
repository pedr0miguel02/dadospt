"use client";

/**
 * Atlas dos concelhos: dois indicadores à escolha, um em cada eixo, e os 308 concelhos como pontos. Ao passar
 * o rato (ou tocar) num ponto, lê-se o concelho e os dois valores; um concelho escolhido fica em destaque. Com um
 * terceiro indicador, o gráfico passa a três dimensões: dois no chão e o terceiro na altura das agulhas. Os valores
 * são os publicados (o período mais recente de cada indicador); a frase diz, por palavras, se os dois andam juntos.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import Link from "@/components/Ligacao";
import { Nuvem3D } from "@/components/graficos/Nuvem3D";
import { Info, Ler } from "@/components/Info";
import { ListaPendente, type OpcaoLista } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { quantil, spearman } from "@/lib/distribuicao";
import { numero, valorComUnidade } from "@/lib/formato";
import NUTS3 from "@/lib/nuts3Concelhos.json";
import { periodoLongo } from "@/lib/periodos";
import type { Frequencia } from "@/lib/tipos";

export interface IndicadorAtlas { id: string; nome: string; tema: string; temaNome: string; unidade: string; casas: number; frequencia: Frequencia; href: string }
export interface ConcelhoAtlas { codigo: string; nome: string; slug: string; distrito: string }

interface Serie { periodo: string; valores: Record<string, number> }

const cache = new Map<string, Promise<Serie | null>>();
function carregar(id: string): Promise<Serie | null> {
  if (!cache.has(id)) {
    cache.set(id, fetch(`/dados/mapa/${id}`).then((r) => (r.ok ? r.json() : null)).then((m: { periodos: string[]; valores: Record<string, Record<string, number>> } | null) => {
      if (!m) return null;
      // O período mais recente com valores para quase todos os concelhos
      for (let k = m.periodos.length - 1; k >= 0; k--) {
        const v = m.valores[m.periodos[k]] ?? {};
        if (Object.keys(v).length >= 250) return { periodo: m.periodos[k], valores: v };
      }
      const p = m.periodos[m.periodos.length - 1];
      return { periodo: p, valores: m.valores[p] ?? {} };
    }).catch(() => null));
  }
  return cache.get(id)!;
}

function passos(min: number, max: number, n = 7): number[] {
  const bruto = (max - min) / n || 1;
  const pot = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * pot).find((p) => p >= bruto) ?? 10 * pot;
  const res: number[] = [];
  for (let v = Math.ceil(min / passo) * passo; v <= max + 1e-9; v += passo) res.push(Number(v.toPrecision(12)));
  return res;
}
const curto = (v: number) => {
  const a = Math.abs(v);
  if (a >= 1e6) return `${numero(v / 1e6, a >= 1e7 ? 0 : 1)} M`;
  if (a >= 1e4) return `${numero(v / 1e3, 0)} mil`;
  return numero(v, a < 10 && !Number.isInteger(v) ? 1 : 0);
};

const REGIOES: Record<string, string> = { "20": "Açores", "30": "Madeira" };
const NUTS2 = [["11", "Norte"], ["19", "Centro"], ["1D", "Oeste e Vale do Tejo"], ["1A", "Grande Lisboa"], ["1B", "Península de Setúbal"], ["1C", "Alentejo"], ["15", "Algarve"], ["20", "Açores"], ["30", "Madeira"]] as const;
const regiaoDe = (codigo: string) => ((NUTS3.concelhos as Record<string, string>)[codigo] ?? "").slice(0, 2);
/** Perguntas para começar: dois indicadores (e um terceiro, para as três dimensões). */
const IDEIAS: [string, string, string, string][] = [
  ["Salários e casas", "pt.rendimentos.ganho-medio", "pt.habitacao.vendas-m2", "pt.populacao.envelhecimento"],
  ["Idosos e internet", "pt.populacao.envelhecimento", "pt.digital.internet-fixa", "pt.rendimentos.ganho-medio"],
  ["Rendas e turismo", "pt.economia.turismo", "pt.habitacao.rendas.novos-contratos", "pt.rendimentos.ganho-medio"],
  ["Salários e estudos", "pt.rendimentos.trabalhadores-ensino-superior", "pt.rendimentos.ganho-medio", "pt.habitacao.vendas-m2"],
];
const minuscula = (n: string) => (/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{2}/.test(n) ? n : n[0].toLowerCase() + n.slice(1));

export function Atlas({ indicadores, concelhos, x0, y0, z0 }: { indicadores: IndicadorAtlas[]; concelhos: ConcelhoAtlas[]; x0: string; y0: string; z0: string }) {
  const [ix, setIx] = useState(x0);
  const [iy, setIy] = useState(y0);
  const [iz, setIz] = useState(z0);
  const [tres, setTres] = useState(false);
  const [regiao, setRegiao] = useState("");
  const [sx, setSx] = useState<Serie | null>(null);
  const [sy, setSy] = useState<Serie | null>(null);
  const [sz, setSz] = useState<Serie | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  const [destaque, setDestaque] = useState<string>("");
  const [log, setLog] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(900);
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => setW(Math.max(300, Math.round(el.clientWidth)));
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => { let vivo = true; setSx(null); carregar(ix).then((s) => vivo && setSx(s)); return () => { vivo = false; }; }, [ix]);
  useEffect(() => { let vivo = true; setSy(null); carregar(iy).then((s) => vivo && setSy(s)); return () => { vivo = false; }; }, [iy]);

  useEffect(() => { if (!tres) return; let vivo = true; setSz(null); carregar(iz).then((s) => vivo && setSz(s)); return () => { vivo = false; }; }, [iz, tres]);

  const IX = indicadores.find((i) => i.id === ix)!;
  const IY = indicadores.find((i) => i.id === iy)!;
  const IZ = indicadores.find((i) => i.id === iz) ?? IX;
  const opcoes: OpcaoLista[] = indicadores.map((i) => ({ valor: i.id, rotulo: i.nome, grupo: i.temaNome, tema: i.tema }));
  const pontos = useMemo(() => (sx && sy
    ? concelhos.flatMap((c) => (sx.valores[c.codigo] !== undefined && sy.valores[c.codigo] !== undefined ? [{ c, x: sx.valores[c.codigo], y: sy.valores[c.codigo] }] : []))
    : []), [sx, sy, concelhos]);
  // Se a ordem num indicador acompanha a ordem no outro (correlação de Spearman), dito por palavras
  const juntos = useMemo(() => (pontos.length > 30 ? spearman(pontos.map((p) => p.x), pontos.map((p) => p.y)) : null), [pontos]);
  const noMeio = useMemo(() => (pontos.length > 30 ? [quantil(pontos.map((p) => p.x).sort((a, b) => a - b), 0.5), quantil(pontos.map((p) => p.y).sort((a, b) => a - b), 0.5)] : null), [pontos]);
  const pontos3 = useMemo(() => (tres && sz ? pontos.flatMap((p) => (sz.valores[p.c.codigo] !== undefined ? [{ id: p.c.codigo, nome: p.c.nome, x: p.x, y: p.y, z: sz.valores[p.c.codigo], fora: !!regiao && regiaoDe(p.c.codigo) !== regiao, cor: regiao ? "#f2593d" : undefined }] : [])) : []), [tres, sz, pontos, regiao]);
  const ideias = IDEIAS.filter((q) => q.slice(1).every((id) => indicadores.some((i) => i.id === id)));
  const podeLog = pontos.length > 0 && pontos.every((p) => p.x > 0 && p.y > 0);
  const usarLog = log && podeLog;
  const H = W < 560 ? 380 : 560;
  const M = { e: W < 560 ? 46 : 64, d: 18, c: 18, b: 46 };
  const f = (v: number) => (usarLog ? Math.log10(v) : v);
  const xs = pontos.map((p) => f(p.x));
  const ys = pontos.map((p) => f(p.y));
  const [xmin, xmax] = xs.length ? [Math.min(...xs), Math.max(...xs)] : [0, 1];
  const [ymin, ymax] = ys.length ? [Math.min(...ys), Math.max(...ys)] : [0, 1];
  const fx = (v: number) => M.e + ((f(v) - xmin) / (xmax - xmin || 1)) * (W - M.e - M.d);
  const fy = (v: number) => M.c + (1 - (f(v) - ymin) / (ymax - ymin || 1)) * (H - M.c - M.b);
  const marcas = (min: number, max: number) => (usarLog
    ? Array.from({ length: Math.floor(max) - Math.ceil(min) + 1 }, (_, k) => 10 ** (Math.ceil(min) + k))
    : passos(min, max));
  const marcasX = marcas(xmin, xmax);
  const marcasY = marcas(ymin, ymax);
  // Levam nome os pontos mais isolados, que são os que se destacam, e só onde o nome não tapa outros pontos nem outros nomes
  const nomes = useMemo(() => {
    const pt = pontos.map((p) => ({ c: p.c.codigo, nome: p.c.nome, x: fx(p.x), y: fy(p.y) })), pe = W < 560, larguraDe = (n: string) => n.length * 7.1 + 6, postos: { c: string; nome: string; x: number; y: number; fim: boolean; e: number; d: number; t: number; b: number }[] = [];
    const so = regiao ? pt.filter((p) => regiaoDe(p.c) === regiao) : pt, solto = so.map((p) => ({ p, d: pt.map((q) => Math.hypot(q.x - p.x, q.y - p.y)).sort((m, n) => m - n)[3] ?? 0 })).sort((m, n) => n.d - m.d);
    for (const { p } of solto.slice(0, 40)) {
      if (postos.length >= (pe ? 6 : 14)) break;
      for (const fim of p.x > W * 0.75 ? [true, false] : [false, true]) {
        const w = larguraDe(p.nome), sobe = noMeio && Math.abs(fy(noMeio[1]) - p.y) < 9 ? 9 : 0, e = fim ? p.x - 8 - w : p.x + 8, d = e + w, t = p.y - 8 - sobe, b = p.y + 8 - sobe;
        if (e < M.e + 2 || d > W - 2 || t < 2 || b > H - M.b) continue;
        if (pt.some((q) => q.c !== p.c && q.x > e - 5 && q.x < d + 5 && q.y > t - 5 && q.y < b + 5) || postos.some((q) => q.e < d + 6 && q.d > e - 6 && q.t < b + 2 && q.b > t - 2)) continue;
        postos.push({ c: p.c, nome: p.nome, x: p.x + (fim ? -9 : 9), y: p.y + 4 - sobe, fim, e, d, t, b }); break;
      }
    }
    return postos;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pontos, W, H, usarLog, regiao, noMeio]);
  const perto = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const py = ((e.clientY - r.top) / r.height) * H;
    let melhor: { c: string; d: number } | null = null;
    for (const p of pontos) {
      const d = Math.hypot(fx(p.x) - px, fy(p.y) - py);
      if (!melhor || d < melhor.d) melhor = { c: p.c.codigo, d };
    }
    return melhor && melhor.d < 22 ? melhor.c : null;
  };
  const ativo = sobre ?? (destaque || null);
  const pa = pontos.find((p) => p.c.codigo === ativo);
  const fmtX = (v: number) => valorComUnidade(v, IX.unidade, IX.casas);
  const fmtY = (v: number) => valorComUnidade(v, IY.unidade, IY.casas);
  const fmtZ = (v: number) => valorComUnidade(v, IZ.unidade, IZ.casas);
  const ordenados = [...pontos].sort((a, b) => (a.c.codigo === ativo ? 1 : b.c.codigo === ativo ? -1 : 0));
  return (
    <section className="atlas" aria-labelledby="atlas-cruzar">
      {ideias.length > 0 && <p className="atlas-ideias" data-sem-imagem><span>Exemplos</span>{ideias.map(([n, a, b, c]) => <button key={n} type="button" aria-pressed={ix === a && iy === b} onClick={() => { setIx(a); setIy(b); setIz(c); }}>{n}</button>)}</p>}
      <TituloSeccao id="atlas-cruzar">{IX.nome} e {minuscula(IY.nome)}{juntos === null ? "" : juntos >= 0.6 ? ": relação positiva forte" : juntos >= 0.3 ? ": relação positiva moderada" : juntos <= -0.6 ? ": relação negativa forte" : juntos <= -0.3 ? ": relação negativa moderada" : ": sem relação clara"}
        <Info sobre="este gráfico"><Ler>Cada ponto é um concelho. Quanto mais à direita, maior o valor do primeiro indicador; quanto mais acima, maior o valor do segundo. Se os pontos sobem da esquerda para a direita, os dois indicadores aumentam em conjunto. Se descem, um diminui quando o outro aumenta. Se estão dispersos, não há relação. As linhas a tracejado marcam o valor mediano de cada indicador.</Ler>O título resume a relação entre a ordem dos concelhos nos dois indicadores (correlação de Spearman). Positiva: os concelhos com valores altos num indicador tendem a ter valores altos no outro. Negativa: tendem a ter valores baixos no outro. Forte significa poucas exceções; moderada, muitas. Uma relação entre dois indicadores não significa que um seja a causa do outro.</Info></TituloSeccao>
      <div className="atlas-modo" data-sem-imagem><Seletor legenda="Desenho" valor={tres ? "3" : "2"} onMudar={(v) => { setTres(v === "3"); setSobre(null); }} opcoes={[{ valor: "2", rotulo: "Dois indicadores" }, { valor: "3", rotulo: "Três, em 3D" }]} /></div>
      <div className={`atlas-escolhas${tres ? " tres" : ""}`} data-sem-imagem>
        <ListaPendente rotulo="Eixo horizontal" opcoes={opcoes} valor={ix} onMudar={setIx} procurar />
        <button type="button" className="atlas-trocar" onClick={() => { setIx(iy); setIy(ix); }} aria-label="Trocar os eixos"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2.500 6h12M11 2.500 14.500 6 11 9.500M15.500 12h-12M7 8.500 3.500 12 7 15.500" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
        <ListaPendente rotulo={tres ? "Eixo da profundidade" : "Eixo vertical"} opcoes={opcoes} valor={iy} onMudar={setIy} procurar />
        {tres && <ListaPendente rotulo="Eixo da altura" opcoes={opcoes} valor={iz} onMudar={setIz} procurar />}
      </div>
      {tres && (pontos3.length > 0 ? <Nuvem3D key={`${ix}${iy}${iz}`} pontos={pontos3} eixos={[{ nome: IX.nome, formatar: curto }, { nome: IY.nome, formatar: curto }, { nome: IZ.nome, formatar: fmtZ }]} ativo={ativo} aoAtivar={setSobre} aoTocar={setDestaque} rotulo={`Concelhos por ${IX.nome}, ${IY.nome} e ${IZ.nome} (na altura)`} /> : <div className="c3d" />)}
      {tres && <p className="atlas-eixos3"><span>Primeiro eixo da base: <b>{IX.nome}</b></span><span>Segundo eixo da base: <b>{IY.nome}</b></span><span>Altura: <b>{IZ.nome}</b></span></p>}
      <div ref={caixa} className="atlas-grafico" hidden={tres}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Concelhos por ${IX.nome} (horizontal) e ${IY.nome} (vertical)`}
          onPointerMove={(e) => setSobre(perto(e))}
          onPointerLeave={() => setSobre(null)}
          onPointerDown={(e) => { const c = perto(e); if (c) setDestaque(c); }}
        >
          {marcasY.map((v) => (
            <g key={`y${v}`}>
              <line className="atlas-grelha" x1={M.e} x2={W - M.d} y1={fy(v)} y2={fy(v)} />
              <text className="atlas-eixo" x={M.e - 8} y={fy(v) + 4} textAnchor="end">{curto(v)}</text>
            </g>
          ))}
          {marcasX.map((v) => (
            <g key={`x${v}`}>
              <line className="atlas-grelha" x1={fx(v)} x2={fx(v)} y1={M.c} y2={H - M.b} />
              <text className="atlas-eixo" x={fx(v)} y={H - M.b + 18} textAnchor="middle">{curto(v)}</text>
            </g>
          ))}
          {noMeio && <g className="atlas-meio"><line x1={fx(noMeio[0])} x2={fx(noMeio[0])} y1={M.c} y2={H - M.b} /><line x1={M.e} x2={W - M.d} y1={fy(noMeio[1])} y2={fy(noMeio[1])} /></g>}
          {ordenados.map((p) => {
            const a = p.c.codigo === ativo, fora = !!regiao && regiaoDe(p.c.codigo) !== regiao;
            return (
              <circle
                key={p.c.codigo}
                className={`atlas-ponto${a ? " ativo" : fora ? " fora" : regiao ? " acesa" : ""}`}
                style={{ transform: `translate(${fx(p.x).toFixed(1)}px, ${fy(p.y).toFixed(1)}px)` }}
                r={a ? 8 : W < 560 ? 4 : 5.4}
              />
            );
          })}
          {nomes.filter((n) => n.c !== ativo && !(pa && Math.abs(n.y - 4 - fy(pa.y)) < 16 && Math.abs((n.e + n.d) / 2 - fx(pa.x)) < 110)).map((n) => <text key={`n${n.c}`} className="atlas-nome" x={n.x.toFixed(1)} y={n.y.toFixed(1)} textAnchor={n.fim ? "end" : "start"}>{n.nome}</text>)}
          {pa && <text className="atlas-nome ativo" x={(fx(pa.x) + (fx(pa.x) > W * 0.7 ? -13 : 13)).toFixed(1)} y={(fy(pa.y) + 4).toFixed(1)} textAnchor={fx(pa.x) > W * 0.7 ? "end" : "start"}>{pa.c.nome}</text>}
        </svg>
        <p className="atlas-rotulo-x">{IX.nome}{sx ? `, ${periodoLongo(sx.periodo, IX.frequencia)}` : ""}{IX.unidade ? ` (${IX.unidade})` : ""}</p>
        <p className="atlas-rotulo-y">{IY.nome}{sy ? `, ${periodoLongo(sy.periodo, IY.frequencia)}` : ""}{IY.unidade ? ` (${IY.unidade})` : ""}</p>
      </div>
      <div className="atlas-quadro" aria-live="polite">
        {pa ? (
          <p>
            <b>{pa.c.nome}</b>{REGIOES[pa.c.distrito] ? ` (${REGIOES[pa.c.distrito]})` : ""}: {minuscula(IX.nome)} <b>{fmtX(pa.x)}</b>; {minuscula(IY.nome)} <b>{fmtY(pa.y)}</b>{tres && sz?.valores[pa.c.codigo] !== undefined ? <>; {minuscula(IZ.nome)} <b>{fmtZ(sz.valores[pa.c.codigo])}</b></> : null}.{" "}
            <Link href={`/concelhos/${pa.c.slug}`}>Abrir o concelho</Link>
          </p>
        ) : <p className="atlas-ajuda">{sx && sy ? `${tres ? pontos3.length : pontos.length} concelhos com ${tres ? "os três" : "os dois"} valores. Passe o rato ou toque num ponto${tres ? "; arraste para rodar" : ""}.` : "A carregar os valores…"}</p>}
      </div>
      <p className="atlas-regioes" data-sem-imagem role="group" aria-label="Destacar uma região">{NUTS2.map(([c, n]) => <button key={c} type="button" aria-pressed={regiao === c} onClick={() => setRegiao(regiao === c ? "" : c)}>{n}</button>)}</p>
      <div className="atlas-opcoes" data-sem-imagem>
        <ListaPendente rotulo="Destacar" opcoes={concelhos.map((c) => ({ valor: c.codigo, rotulo: c.nome }))} valor={destaque} onMudar={setDestaque} procurar vazio="um concelho" />
        {!tres && podeLog && <label className="atlas-log"><input type="checkbox" checked={usarLog} onChange={(e) => setLog(e.target.checked)} />Escala logarítmica</label>}
      </div>
      <p className="ranking-nota">
        Fonte: INE e as outras fontes de cada indicador (<Link href={IX.href}>{IX.nome}</Link>; <Link href={IY.href}>{IY.nome}</Link>{tres && <>; <Link href={IZ.href}>{IZ.nome}</Link></>}). Cada indicador
        no período mais recente com valores para quase todos os concelhos; os períodos podem ser diferentes.
      </p>
    </section>
  );
}
