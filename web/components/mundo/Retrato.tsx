"use client";

/**
 * O retrato de Portugal no mundo: uma faixa por indicador, com um ponto por país (um enxame: os pontos
 * com valores parecidos empilham-se), Portugal em destaque, os países de língua portuguesa noutra cor e
 * as marcas da União Europeia e do mundo. À direita fica sempre o melhor (nos indicadores sem melhor
 * nem pior, o valor mais alto). Os pontos chegam em onda quando a faixa entra no ecrã; passar o rato
 * num país mostra-o em todas as faixas, com a bandeira; as faixas podem ordenar-se pelo lugar de
 * Portugal. Carregar numa faixa escolhe o indicador (e o país) para o resto da página.
 */
import { enderecoBandeira } from "@/lib/bandeirasImagem";
import { memo, useEffect, useMemo, useRef, useState } from "react";

import type { IndicadorLeve } from "@/lib/mundoComum";
import { CPLP, TEMAS_MUNDO } from "@/lib/mundoComum";

import { Bandeira } from "./Bandeira";
import { nome, ordenar, valorCurto, valorTxt } from "./comum";
import { useContagem, useFlip, usePerto, useVisivel } from "./movimento";

const ALTURA = 46;
const MARGEM = 10;
const LUSOFONOS = new Set(CPLP);

interface Ponto { pais: string; valor: number; ano: string; x: number; y: number; fora: boolean }

/** A posição de 0 (pior ou mais baixo) a 1 (melhor ou mais alto), com os extremos (2 % de cada lado) encostados às pontas. */
function escala(i: IndicadorLeve) {
  const log = i.escala === "log";
  const t = (v: number) => (log ? Math.log10(Math.max(v, 1e-6)) : v);
  const vs = i.pontos.map((p) => t(p[1])).sort((a, b) => a - b);
  const q = (f: number) => vs[Math.min(vs.length - 1, Math.max(0, Math.round(f * (vs.length - 1))))];
  let lo = q(0.02), hi = q(0.98);
  const pt = i.pontos.find((p) => p[0] === "PT");
  if (pt) { lo = Math.min(lo, t(pt[1])); hi = Math.max(hi, t(pt[1])); }
  if (hi === lo) hi = lo + 1;
  return (v: number) => {
    const u = (t(v) - lo) / (hi - lo);
    const c = Math.min(1, Math.max(0, u));
    return { u: i.polaridade === "menos_melhor" ? 1 - c : c, fora: u < 0 || u > 1 };
  };
}

/** Empilha os pontos: cada um fica na altura livre mais perto do centro (de cima e de baixo, à vez). */
function enxame(xs: { x: number }[], r: number, meia: number): number[] {
  const ordem = xs.map((p, k) => [p.x, k] as [number, number]).sort((a, b) => a[0] - b[0]);
  const y = new Array<number>(xs.length).fill(0);
  const postos: { x: number; y: number }[] = [];
  const d = 2 * r + 0.6, passo = r * 1.15;
  const d2 = d * d;
  let inicio = 0;
  for (const [x, k] of ordem) {
    while (inicio < postos.length && postos[inicio].x < x - d) inicio++;
    // Sem cópias nem listas novas a cada tentativa: esta conta corre para cada país de cada faixa
    let escolhido = 0, melhor = Infinity;
    for (let n = 0; n < 40; n++) {
      const off = n === 0 ? 0 : (n % 2 ? 1 : -1) * Math.ceil(n / 2) * passo;
      if (Math.abs(off) > meia) break;
      let choques = 0;
      for (let j = inicio; j < postos.length && choques < melhor; j++) {
        const p = postos[j];
        if ((p.x - x) ** 2 + (p.y - off) ** 2 < d2) choques++;
      }
      if (choques === 0) { escolhido = off; melhor = 0; break; }
      if (choques < melhor) { melhor = choques; escolhido = off; }
    }
    y[k] = escolhido;
    postos.push({ x, y: escolhido });
  }
  return y;
}

