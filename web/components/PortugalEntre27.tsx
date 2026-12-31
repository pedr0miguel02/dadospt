"use client";

/**
 * Onde fica Portugal entre os Estados-membros da UE nos indicadores de um tema (na
 * página de cada tema). Cada linha é um eixo com um ponto por país (do valor
 * mais baixo, à esquerda, ao mais alto, à direita), Portugal a azul e a média da UE
 * marcada quando o Eurostat a publica. Os valores vêm tal como o Eurostat os publica;
 * a posição é só a ordem desses valores.
 *
 * Ao passar o rato (ou o dedo) sobre um eixo, uma caixa mostra o país mais próximo e o
 * seu valor; com o teclado, as setas percorrem os países.
 */
import Link from "@/components/Ligacao";
import { useEffect, useRef, useState } from "react";

import { arredondar, partesDoValor, valorComUnidade } from "@/lib/formato";
import { minuscula } from "@/lib/texto";
import { TituloSeccao } from "@/components/TituloSeccao";

/** Valor curto, para não repetir a unidade: "82,9 %", "1 234 €", "82,5". */
function curto(v: number, unidade: string, casas: number): string {
  const p = partesDoValor(v, unidade, casas);
  if (p.sufixo.startsWith("%")) return `${p.numero}\u00a0%`;
  if (p.sufixo.startsWith("€")) return `${p.numero} €`;
  return p.numero;
}

export interface PaisUE { codigo: string; nome: string; valor: number }

export interface LinhaUE {
  slug: string;
  nome: string;
  unidade: string;
  casas: number;
  /** "agosto de 2026", "2.º trimestre de 2026"... */
  periodo: string;
  /** Os Estados-membros com valor publicado, incluindo Portugal (código PT). */
  paises: PaisUE[];
  /** Média da União Europeia, quando o Eurostat a publica para o mesmo período. */
  ue: number | null;
  /** A que se refere a percentagem, quando a unidade é só «%». */
  medida: string | null;
}

interface Ponto extends PaisUE { x: number }

function Eixo({ l, r }: { l: LinhaUE; r: number }) {
  const eixo = useRef<HTMLDivElement>(null);
  const [ativo, setAtivo] = useState<string | null>(null);

  const vals = l.paises.map((p) => p.valor).concat(l.ue !== null ? [l.ue] : []);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const x = (v: number) => Math.round(((v - lo) / (hi - lo || 1)) * 1000) / 10;
  const fmt = (v: number) => valorComUnidade(v, l.unidade, l.casas);

  const pontos: Ponto[] = [...l.paises, ...(l.ue !== null ? [{ codigo: "UE", nome: "Média da União Europeia", valor: l.ue }] : [])]
    .map((p) => ({ ...p, x: x(p.valor) }))
    .sort((a, b) => a.x - b.x || (a.codigo === "PT" ? 1 : 0) - (b.codigo === "PT" ? 1 : 0));
  const pt = l.paises.find((p) => p.codigo === "PT")!;
  const outros = l.paises.filter((p) => p.codigo !== "PT");
  const min = l.paises.reduce((a, b) => (b.valor < a.valor ? b : a));
  const max = l.paises.reduce((a, b) => (b.valor > a.valor ? b : a));
  const realce = pontos.find((p) => p.codigo === ativo) ?? null;

  const maisProximo = (clientX: number) => {
    const caixa = eixo.current?.getBoundingClientRect();
    if (!caixa || !caixa.width) return;
    const px = ((clientX - caixa.left) / caixa.width) * 100;
    let melhor = pontos[0];
    for (const p of pontos) if (Math.abs(p.x - px) < Math.abs(melhor.x - px) || (p.x === melhor.x && p.codigo === "PT")) melhor = p;
    setAtivo(melhor.codigo);
  };

  const teclas = (e: React.KeyboardEvent) => {
    const i = pontos.findIndex((p) => p.codigo === (ativo ?? "PT"));
    if (e.key === "ArrowRight" || e.key === "ArrowUp") setAtivo(pontos[Math.min(pontos.length - 1, i + 1)].codigo);
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") setAtivo(pontos[Math.max(0, i - 1)].codigo);
    else if (e.key === "Home") setAtivo(pontos[0].codigo);
    else if (e.key === "End") setAtivo(pontos[pontos.length - 1].codigo);
    else if (e.key === "Escape") setAtivo(null);
    else return;
    e.preventDefault();
  };

  const arred = (v: number) => arredondar(v, l.casas);
  const lugarDe = (v: number) => 1 + l.paises.filter((q) => arred(q.valor) > arred(v)).length;

  return (
    <div
      ref={eixo}
      className="ue27-eixo"
      role="group"
      tabIndex={0}
      aria-label={`${l.nome}: de ${fmt(min.valor)} (${min.nome}) a ${fmt(max.valor)} (${max.nome}). Use as setas para percorrer os países.`}
      data-ativo={realce ? "" : undefined}
      style={{ "--r": r } as React.CSSProperties}
      onPointerMove={(e) => maisProximo(e.clientX)}
      onPointerDown={(e) => maisProximo(e.clientX)}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") setAtivo(null); }}
      onKeyDown={teclas}
      onFocus={() => setAtivo((a) => a ?? "PT")}
      onBlur={() => setAtivo(null)}
    >
      <span className="ue27-traco" aria-hidden="true" />
      {outros.map((p) => (
        <span
          key={p.codigo}
          className={`ue27-ponto${ativo === p.codigo ? " ativo" : ""}`}
          style={{ left: `${x(p.valor)}%`, "--x": x(p.valor) } as React.CSSProperties}
        />
      ))}
      {l.ue !== null && (
        <span className={`ue27-ue${ativo === "UE" ? " ativo" : ""}`} style={{ left: `${x(l.ue)}%`, "--x": x(l.ue) } as React.CSSProperties} />
      )}
      <span className={`ue27-pt${ativo === "PT" ? " ativo" : ""}`} style={{ left: `${x(pt.valor)}%` }} />
      {realce && (
        <div className={`dica ue27-dica${realce.x < 20 ? " inicio" : realce.x > 80 ? " fim" : ""}`} style={{ left: `${realce.x}%` }} aria-hidden="true">
          <p className="dica-periodo">{realce.nome}</p>
          <p className="dica-linha">
            <strong>{fmt(realce.valor)}</strong>
            {realce.codigo !== "UE" && <span>{lugarDe(realce.valor)}.º de {l.paises.length}</span>}
          </p>
        </div>
      )}
      <p className="sr-only" aria-live="polite">{realce ? `${realce.nome}: ${fmt(realce.valor)}` : ""}</p>
    </div>
  );
}

