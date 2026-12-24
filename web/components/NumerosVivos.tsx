"use client";

/**
 * O valor, a variação e o período de um indicador nas listas do site (páginas dos temas, todos os
 * indicadores, página inicial), em tempo real: aparecem os valores guardados e, quando a linha
 * entra no ecrã, pergunta-se à fonte se há um valor mais recente (ver lib/vivo.ts). Só estas
 * partes mudam; o resto da linha (nome, pequena linha da evolução) vem do servidor.
 *
 * Devolve vários elementos sem invólucro, porque cada um ocupa a sua área na grelha da linha.
 */
import { useEffect, useMemo, useRef, useState, ViewTransition } from "react";

import { partesDoValor, sufixoFluxo } from "@/lib/formato";
import { fraseDeContexto } from "@/lib/frases";
import { SETA, variacaoCurta } from "@/lib/ladrilho";
import { periodoCurto, periodoLongo } from "@/lib/periodos";
import { semJuntor } from "@/lib/texto";
import type { Ponto, SerieCliente } from "@/lib/tipos";
import { estadoDe, variacaoSerie, type Variacao as V } from "@/lib/variacao";
import { usarSerieViva } from "@/lib/vivo";

import { Rolo } from "./Rolo";
import { Variacao } from "./Variacao";

type Tipo = "resumo" | "cartao" | "ladrilho" | "momento";

interface Props {
  tipo: Tipo;
  slug: string;
  /** Os últimos valores da série (os suficientes para a variação). */
  serie: SerieCliente;
  ultimo: Ponto;
  variacao: V | null;
  /** Entidade da fonte (cartões e indicadores principais). */
  fonte?: string;
  morfar?: boolean;
  /** Ordem na página (o número dos indicadores principais roda com um pequeno atraso). */
  ordem?: number;
  /** A pequena linha da evolução, desenhada no servidor, no seu lugar entre as outras partes. */
  linha?: React.ReactNode;
}

function sufixoCartao(sufixo: string): string {
  const partes = sufixo.split(" ");
  const longa = partes.some((p) => semJuntor(p).length > 15);
  return longa && /^[%€]$/.test(partes[0]) ? partes[0] : sufixo;
}

/** Pergunta à fonte só quando o elemento aparece (ou está quase a aparecer) no ecrã. */
function usarVisivel<T extends Element>(): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [visivel, setVisivel] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || visivel) return;
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisivel(true); obs.disconnect(); } }, { rootMargin: "300px 0px" });
    obs.observe(el);
    return () => obs.disconnect();
  }, [visivel]);
  return [ref, visivel];
}

export function NumerosVivos({ tipo, slug, serie: guardada, ultimo: ultimoGuardado, variacao: variacaoGuardada, fonte, morfar = false, ordem = 0, linha = null }: Props) {
  const [ref, visivel] = usarVisivel<HTMLSpanElement>();
  const { serie, novos, revistos } = usarSerieViva(guardada, visivel);
  const mudou = novos > 0 || revistos > 0;
  const ultimo = useMemo(() => (mudou ? ([...serie.pontos].reverse().find((p) => p[1] !== null) ?? ultimoGuardado) : ultimoGuardado), [mudou, serie, ultimoGuardado]);
  const variacao = useMemo(() => (mudou ? variacaoSerie(serie) : variacaoGuardada), [mudou, serie, variacaoGuardada]);
  const freq = serie.freq;
  const v0 = partesDoValor(ultimo[1] as number, serie.unidade, serie.casas);
  const sufixo = sufixoFluxo(v0.sufixo, serie.agregacao, freq);
  const numero = <span className={tipo === "resumo" ? "resumo-numero" : undefined}>{v0.numero}</span>;
  const comMorfar = (n: React.ReactNode) => (morfar ? <ViewTransition name={`numero-${slug}`} share="morfar" default="none">{n}</ViewTransition> : n);

  if (tipo === "resumo") {
    return (
      <>
        <span className="resumo-valor" ref={ref}>
          {comMorfar(numero)}
          {sufixo && <span className="resumo-sufixo">{sufixoCartao(sufixo)}</span>}
        </span>
        <span className="resumo-variacao">{variacao && <Variacao v={variacao} freq={freq} unidade={serie.unidade} curta />}</span>
        {linha}
        <span className="resumo-periodo">{periodoCurto(ultimo[0], freq)}{ultimo[2] ? ", provisório" : ""}</span>
      </>
    );
  }
  if (tipo === "cartao") {
    return (
      <>
        <span className="cartao-valor" ref={ref}><strong>{v0.numero}</strong>{sufixo && <small>{sufixo}</small>}</span>
        <span className="cartao-var">{variacao && <Variacao v={variacao} freq={freq} unidade={serie.unidade} curta />}</span>
        {linha}
        {/* Sem a fonte: na lista Todos os indicadores, a fonte de cada um está na sua página. */}
        <span className="cartao-periodo">{periodoCurto(ultimo[0], freq)}{ultimo[2] ? ", provisório" : ""}</span>
      </>
    );
  }
  if (tipo === "ladrilho") {
    const e = estadoDe(variacao);
    return (
      <>
        <span className="ladrilho-valor" ref={ref}>
          {comMorfar(<span>{v0.numero}</span>)}
          {sufixo && <small>{sufixo}</small>}
        </span>
        {variacao && (variacao.quebra && variacao.juizo === null ? (
          <span className="ladrilho-var">quebra de série</span>
        ) : (
          <span className="ladrilho-var">
            <span aria-hidden="true">{SETA[variacao.direcao]}</span> {variacaoCurta({ variacao, unidade: serie.unidade })}
            <span className="sr-only">{e === "neutro" ? "" : `, ${e === "estavel" ? "estável" : e}`}</span>
            {variacao.quebra && <span className="ladrilho-quebra">mudança de método</span>}
          </span>
        ))}
      </>
    );
  }
  // Indicadores principais da página inicial
  const frase = fraseDeContexto(serie, variacao);
  return (
    <>
      <span className="momento-numero" ref={ref}>
        <span><Rolo texto={v0.numero} atraso={ordem * 90} /></span>
        {sufixo && <span className="momento-sufixo">{sufixo}</span>}
      </span>
      {variacao && <span className="momento-variacao"><Variacao v={variacao} freq={freq} unidade={serie.unidade} deTaxa={serie.deTaxa} /></span>}
      {frase && <span className="momento-frase">{frase}</span>}
      {linha}
      <span className="momento-meta">{periodoLongo(ultimo[0], freq).replace(/^./, (c) => c.toUpperCase())}{ultimo[2] ? ", provisório" : ""}. {fonte}.</span>
    </>
  );
}