/**
 * Os pontos dos países (não mudam quando o rato passa, por isso não se redesenham). Chegam todos de uma
 * vez, numa varredura da esquerda para a direita feita na faixa inteira (mundo.css): animar cada ponto
 * (são mais de 2 000 na página) obrigava o navegador a recalcular o estilo de todos a cada imagem.
 */
const Pontos = memo(function Pontos({ pontos, r }: { pontos: Ponto[]; r: number }) {
  return (
    <g className="mn-r-pontos">
      {pontos.map((p) => (
        <circle
          key={p.pais}
          cx={p.x}
          cy={p.y}
          r={LUSOFONOS.has(p.pais) ? r + 0.9 : r}
          className={LUSOFONOS.has(p.pais) ? "mn-r-lus" : "mn-r-pais"}
          data-fora={p.fora || undefined}
        />
      ))}
    </g>
  );
});

function Faixa({ i, largura, ativa, onEscolher, realce, onRealce }: {
  i: IndicadorLeve; largura: number; ativa: boolean; onEscolher: (pais?: string) => void; realce: string | null; onRealce: (p: string | null) => void;
}) {
  const [linha, visivel] = useVisivel<HTMLDivElement>();
  // As contas do enxame e os ~200 pontos só se fazem quando a faixa se aproxima do ecrã (antes estão invisíveis)
  const perto = usePerto(linha);
  const [sobre, setSobre] = useState<Ponto | null>(null);
  const r = largura < 420 ? 1.9 : 2.5;
  const pontos = useMemo(() => {
    if (!perto) return { outros: [] as Ponto[], pt: undefined, ue: null, mundo: null, porPais: new Map<string, Ponto>() };
    const f = escala(i);
    const util = largura - 2 * MARGEM;
    const base = i.pontos.map(([pais, valor, ano]) => { const s = f(valor); return { pais, valor, ano, x: MARGEM + s.u * util, y: 0, fora: s.fora }; });
    const outros = base.filter((p) => p.pais !== "PT");
    const ys = enxame(outros, r, ALTURA / 2 - r - 2);
    outros.forEach((p, k) => { p.y = ALTURA / 2 + ys[k]; });
    const pt = base.find((p) => p.pais === "PT");
    if (pt) pt.y = ALTURA / 2;
    // A União Europeia e o mundo só aparecem quando caem dentro da escala (na população, por exemplo, ficam de fora)
    const marca = (v: [number, string] | null) => { if (!v) return null; const s = f(v[0]); return s.fora ? null : MARGEM + s.u * util; };
    return { outros, pt, ue: marca(i.ue), mundo: marca(i.mundo), porPais: new Map(base.map((p) => [p.pais, p])) };
  }, [i, largura, r, perto]);
  const ord = useMemo(() => ordenar(i, i.pontos), [i]);
  const lugares = useMemo(() => new Map(ord.map((o) => [o.pais, o.lugar])), [ord]);
  const ptOrd = ord.find((o) => o.pais === "PT");
  const contado = useContagem(ptOrd?.valor ?? 0, i.id, visivel, 1100);

  const procurar = (e: React.PointerEvent<HTMLDivElement>) => {
    const caixa = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - caixa.left, y = e.clientY - caixa.top;
    let melhor: Ponto | null = null, dist = 144;
    for (const p of [...pontos.outros, ...(pontos.pt ? [pontos.pt] : [])]) {
      const d2 = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d2 < dist) { dist = d2; melhor = p; }
    }
    if (melhor?.pais !== sobre?.pais) {
      setSobre(melhor);
      onRealce(melhor && melhor.pais !== "PT" ? melhor.pais : null);
    }
  };
  const juntas = pontos.ue !== null && pontos.mundo !== null && Math.abs(pontos.ue - pontos.mundo) < 34;
  // O país que o rato aponta noutra faixa aparece também nesta, com a bandeira
  const eco = realce && !sobre ? pontos.porPais.get(realce) : null;
  const posicao = ptOrd && i.polaridade !== "neutra" && ord.length > 1 ? 1 - (ptOrd.lugar - 1) / (ord.length - 1) : null;

  return (
    <div className="mn-r-linha" data-flip={i.id} data-ativa={ativa || undefined} data-visivel={visivel || undefined} ref={linha}>
      <button type="button" className="mn-r-nome" onClick={() => onEscolher()} aria-pressed={ativa}>
        <span>{i.nome}</span>
        <small>{i.unidade}</small>
      </button>
      <div
        className="mn-r-faixa"
        onPointerMove={procurar}
        onPointerLeave={() => { setSobre(null); onRealce(null); }}
        onClick={() => onEscolher(sobre && sobre.pais !== "PT" ? sobre.pais : undefined)}
      >
        <svg width={largura} height={ALTURA} role="img" aria-label={`${i.nome}: ${i.pontos.length} países${ptOrd ? `; Portugal em ${ptOrd.lugar}.º lugar` : ""}`}>
          <line x1={MARGEM} x2={largura - MARGEM} y1={ALTURA / 2} y2={ALTURA / 2} className="mn-r-eixo" />
          {pontos.mundo !== null && <line x1={pontos.mundo} x2={pontos.mundo} y1={7} y2={ALTURA - 3} className="mn-r-ref mn-r-ref-mundo" />}
          {pontos.ue !== null && <line x1={pontos.ue} x2={pontos.ue} y1={7} y2={ALTURA - 3} className="mn-r-ref mn-r-ref-ue" />}
          <Pontos pontos={pontos.outros} r={r} />
          {pontos.pt && (
            <g className="mn-r-pt-g" style={{ "--atraso": `${((pontos.pt.x / largura) * 0.6 + 0.25).toFixed(3)}s` } as React.CSSProperties}>
              <circle cx={pontos.pt.x} cy={pontos.pt.y} r={largura < 420 ? 5 : 6.5} className="mn-r-pt-onda" />
              <circle cx={pontos.pt.x} cy={pontos.pt.y} r={largura < 420 ? 5 : 6.5} className="mn-r-pt" />
            </g>
          )}
          {eco && (
            <g className="mn-r-eco">
              <circle cx={eco.x} cy={eco.y} r={r + 3.5} />
              <image href={enderecoBandeira(eco.pais)} x={eco.x - 8} y={eco.y < ALTURA / 2 ? eco.y + 6 : eco.y - 18} width={16} height={12} preserveAspectRatio="xMidYMid slice" />
            </g>
          )}
          {sobre && <circle cx={sobre.x} cy={sobre.y} r={sobre.pais === "PT" ? 9 : r + 3.5} className="mn-r-sobre" />}
        </svg>
        <span className="mn-r-refs" aria-hidden="true">
          {juntas ? (
            <i style={{ left: (pontos.ue! + pontos.mundo!) / 2 }}>UE e mundo</i>
          ) : (
            <>
              {pontos.ue !== null && <i style={{ left: pontos.ue }}>UE</i>}
              {pontos.mundo !== null && <i style={{ left: pontos.mundo }}>Mundo</i>}
            </>
          )}
        </span>
        {sobre && (
          <span className="mn-r-dica" style={{ left: sobre.x, translate: `${(-100 * sobre.x) / largura}% 0`, maxWidth: largura }} role="status">
            <Bandeira pais={sobre.pais} largura={18} />
            <strong>{nome(sobre.pais)}</strong>
            <span>{valorTxt(sobre.valor, i)}{sobre.ano !== i.ano ? ` (${sobre.ano})` : ""}</span>
            <em>{lugares.get(sobre.pais)}.º</em>
          </span>
        )}
      </div>
      <div className="mn-r-pt-valor">
        {ptOrd && (
          <>
            <strong>{valorCurto(contado, i)}</strong>
            <small>{ptOrd.lugar}.º de {ord.length}</small>
            {posicao !== null && <span className="mn-r-posicao" aria-hidden="true"><i style={{ width: visivel ? `${Math.max(4, posicao * 100)}%` : 0 }} /></span>}
          </>
        )}
      </div>
    </div>
  );
}