export function PortugalEntre27({ linhas, titulo = "Portugal entre os 27" }: { linhas: LinhaUE[]; titulo?: string }) {
  // Os pontos aparecem quando a secção entra no ecrã (e não ao abrir a página, fora da vista).
  const raiz = useRef<HTMLElement>(null);
  const [fase, setFase] = useState<"parado" | "espera" | "visivel">("parado");
  useEffect(() => {
    const el = raiz.current;
    if (!el || !("IntersectionObserver" in window)) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.85) return;
    setFase("espera");
    const obs = new IntersectionObserver((e) => {
      if (e.some((x) => x.isIntersecting)) { setFase("visivel"); obs.disconnect(); }
    }, { threshold: 0.15 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <figure ref={raiz} className="ue27" aria-labelledby="ue27-titulo" data-fase={fase}>
      <div className="ue27-cabeca">
        <TituloSeccao id="ue27-titulo" className="ue27-titulo" ler={<>Cada linha é um indicador e cada ponto é um país. Os valores vão do pior, à esquerda, para o melhor, à direita. O ponto azul é Portugal e a marca vertical é a média da União Europeia.</>}>{titulo}</TituloSeccao>
        <p className="ue27-legenda" aria-hidden="true">
          <span><i className="ue27-chave-pt" />Portugal</span>
          <span><i className="ue27-chave-ponto" />Outro Estado-{"\u2060"}membro</span>
          <span><i className="ue27-chave-ue" />Média da UE</span>
        </p>
      </div>
      <ol className="ue27-lista">
        {linhas.map((l, r) => {
          const pt = l.paises.find((p) => p.codigo === "PT")!;
          const arred = (v: number) => arredondar(v, l.casas);
          const lugar = 1 + l.paises.filter((q) => arred(q.valor) > arred(pt.valor)).length;
          return (
            <li key={l.slug} className="ue27-linha">
              <Link href={`/indicadores/${l.slug}#europa`} className="ue27-nome">{l.nome}</Link>
              <span className="ue27-lugar"><strong>{lugar}.º</strong> valor mais alto em {l.paises.length}</span>
              <Eixo l={l} r={r} />
              <span className="ue27-meta">
                Portugal: <strong>{valorComUnidade(pt.valor, l.unidade, l.casas)}</strong>.
                {l.ue !== null && <> Média da UE: {curto(l.ue, l.unidade, l.casas)}.</>}
                <span className="ue27-periodo"> {l.periodo}.</span>
              </span>
              {l.medida && <span className="ue27-medida">O que mede: {minuscula(l.medida)}.</span>}
            </li>
          );
        })}
      </ol>
      <figcaption className="ue27-nota">
        Em cada linha, os países vão do valor mais baixo, à esquerda, ao mais alto, à direita. Valores do Eurostat, calculados com o
        mesmo método em todos os países; podem diferir dos indicadores nacionais. <Link href="/europa">Comparar todos os países</Link>
      </figcaption>
    </figure>
  );
}
