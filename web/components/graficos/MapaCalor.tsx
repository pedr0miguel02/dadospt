"use client";

/**
 * Mapa de calor: uma linha por parte e uma coluna por ano; quanto mais escuro o quadrado, maior o peso (ou o valor) dessa
 * parte nesse ano. Mostra de uma vez quando é que cada coisa pesou mais. Passar por um quadrado diz o valor; o ano
 * escolhido fica marcado na coluna.
 */
import { useState } from "react";

import "./graficos.css";

export interface LinhaCalor { chave: string; nome: string; valores: (number | null)[] }

export function MapaCalor({ colunas, linhas, limites, textoClasses, ler, atual, aoMudar, rotulo, fim, tituloFim, classe: tom = "", dica, passo: passoDado, curto = (c) => c.slice(2) }: {
  colunas: string[];
  linhas: LinhaCalor[];
  /** Os limites entre as classes de cor, por ordem (cinco limites dão seis classes; a primeira é «nada»). */
  limites: number[];
  /** O que diz a legenda em cada ponta. */
  textoClasses: [string, string];
  /** O texto do quadro para uma célula. */
  ler: (linha: LinhaCalor, k: number) => string;
  atual: number;
  aoMudar: (k: number) => void;
  rotulo: string;
  /** O que se escreve à direita de cada linha, no ano escolhido. */
  fim?: (linha: LinhaCalor, k: number) => string;
  tituloFim?: string;
  /** Outra escala de cor (ex.: "mc-chuva"). */
  classe?: string;
  /** O que o quadro diz antes de se passar por um quadrado. */
  dica?: React.ReactNode;
  /** De quantas em quantas colunas se escreve o rótulo, e como (por omissão, os dois últimos algarismos do ano). */
  passo?: number;
  curto?: (coluna: string) => string;
}) {
  const [ativa, setAtiva] = useState<number | null>(null);
  const classe = (v: number | null) => (v === null ? "x" : limites.filter((l) => v > l).length);
  const mostrada = ativa !== null ? linhas[ativa] : null;
  const passo = passoDado ?? (colunas.length > 14 ? 4 : 2);
  const n = colunas.length;
  return (
    <div className={`mc ${tom}`.trim()} onPointerLeave={() => setAtiva(null)}>
      <p className="mc-quadro" aria-live="polite" data-sem-imagem={!mostrada && dica ? "" : undefined}>
        {mostrada ? <><b>{mostrada.nome}</b><span>{ler(mostrada, atual)}</span></> : dica ?? <span>Passe o rato ou toque num quadrado para ver o valor. Está assinalado o ano de <b>{colunas[atual]}</b>.</span>}
      </p>
      <div className="mc-grelha" role="group" aria-label={rotulo}>
        <div className="mc-linha mc-topo" aria-hidden="true">
          <span />
          <span className="mc-celulas" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
            {colunas.map((c, k) => <span key={c} className={k === atual ? "ativo" : undefined}>{(n - 1 - k) % passo === 0 || k === atual ? <i>{curto(c)}</i> : null}</span>)}
          </span>
          <span className="mc-fim">{tituloFim ?? colunas[atual]}</span>
        </div>
        {linhas.map((l, i) => (
          <div
            key={l.chave}
            className={`mc-linha${i === ativa ? " ativa" : ""}`}
            role="slider"
            tabIndex={0}
            aria-label={`${l.nome}. Use as setas para mudar de ano.`}
            aria-valuemin={0}
            aria-valuemax={n - 1}
            aria-valuenow={atual}
            aria-valuetext={ler(l, atual)}
            onFocus={() => setAtiva(i)}
            onKeyDown={(e) => {
              const passoK = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
              if (passoK) { e.preventDefault(); aoMudar(Math.max(0, Math.min(n - 1, atual + passoK))); }
            }}
          >
            <span className="mc-nome">{l.nome}</span>
            <span
              className="mc-celulas"
              style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
              onPointerMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setAtiva(i);
                aoMudar(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n))));
              }}
            >
              {l.valores.map((v, k) => <span key={colunas[k]} className={`mc-c mc-${classe(v)}${k === atual ? " ativo" : ""}`} />)}
            </span>
            <span className="mc-fim">{fim?.(l, atual)}</span>
          </div>
        ))}
      </div>
      <p className="mc-legenda"><span>{textoClasses[0]}</span>{[0, 1, 2, 3, 4, 5].slice(0, limites.length + 1).map((c) => <i key={c} className={`mc-${c}`} />)}<span>{textoClasses[1]}</span></p>
    </div>
  );
}
