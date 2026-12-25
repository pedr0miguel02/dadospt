"use client";

/**
 * O concelho escolhido na página da Segurança Social: uma ficha por medida, com o valor, a evolução (o concelho a cheio e o país a
 * tracejado) e o lugar entre todos os concelhos; por baixo, os 308 concelhos em duas medidas à escolha. O concelho fica na morada (?c=slug).
 */
import { useEffect, useMemo, useState } from "react";

import { EscolherPais, type OpcaoPais } from "@/components/EscolherPais";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { numero } from "@/lib/formato";
import type { EvolucaoSS, IndicadorSS } from "@/lib/segurancaSocial";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";

export interface ConcelhoSS { codigo: string; nome: string; slug: string; distrito: string }
const CAIXA = { placeholder: "Escreva ou escolha um concelho", abrir: "Abrir a lista de concelhos", fechar: "Fechar a lista de concelhos", vazio: "Nenhum concelho com esse nome." };

function Evolucao({ d, codigo, taxa, casas }: { d: EvolucaoSS; codigo: string; taxa: boolean; casas: number }) {
  const [sobre, setSobre] = useState<number | null>(null), [caixa, W] = useLargura<HTMLDivElement>(320), H = 104, meu = codigo ? d.v[codigo] ?? [] : d.t, pais = codigo && taxa ? d.t : [], todos = [...meu, ...pais].filter((x): x is number => x !== null);
  const lo = Math.min(...todos), hi = Math.max(...todos), base = Math.max(0, lo - (hi - lo || hi || 1) * 0.35), alvo = [...meu, ...pais].map((v) => (v === null ? H - 8 : H - 8 - ((v - base) / (hi - base || 1)) * (H - 22))), ys = useAnimadoLista(alvo, 600), n = d.p.length, X = (i: number) => 6 + (i / Math.max(1, n - 1)) * (W - 12);
  const traco = (l: (number | null)[], de: number) => { let nova = true; return l.map((v, i) => { if (v === null) { nova = true; return ""; } const s = `${nova ? "M" : "L"}${X(i).toFixed(1)} ${(ys[de + i] ?? alvo[de + i]).toFixed(1)}`; nova = false; return s; }).join(""); }, k = sobre ?? n - 1;
  if (!todos.length) return <div className="ss-evolucao" />;
  return (
    <div className="ss-evolucao" ref={caixa}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" onPointerLeave={() => setSobre(null)} onPointerMove={(e) => { const b = e.currentTarget.getBoundingClientRect(); setSobre(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - b.left - 6) / (b.width - 12)) * (n - 1))))); }}>
        {pais.length > 0 && <path className="pais" d={traco(pais, meu.length)} />}<path className="meu" d={traco(meu, 0)} />
        {sobre !== null && <path className="guia" d={`M${X(k)} 0V${H}`} />}
        {meu[k] !== null && meu[k] !== undefined && <circle cx={X(k)} cy={ys[k] ?? alvo[k]} r={5} />}
      </svg>
      <p><span>{sobre === null ? `desde ${d.p[0]}` : <><b>{meu[k] === null || meu[k] === undefined ? "sem valor" : numero(meu[k] as number, casas)}</b> em {d.p[k]}{pais[k] !== undefined && pais[k] !== null ? `, país ${numero(pais[k] as number, casas)}` : ""}</>}</span>{sobre === null && <span>{d.p[n - 1]}</span>}</p>
    </div>
  );
}

/** Um traço por concelho; o escolhido a cheio. Nos números de pessoas, a escala é logarítmica (vão de dezenas a dezenas de milhares). */
function Fita({ i, codigo }: { i: IndicadorSS; codigo: string }) {
  const M = 6, W = 420, vs = Object.values(i.valores).filter((v) => v > 0), f = (v: number) => (i.taxa ? v : Math.log10(Math.max(v, 1))), lo = Math.min(...vs.map(f)), hi = Math.max(...vs.map(f)), x = (v: number) => +(M + ((f(v) - lo) / (hi - lo || 1)) * (W - 2 * M)).toFixed(1), meu = codigo ? i.valores[codigo] : i.taxa ? i.total ?? undefined : undefined;
  return <svg className="ss-fita" viewBox={`0 0 ${W} 26`} preserveAspectRatio="none" aria-hidden="true"><path d={Object.values(i.valores).filter((v) => v > 0).map((v) => `M${x(v)} 5v16`).join("")} />{meu !== undefined && meu > 0 && <path className="meu" style={{ transform: `translateX(${x(meu)}px)` }} d="M0 0v26" />}</svg>;
}

