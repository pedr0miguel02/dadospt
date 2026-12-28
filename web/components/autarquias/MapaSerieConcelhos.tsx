"use client";

/**
 * Um mapa dos 308 concelhos com o período à escolha, para os valores das câmaras municipais
 * (prazo médio de pagamentos ou dívida total). Os desenhos só se carregam no navegador.
 */
import { useEffect, useState } from "react";

import { MapaTerritorio } from "@/components/MapaTerritorio";
import { classesMapa, type ClasseMapa } from "@/lib/escalaMapa";
import { geometria as carregar, type Geometria } from "@/lib/mapaTerritorio";
import type { Frequencia } from "@/lib/tipos";

/** Classes fixas do prazo médio de pagamentos, iguais em todos os trimestres. */
const LIMITES_PMP = [15, 30, 60, 90];
const ROTULOS_PMP = ["Menos de 15", "15 a 30", "30 a 60", "60 a 90", "90 ou mais"];
function escalaPmp(linhas: { codigo: string; valor: number }[]): { porCodigo: Map<string, number>; classes: ClasseMapa[] } {
  return {
    porCodigo: new Map(linhas.map((l) => [l.codigo, LIMITES_PMP.filter((x) => l.valor >= x).length])),
    classes: ROTULOS_PMP.map((rotulo, indice) => ({ indice, rotulo })),
  };
}

export function MapaSerieConcelhos({ nome, periodos, frequencia, valores, unidade, escala, fonte, url, descricao, casas = 0, periodo, onPeriodo, quadroExtra, semValor, idDistribuicao }: {
  nome: string;
  periodos: string[];
  frequencia: Frequencia;
  valores: Record<string, Record<string, number>>;
  unidade: string;
  escala: "pmp" | "quintis";
  fonte: string;
  url: string;
  descricao: string;
  casas?: number;
  /** O período escolhido de fora (a página mostra-o também noutros sítios). */
  periodo?: string;
  onPeriodo?: (p: string) => void;
  quadroExtra?: (codigo: string) => React.ReactNode;
  semValor?: string;
  idDistribuicao?: string;
}) {
  const [geo, setGeo] = useState<Geometria | null>(null);
  useEffect(() => {
    let vivo = true;
    carregar("concelho", null, false).then((g) => { if (vivo) setGeo(g); });
    return () => { vivo = false; };
  }, []);
  return (
    <MapaTerritorio
      nome={nome}
      nivel="concelho"
      geometria={geo}
      dados={{ periodos, frequencia, unidade, casas, continente: false, valores, total: {}, fonte, url }}
      escala={escala === "pmp" ? escalaPmp : classesMapa}
      periodo={periodo}
      onPeriodo={onPeriodo}
      quadroExtra={quadroExtra}
      idDistribuicao={idDistribuicao}
      textos={{
        porNivel: "por concelho",
        ficheiro: "concelhos",
        todos: "todas as câmaras",
        descricao,
        rotuloTotal: () => "",
        fonteImagem: `Fonte: ${fonte}.`,
        semValor,
      }}
    />
  );
}
