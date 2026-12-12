"use client";

/**
 * Portugal entre os países da União Europeia, num só eixo: cada ponto é um país,
 * Portugal a azul e a média da UE marcada. Feito em HTML (e não em SVG) para que
 * os nomes mantenham o tamanho de letra em qualquer ecrã. Os valores de todos os
 * países, ordenados, abrem-se na própria página (igual em todos os indicadores).
 *
 * Ao passar o rato (ou o dedo) sobre o eixo, realça-se o país mais próximo e uma
 * caixa mostra o nome e o valor; com o teclado, as setas percorrem os países.
 */
import { useEffect, useRef, useState } from "react";

import type { IndicadorEuropeu } from "@/lib/dados";
import { valorComUnidade } from "@/lib/formato";
import { desenharRanking } from "@/lib/imagemRanking";
import { emPeriodo } from "@/lib/periodos";
import { minuscula, semJuntor } from "@/lib/texto";

import { Partilhar } from "./Partilhar";

interface Ponto { codigo: string; nome: string; valor: number; x: number }

/**
 * A comparação que se mostra acompanha a vista escolhida no gráfico do topo (ex.: no PIB per
 * capita, «Em € PPC» mostra o ordenamento nessa medida). Se a vista não tem
 * comparação europeia, fica a do gráfico principal.
 */
export function EuropaFaixa({ todos, soNestaPagina = false }: {
  todos: IndicadorEuropeu[];
  /** Indicador sem lugar na página da Europa (ex.: os do Eurostat sem página própria): a lista
   *  ordenada fica aqui e a partilha leva a esta página. */
  soNestaPagina?: boolean;
}) {
  const [vista, setVista] = useState(0);
  useEffect(() => {
    const v = Number(new URLSearchParams(window.location.search).get("vista") ?? 0);
    if (Number.isFinite(v)) setVista(v);
    const mudou = (e: Event) => setVista((e as CustomEvent<number>).detail);
    window.addEventListener("lusometro:vista", mudou);
    return () => window.removeEventListener("lusometro:vista", mudou);
  }, []);
  const ind = todos.find((i) => i.vista === vista) ?? todos[0];
  return <FaixaDeUm key={ind.vista} ind={ind} aqui={soNestaPagina} />;
}

