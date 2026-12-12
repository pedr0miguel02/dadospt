"use client";

/**
 * Valores por distrito e pelas duas regiões autónomas, num mapa com uma escala de azuis, com o
 * ano à escolha (ver MapaTerritorio). Os dados vêm do INE: publicados por distrito ou somados a
 * partir dos concelhos (agregação exata, conferida com o total publicado; ver pipeline/distritos.py).
 */
import type { PorDistritoDados } from "@/lib/dados";
import { FORMAS_DISTRITOS, REGIOES_MAPA, VISTA_CONTINENTE, VISTA_PAIS } from "@/lib/mapaDistritos";
import type { Geometria } from "@/lib/mapaTerritorio";
import { emPeriodo } from "@/lib/periodos";

import { MapaTerritorio } from "./MapaTerritorio";

export function PorDistrito({ dados, nome }: { dados: PorDistritoDados; nome: string }) {
  const continente = dados.ambito === "continente";
  const freq = dados.frequencia ?? "anual";
  const soma = dados.metodo === "soma_concelhos";
  const valores: Record<string, Record<string, number>> = {};
  for (const p of dados.periodos) {
    valores[p] = {};
    for (const d of dados.distritos) if (d.valores[p] !== undefined) valores[p][d.codigo] = d.valores[p];
  }
  const geometria: Geometria = {
    formas: [...FORMAS_DISTRITOS, ...(continente ? [] : REGIOES_MAPA)],
    caixas: continente ? [] : REGIOES_MAPA.map((r) => ({ codigo: r.codigo, nomeCurto: r.nomeCurto, caixa: r.caixa, rotulo: r.rotulo })),
    vista: continente ? VISTA_CONTINENTE : VISTA_PAIS,
  };
  return (
    <MapaTerritorio
      nome={nome}
      nivel="distrito"
      geometria={geometria}
      dados={{ periodos: dados.periodos, frequencia: freq, unidade: dados.unidade, casas: dados.casas, continente, valores, total: dados.total, fonte: dados.fonte, url: dados.url }}
      textos={{
        porNivel: "por distrito",
        ficheiro: "distritos",
        todos: continente ? "todos os distritos" : "todos os distritos e regiões",
        descricao: continente
          ? "Os 18 distritos do continente."
          : "Os 18 distritos do continente e as regiões autónomas dos Açores e da Madeira.",
        rotuloTotal: (p) => `Total ${emPeriodo(p, freq)}`,
        nota: soma
          ? `Cada distrito é a soma dos valores que o INE publica para os seus concelhos, calculada pelo Lusómetro; a soma dos distritos confere com o total ${continente ? "do continente" : "nacional"} publicado.`
          : undefined,
        fonteImagem: `Fonte: INE${soma ? ", somado por concelho pelo Lusómetro" : ""}.`,
      }}
    />
  );
}
