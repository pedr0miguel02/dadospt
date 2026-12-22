"use client";

/**
 * Valores por concelho ou por região NUTS (secções «Por concelho» e «Por região»), tal como o INE
 * os publica (ver pipeline/mapas.py). Os desenhos dos 308 concelhos e das regiões só se carregam
 * no navegador, depois de a página abrir.
 */
import { useEffect, useState } from "react";

import type { MapaDados } from "@/lib/dados";
import { geometria as carregar, type Geometria } from "@/lib/mapaTerritorio";
import { emPeriodo } from "@/lib/periodos";

import { MapaTerritorio } from "./MapaTerritorio";

const TEXTOS = {
  concelho: { porNivel: "por concelho", ficheiro: "concelhos", todos: "todos os concelhos" },
  nuts3: { porNivel: "por sub-região (NUTS III)", ficheiro: "nuts3", todos: "todas as sub-regiões" },
  nuts2: { porNivel: "por região (NUTS II)", ficheiro: "nuts2", todos: "todas as regiões" },
} as const;

export function PorTerritorio({ dados, nome }: { dados: MapaDados; nome: string }) {
  const continente = dados.ambito === "continente";
  const [geo, setGeo] = useState<Geometria | null>(null);
  useEffect(() => {
    let vivo = true;
    carregar(dados.nivel, dados.versao, continente).then((g) => { if (vivo) setGeo(g); });
    return () => { vivo = false; };
  }, [dados.nivel, dados.versao, continente]);
  const t = TEXTOS[dados.nivel];
  const n = Object.keys(dados.valores[dados.periodos[dados.periodos.length - 1]] ?? {}).length;
  const descricao = dados.nivel === "concelho"
    ? (continente ? "Concelhos do continente." : "Concelhos de Portugal.")
    : dados.nivel === "nuts3"
      ? `As ${n} sub-regiões NUTS III${dados.versao === "2013" ? " (divisão de 2013)" : ""}.`
      : `As ${n} regiões NUTS II${dados.versao === "2013" ? " (divisão de 2013)" : ""}.`;
  const medida = dados.nome ?? nome;
  return (
    <>
      {dados.nome && (
        <p className="por-territorio-medida">
          {/* Sem repetir a unidade quando o nome já a diz (ex.: "Dormidas por 100 habitantes") */}
          {dados.unidade && !dados.nome.toLowerCase().includes(dados.unidade.toLowerCase()) && !(/^por /.test(dados.unidade) && / por (mil|cem|\d)/.test(dados.nome)) ? `${dados.nome}, ${/^por /.test(dados.unidade) ? "" : "em "}${dados.unidade}.` : `${dados.nome}.`}
        </p>
      )}
      <MapaTerritorio
        nome={medida}
        nivel={dados.nivel}
        geometria={geo}
        dados={{ periodos: dados.periodos, frequencia: dados.frequencia, unidade: dados.unidade, casas: dados.casas, continente, valores: dados.valores, total: dados.total, fonte: dados.fonte, url: dados.url }}
        textos={{
          ...t,
          descricao,
          rotuloTotal: (p) => `${continente ? "Valor do continente" : "Valor nacional"} ${emPeriodo(p, dados.frequencia)}`,
          fonteImagem: "Fonte: INE.",
        }}
      />
    </>
  );
}