function Dispersao({ taxas, concelhos, codigo, aoEscolher }: { taxas: IndicadorSS[]; concelhos: ConcelhoSS[]; codigo: string; aoEscolher: (slug: string) => void }) {
  const [a, setA] = useState(taxas[1]?.id ?? taxas[0].id), [b, setB] = useState(taxas[0].id), [caixa, W] = useLargura<HTMLDivElement>(1100), H = W < 560 ? 400 : 560, E = W < 560 ? 40 : 56, B = 40, ia = taxas.find((i) => i.id === a)!, ib = taxas.find((i) => i.id === b)!;
  // O RSI vai de 4 a 143 por mil: na escala logarítmica, os concelhos não ficam todos encostados ao mesmo canto
  const eixo = (i: IndicadorSS, de: number, ate: number) => { const v = Object.values(i.valores).filter((x) => x > 0), log = Math.max(...v) / Math.min(...v) > 12, f = (x: number) => (log ? Math.log(x) : x), lo = f(Math.min(...v)), hi = f(Math.max(...v)), folga = (hi - lo) * 0.05, pos = (x: number) => +(de + ((f(Math.max(x, 0.01)) - lo + folga) / (hi - lo + 2 * folga)) * (ate - de)).toFixed(1); let marcas: number[]; if (log) marcas = [5, 10, 20, 50, 100, 200].filter((x) => f(x) >= lo && f(x) <= hi); else { const p = 10 ** Math.floor(Math.log10((hi - lo) / 4)), passo = [1, 2, 5, 10].map((m) => m * p).find((m) => (hi - lo) / m <= (W < 560 ? 4 : 6))!; marcas = []; for (let x = Math.ceil(lo / passo) * passo; x <= hi; x += passo) marcas.push(x); } return { pos, marcas }; };
  const ex = eixo(ia, E, W - 10), ey = eixo(ib, H - B, 14), l = useMemo(() => concelhos.filter((c) => ia.valores[c.codigo] > 0 && ib.valores[c.codigo] > 0), [concelhos, ia, ib]), eu = l.find((c) => c.codigo === codigo), cx = eu ? ex.pos(ia.valores[eu.codigo]) : 0, cy = eu ? ey.pos(ib.valores[eu.codigo]) : 0;
  const px = ia.total !== null ? ex.pos(ia.total) : null, py = ib.total !== null ? ey.pos(ib.total) : null, medida = (i: IndicadorSS) => `${i.curto}, ${i.unidade}`;
  const escolha = (rotulo: string, v: string, mudar: (x: string) => void, outro: string, trocar: (x: string) => void) => <label><span>{rotulo}</span><select value={v} onChange={(e) => { if (e.target.value === outro) trocar(v); mudar(e.target.value); }}>{taxas.map((i) => <option key={i.id} value={i.id}>{i.curto}</option>)}</select></label>;
  return (
    <div className="ss-dispersao">
      <div className="ss-eixos" data-sem-imagem>{escolha("Na vertical", b, setB, a, setA)}{escolha("Na horizontal", a, setA, b, setB)}</div>
      <p className="ss-eixo-y">{medida(ib)}</p>
      <div ref={caixa}>
        <svg data-denso width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Os ${l.length} concelhos: ${ia.nome} e ${ib.nome}`}>
          {ey.marcas.map((m) => <g key={`y${m}`}><path className="grelha" d={`M${E} ${ey.pos(m)}H${W}`} /><text x={E - 8} y={ey.pos(m) + 4} textAnchor="end">{numero(m, 0)}</text></g>)}
          {ex.marcas.map((m) => <text key={`x${m}`} x={ex.pos(m)} y={H - B + 24} textAnchor="middle">{numero(m, 0)}</text>)}
          {px !== null && py !== null && <><path className="pais" d={`M${px} 10V${H - B}M${E} ${py}H${W}`} /></>}
          {l.map((c) => c !== eu && <circle key={c.codigo} r={W < 560 ? 4.5 : 6.5} style={{ transform: `translate(${ex.pos(ia.valores[c.codigo])}px, ${ey.pos(ib.valores[c.codigo])}px)` }} data-dica={`${c.nome}\n${ia.curto}: ${numero(ia.valores[c.codigo], ia.casas)}\n${ib.curto}: ${numero(ib.valores[c.codigo], ib.casas)}`} onClick={() => aoEscolher(c.slug)} />)}
          {eu && <g className="eu" style={{ transform: `translate(${cx}px, ${cy}px)` }}><circle r={W < 560 ? 9 : 12} /><text x={cx > W * 0.7 ? -18 : 18} y={5} textAnchor={cx > W * 0.7 ? "end" : "start"}>{eu.nome}</text></g>}
        </svg>
      </div>
      <p className="ss-eixo-x"><span>{medida(ia)}</span><span className="ss-legenda-pais"><i />Valor do país</span></p>
    </div>
  );
}

export function SegurancaConcelho({ indicadores, concelhos }: { indicadores: IndicadorSS[]; concelhos: ConcelhoSS[] }) {
  const [slug, setSlug] = useState(""), [dados, setDados] = useState<Record<string, EvolucaoSS> | null>(null), [pronto, setPronto] = useState(false);
  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get("c"); if (s && concelhos.some((c) => c.slug === s)) setSlug(s); setPronto(true);
    let vivo = true; fetch("/dados/seguranca.json").then((r) => r.json()).then((d) => { if (vivo) setDados(d); }).catch(() => {}); return () => { vivo = false; };
  }, [concelhos]);
  useEffect(() => {
    if (!pronto) return;
    const q = new URLSearchParams(window.location.search); if (slug) q.set("c", slug); else q.delete("c");
    const nova = `${window.location.pathname}${q.toString() ? `?${q}` : ""}`; if (nova !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, "", nova);
  }, [slug, pronto]);
  const opcoes: OpcaoPais[] = useMemo(() => concelhos.map((c) => ({ valor: c.slug, rotulo: c.nome, grupo: c.distrito })), [concelhos]), c = concelhos.find((x) => x.slug === slug), codigo = c?.codigo ?? "", taxas = indicadores.filter((i) => i.taxa);
  const lugares = useMemo(() => indicadores.map((i) => { const v = Object.values(i.valores); return (x: number) => ({ p: 1 + v.filter((y) => y > x).length, de: v.length }); }), [indicadores]);
  const sorte = () => setSlug((s) => { const l = concelhos.filter((x) => x.slug !== s); return l[Math.floor(Math.random() * l.length)].slug; });
  return (
    <>
      <section aria-labelledby="ss-o-seu" className="ss-seccao">
        <TituloSeccao id="ss-o-seu">{c ? c.nome : "No país e no seu concelho"}<Info sobre="as fichas"><Ler>Cada quadro é uma prestação. A linha é o país, ano a ano. A régua por baixo tem um traço por concelho, do valor mais baixo ao mais alto, com o seu a vermelho.</Ler>A linha cheia é o {c ? "concelho" : "país"}{c ? " e a tracejada é o país" : ""}. Em baixo, cada traço é um dos 308 concelhos, do valor mais baixo ao mais alto; nos números de pessoas, que dependem sobretudo do tamanho de cada concelho, a escala é logarítmica.</Info></TituloSeccao>
        <div className="ss-escolha" data-sem-imagem>
          <EscolherPais opcoes={opcoes} valor={slug} onEscolher={setSlug} rotulo="Concelho" textos={CAIXA} classe="escolher-coluna" />
          <button type="button" className="chip" onClick={sorte}>Um à sorte</button>
          {c && <><button type="button" className="chip" onClick={() => setSlug("")}>Ver o país</button><Link href={`/concelhos/${c.slug}`}>Página do concelho</Link></>}
        </div>
        <ul className="ss-fichas">
          {indicadores.map((i, j) => {
            const v = c ? i.valores[c.codigo] : i.total ?? undefined, l = c && v !== undefined ? lugares[j](v) : null, d = dados?.[i.id];
            return (
              <li key={i.id} className="ss-ficha">
                <h3><Link href={`/indicadores/${i.slug}`}>{i.curto}</Link></h3>
                <p className="ss-ficha-valor">{v !== undefined ? <><strong><Rolo texto={numero(v, i.casas)} sempre /></strong><span>{i.unidade}</span></> : <span>Sem valor</span>}</p>
                {d ? <Evolucao d={d} codigo={codigo} taxa={i.taxa} casas={i.casas} /> : <div className="ss-evolucao" />}
                <Fita i={i} codigo={codigo} />
                <p className="ss-ficha-pe">{l ? <span>{l.p === 1 ? "O valor mais alto" : l.p === l.de ? "O valor mais baixo" : `${l.p}.º mais alto`} dos {l.de} concelhos</span> : <span>Os {Object.keys(i.valores).length} concelhos, do mais baixo ao mais alto</span>}</p>
              </li>
            );
          })}
        </ul>
      </section>
      <section aria-labelledby="ss-cruzar" className="ss-seccao">
        <TituloSeccao id="ss-cruzar">Os 308 concelhos em duas medidas<Info sobre="o gráfico"><Ler>Cada ponto é um concelho: para a direita, valor mais alto numa medida; para cima, mais alto na outra. As linhas a tracejado são o valor do país. Quem está acima e à direita das duas tem mais das duas coisas. Troque as medidas nas caixas.</Ler>Cada ponto é um concelho, no lugar dos seus dois valores. Clique num ponto para o ver nas fichas. O rendimento social de inserção está em escala logarítmica, porque vai de 4 a mais de 140 pessoas por mil. Dois valores altos no mesmo concelho não querem dizer que um cause o outro.</Info></TituloSeccao>
        <Dispersao taxas={taxas} concelhos={concelhos} codigo={codigo} aoEscolher={setSlug} />
      </section>
    </>
  );
}