function FaixaDeUm({ ind, aqui = false }: { ind: IndicadorEuropeu; aqui?: boolean }) {
  const eixo = useRef<HTMLDivElement>(null);
  const [ativo, setAtivo] = useState<string | null>(null);

  const paises = ind.paises.filter((p) => !/^(EU|EA)/.test(p.codigo));
  // Média de referência: a da UE ou, nas comparações só da Zona Euro, a da Zona Euro
  const ue = ind.referencia;
  const daMedia = ind.ambito === "UE" ? "média da União Europeia" : "média da Zona Euro";
  const dosPaises = ind.ambito === "UE" ? "países da União Europeia" : "países da Zona Euro";
  const pt = paises.find((p) => p.codigo === "PT");
  const vals = paises.map((p) => p.valor).concat(ue ? [ue.valor] : []);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const x = (v: number) => Math.round(((v - lo) / (hi - lo || 1)) * 1000) / 10;

  // Todos os pontos do eixo, da esquerda para a direita (para o rato e o teclado)
  const pontos: Ponto[] = [...paises, ...(ue ? [{ ...ue, nome: daMedia.replace(/^./, (c) => c.toUpperCase()) }] : [])]
    .map((p) => ({ codigo: p.codigo, nome: p.nome, valor: p.valor, x: x(p.valor) }))
    .sort((a, b) => a.x - b.x || (a.codigo === "PT" ? 1 : 0) - (b.codigo === "PT" ? 1 : 0));

  if (!pt || paises.length < 10) return null;

  const arred = (v: number) => Number(v.toFixed(ind.casas));
  const lugar = 1 + paises.filter((p) => arred(p.valor) > arred(pt.valor)).length;
  const fmt = (v: number) => valorComUnidade(v, ind.unidade, ind.casas);
  const max = paises.reduce((a, b) => (b.valor > a.valor ? b : a));
  const min = paises.reduce((a, b) => (b.valor < a.valor ? b : a));
  const posicao =
    lugar === 1 ? "o valor mais alto" : lugar === paises.length ? "o valor mais baixo" : `o ${lugar}.º valor mais alto`;
  const face = ue ? (arred(pt.valor) > arred(ue.valor) ? "acima da" : arred(pt.valor) < arred(ue.valor) ? "abaixo da" : "igual à") : null;
  const xpt = x(pt.valor);
  const lado = xpt < 12 ? "inicio" : xpt > 88 ? "fim" : "meio";

  const realce = pontos.find((p) => p.codigo === ativo) ?? null;
  const lugarDe = (p: Ponto) => 1 + paises.filter((q) => arred(q.valor) > arred(p.valor)).length;

  // O país mais próximo do ponteiro, em percentagem da largura do eixo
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

  const frase = `${emPeriodo(ind.periodo, ind.freq).replace(/^./, (c) => c.toUpperCase())}, Portugal registou ${fmt(pt.valor)}, ${posicao} entre ${paises.length} países${
    face && ue ? `, ${face} ${daMedia} (${fmt(ue.valor)})` : ""}.`;
  // A imagem leva todos os países ordenados, como a página Europa.
  const imagem = () => desenharRanking({
    titulo: semJuntor(ind.nome),
    subtitulo: semJuntor(frase),
    destaque: ind.medida ? `O que mede: ${minuscula(semJuntor(ind.medida))}.` : null,
    paises: ind.paises,
    unidade: ind.unidade,
    casas: ind.casas,
    colunaValor: (ind.unidade.replace(/^euros\b/, "€")).replace(/^./, (c) => c.toUpperCase()),
    fonte: `Fonte: ${ind.fonte}.`,
    endereco: window.location.host,
  });

  return (
    <div className="europa-faixa">
      <p className="europa-frase">{frase}</p>
      {ind.ptHarmonizado && (
        <p className="europa-nota">
          Para comparar, usa-se a série harmonizada do Eurostat, calculada com o mesmo método em todos os países; o valor de
          Portugal pode diferir do indicador nacional apresentado no topo da página.
        </p>
      )}
      <div
        ref={eixo}
        className="europa-eixo"
        role="group"
        tabIndex={0}
        aria-label={`${ind.nome}: Portugal entre os ${dosPaises}, de ${fmt(min.valor)} (${min.nome}) a ${fmt(max.valor)} (${max.nome}). Use as setas para percorrer os países.`}
        data-ativo={realce ? "" : undefined}
        onPointerMove={(e) => maisProximo(e.clientX)}
        onPointerDown={(e) => maisProximo(e.clientX)}
        onPointerLeave={(e) => { if (e.pointerType === "mouse") setAtivo(null); }}
        onKeyDown={teclas}
        onFocus={() => setAtivo((a) => a ?? "PT")}
        onBlur={() => setAtivo(null)}
      >
        <span className="europa-linha" aria-hidden="true" />
        {paises.filter((p) => p.codigo !== "PT").map((p) => (
          <span key={p.codigo} className={`europa-pais${ativo === p.codigo ? " ativo" : ""}`} style={{ left: `${x(p.valor)}%` }} />
        ))}
        {ue && (
          <span className={`europa-media${ativo === ue.codigo ? " ativo" : ""}`} style={{ left: `${x(ue.valor)}%` }}>
            <span className="europa-losango" />
            <span className="europa-media-rotulo">{ind.ambito === "UE" ? "UE" : "Zona Euro"}</span>
          </span>
        )}
        <span className={`europa-pt${ativo === "PT" ? " ativo" : ""}`} style={{ left: `${xpt}%` }}>
          <span className={`europa-pt-rotulo ${lado}`}>Portugal</span>
        </span>
        {xpt - x(min.valor) > 22 && <span className="europa-extremo inicio">{min.nome}</span>}
        {x(max.valor) - xpt > 22 && <span className="europa-extremo fim">{max.nome}</span>}
        {realce && (
          <div
            className={`dica europa-dica${realce.x < 18 ? " inicio" : realce.x > 82 ? " fim" : ""}`}
            style={{ left: `${realce.x}%` }}
            aria-hidden="true"
          >
            <p className="dica-periodo">{realce.nome}</p>
            <p className="dica-linha">
              <strong>{fmt(realce.valor)}</strong>
              {realce.codigo !== ue?.codigo && <span>{lugarDe(realce)}.º de {paises.length}</span>}
            </p>
          </div>
        )}
      </div>
      <p className="sr-only" aria-live="polite">{realce ? `${realce.nome}: ${fmt(realce.valor)}` : ""}</p>
      <details className="europa-lista">
          <summary>Ver todos os países ordenados</summary>
          <ol>
            {[...ind.paises].sort((a, b) => b.valor - a.valor).map((p) => (
              <li key={p.codigo} className={p.codigo === "PT" ? "pt" : /^(EU|EA)/.test(p.codigo) ? "media" : undefined}>
                <span>{p.nome}</span>
                <span className="europa-lista-valor">{fmt(p.valor)}</span>
              </li>
            ))}
          </ol>
      </details>
      <div className="europa-ligacao">
        <span />
        <Partilhar
          ligacao={() => (aqui ? `${window.location.href.split("#")[0]}#europa` : `${window.location.origin}/indicadores/${ind.slug}${ind.vista ? `?vista=${ind.vista}` : ""}#europa`)}
          imagem={imagem}
          nomeFicheiro={() => `lusometro-europa-${ind.slug}-${ind.periodo.replace(/[^0-9a-z]+/gi, "-").toLowerCase()}.png`}
          titulo={`${semJuntor(ind.nome)}: Portugal e os outros países`}
        />
      </div>
    </div>
  );
}
