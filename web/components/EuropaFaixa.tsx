"use client";

/**
 * Portugal entre os países da União Europeia, como na página Europa: os países ordenados pelo
 * valor, cada um com a bandeira, a barra e o valor; Portugal a azul e a média europeia a
 * tracejado. O nome de cada Estado-membro leva à página desse país.
 */
import { useEffect, useRef, useState } from "react";

import Link from "@/components/Ligacao";
import { arredondar, partesDoValor } from "@/lib/formato";
import { paisPorCodigo } from "@/lib/paisesUE";

import type { IndicadorEuropeu } from "@/lib/dados";
import { valorComUnidade } from "@/lib/formato";
import { desenharRanking } from "@/lib/imagemRanking";
import { emPeriodo } from "@/lib/periodos";
import { minuscula, semJuntor } from "@/lib/texto";
import type { FiltrosIndicador } from "@/lib/filtrosTipos";

import { EuropaFiltros } from "./porDentro/EuropaFiltros";
import { Partilhar } from "./Partilhar";
import { Bandeira } from "./RankingEuropa";

const ALTURA = 32;

/**
 * A comparação que se mostra acompanha a vista escolhida no gráfico do topo (ex.: no PIB per
 * capita, «Em € PPC» mostra o ordenamento nessa medida). Se a vista não tem
 * comparação europeia, fica a do gráfico principal.
 */
export function EuropaFaixa({ todos, filtros = null, soNestaPagina = false }: {
  todos: IndicadorEuropeu[];
  /** As categorias que o Eurostat publica para este indicador: a comparação passa a poder fazer-se em cada uma. */
  filtros?: FiltrosIndicador | null;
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
  if (filtros?.origem.tipo === "eurostat" && ind.vista === 0 && ind.ambito === "UE") {
    return <EuropaFiltros key="filtros" base={ind} dados={filtros}>{(i, escolha, endereco) => <FaixaDeUm ind={i} escolha={escolha} endereco={endereco} />}</EuropaFiltros>;
  }
  return <FaixaDeUm key={ind.vista} ind={ind} aqui={soNestaPagina} />;
}

function FaixaDeUm({ ind, aqui = false, escolha = null, endereco = "" }: {
  ind: IndicadorEuropeu; aqui?: boolean;
  /** A categoria escolhida nos filtros («Menos de 1000 kWh por ano») e o que juntar ao endereço da partilha. */
  escolha?: string | null; endereco?: string;
}) {
  // As barras crescem quando a lista aparece no ecrã (uma vez)
  const lista = useRef<HTMLOListElement>(null);
  const [visivel, setVisivel] = useState(false);
  useEffect(() => {
    const el = lista.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisivel(true); io.disconnect(); } }, { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const paises = ind.paises.filter((p) => !/^(EU|EA)/.test(p.codigo));
  // Média de referência: a da UE ou, nas comparações só da Zona Euro, a da Zona Euro
  const ue = ind.referencia;
  const daMedia = ind.ambito === "UE" ? "média da União Europeia" : "média da Zona Euro";
  const pt = paises.find((p) => p.codigo === "PT");
  if (!pt || paises.length < 10) return null;

  const arred = (v: number) => arredondar(v, ind.casas);
  const lugar = 1 + paises.filter((p) => arred(p.valor) > arred(pt.valor)).length;
  const fmt = (v: number) => valorComUnidade(v, ind.unidade, ind.casas);
  const posicao =
    lugar === 1 ? "o valor mais alto" : lugar === paises.length ? "o valor mais baixo" : `o ${lugar}.º valor mais alto`;
  const face = ue ? (arred(pt.valor) > arred(ue.valor) ? "acima da" : arred(pt.valor) < arred(ue.valor) ? "abaixo da" : "igual à") : null;

  // As linhas: os países e a média, do valor mais alto para o mais baixo
  const linhas = [...paises, ...(ue ? [{ ...ue, nome: ind.ambito === "UE" ? "Média da UE" : "Zona Euro" }] : [])].sort((a, b) => b.valor - a.valor);
  const vals = linhas.map((p) => p.valor);
  const lo = Math.min(0, ...vals);
  const hi = Math.max(0, ...vals);
  const escala = (v: number) => ((v - lo) / (hi - lo || 1)) * 100;
  const zero = escala(0);
  const unidade = ind.unidade.replace(/^euros\b/, "€").replace(/^./, (c) => c.toUpperCase());

  const frase = `${emPeriodo(ind.periodo, ind.freq).replace(/^./, (c) => c.toUpperCase())}${escolha ? ` (${minuscula(escolha)})` : ""}, Portugal registou ${fmt(pt.valor)}, ${posicao} entre ${paises.length} países${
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
      <div className="ranking-colunas" aria-hidden="true">
        <span>Estado-{"\u2060"}membro</span>
        <span className="ranking-colunas-unidade">{unidade}</span>
      </div>
      <ol ref={lista} className={`ranking-barras ranking-compacto${visivel ? " visivel" : ""}`} style={{ height: linhas.length * ALTURA }} aria-label={`Ordenação: ${ind.nome}, em ${ind.unidade}`}>
        {linhas.map((p, k) => {
          const media = /^(EU|EA)/.test(p.codigo);
          const x0 = Math.min(zero, escala(p.valor));
          const w = Math.abs(escala(p.valor) - zero);
          const pais = paisPorCodigo(p.codigo);
          return (
            <li key={p.codigo} className={`ranking-linha${p.codigo === "PT" ? " pt" : ""}${media ? " media" : ""}`} style={{ transform: `translateY(${k * ALTURA}px)`, height: ALTURA, "--k": k } as React.CSSProperties}>
              <span className="ranking-nome"><Bandeira codigo={p.codigo} />{pais ? <Link className="ranking-pais" href={`/europa/${pais.slug}`}>{p.nome}</Link> : p.nome}</span>
              <span className="ranking-trilho">
                <span className="ranking-barra" style={{ left: `${x0}%`, width: `${Math.max(w, 0.4)}%`, transformOrigin: p.valor < 0 ? "right" : "left" }} />
                {lo < 0 && <span className="ranking-zero" style={{ left: `${zero}%` }} />}
              </span>
              <span className="ranking-valor">{partesDoValor(p.valor, ind.unidade, ind.casas).numero}<span className="sr-only"> {ind.unidade}</span></span>
            </li>
          );
        })}
      </ol>
      <div className="europa-ligacao">
        <span />
        <Partilhar
          ligacao={() => (aqui ? `${window.location.href.split("#")[0]}#europa` : `${window.location.origin}/indicadores/${ind.slug}${ind.vista ? `?vista=${ind.vista}` : endereco ? `?${endereco}` : ""}#europa`)}
          imagem={imagem}
          nomeFicheiro={() => `lusometro-europa-${ind.slug}-${ind.periodo.replace(/[^0-9a-z]+/gi, "-").toLowerCase()}.png`}
          titulo={`${semJuntor(ind.nome)}${escolha ? ` (${minuscula(escolha)})` : ""}: Portugal e os outros países`}
        />
      </div>
    </div>
  );
}