export function Retrato({ indicadores, ativo, onEscolher }: { indicadores: IndicadorLeve[]; ativo: string; onEscolher: (id: string, pais?: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(0);
  const [ordem, setOrdem] = useState<"tema" | "lugar">("tema");
  const [realce, setRealce] = useState<string | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => { const f = el.querySelector<HTMLElement>(".mn-r-faixa"); if (f) setLargura(Math.round(f.clientWidth)); };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useFlip(lista, `${ordem}-${largura > 0}`);

  // Os grupos de faixas: por tema, ou do melhor para o pior lugar de Portugal (os indicadores sem melhor nem pior no fim)
  const grupos = useMemo(() => {
    if (ordem === "tema") return TEMAS_MUNDO.map((t) => ({ id: t.id, nome: t.nome, itens: indicadores.filter((i) => i.tema === t.id) })).filter((g) => g.itens.length);
    const lugar = (i: IndicadorLeve) => {
      const o = ordenar(i, i.pontos);
      const pt = o.find((x) => x.pais === "PT");
      return pt && o.length > 1 ? (pt.lugar - 1) / (o.length - 1) : 1;
    };
    const comSentido = indicadores.filter((i) => i.polaridade !== "neutra").map((i) => ({ i, f: lugar(i) })).sort((a, b) => a.f - b.f).map((x) => x.i);
    return [
      { id: "com", nome: "Da melhor para a pior posição de Portugal", itens: comSentido },
      { id: "sem", nome: "Sem classificação", itens: indicadores.filter((i) => i.polaridade === "neutra") },
    ].filter((g) => g.itens.length);
  }, [indicadores, ordem]);

  return (
    <div className="mn-retrato" ref={ref}>
      <div className="mn-r-topo">
        <ul className="mn-r-legenda" aria-label="Legenda">
          <li><i className="mn-r-chave-pt" />Portugal</li>
          <li>
            <i className="mn-r-chave-lus" />Países de língua portuguesa
            <span className="mn-r-cplp" aria-hidden="true">{CPLP.filter((p) => p !== "PT").map((p) => <Bandeira key={p} pais={p} largura={16} />)}</span>
          </li>
          <li><i className="mn-r-chave-pais" />Outros países</li>
          <li><i className="mn-r-chave-ue" />União Europeia</li>
          <li><i className="mn-r-chave-mundo" />Mundo</li>
          <li className="mn-r-sentido">À direita, o melhor; nos indicadores sem classificação, o valor mais alto.</li>
        </ul>
        <div className="mn-modo mn-r-ordem" role="group" aria-label="Ordenar as faixas">
          <button type="button" aria-pressed={ordem === "tema"} onClick={() => setOrdem("tema")}>Por tema</button>
          <button type="button" aria-pressed={ordem === "lugar"} onClick={() => setOrdem("lugar")}>Por posição de Portugal</button>
        </div>
      </div>
      <div className="mn-r-lista" ref={lista}>
        {grupos.flatMap((g) => [
          <h3 key={`g-${g.id}`} className="mn-r-tema-nome" data-flip={`g-${g.id}`}>{g.nome}</h3>,
          ...g.itens.map((i) => (
            largura > 0
              ? <Faixa key={i.id} i={i} largura={largura} ativa={i.id === ativo} onEscolher={(p) => onEscolher(i.id, p)} realce={realce} onRealce={setRealce} />
              : <div key={i.id} className="mn-r-linha" data-flip={i.id}><span className="mn-r-nome"><span>{i.nome}</span><small>{i.unidade}</small></span><div className="mn-r-faixa" style={{ height: ALTURA }} /><div className="mn-r-pt-valor" /></div>
          )),
        ])}
      </div>
    </div>
  );
}
