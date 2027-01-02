/**
 * Condições de reutilização de cada fonte, mostradas na ficha técnica de cada indicador.
 *
 * Confirmadas em novembro de 2026 nas páginas de cada entidade (ver Fontes e metodologia,
 * capítulo "Licenças e reutilização"). Os dados de terceiros que uma entidade oficial volta a
 * publicar (ex.: a Euribor, no BCE) não ficam abrangidos pela reutilização livre dessa
 * entidade e têm uma nota própria.
 */

import { URL_SITE } from "./site";

export type Licenca = { texto: string; url: string | null };

const CC_BY = "https://creativecommons.org/licenses/by/4.0/deed.pt";
const SEBC = "https://www.ecb.europa.eu/stats/ecb_statistics/governance_and_quality_framework/html/usage_policy.en.html";

const POR_ENTIDADE: Record<string, Licenca> = {
  INE: { texto: "Creative Commons Atribuição 4.0 (CC BY 4.0)", url: CC_BY },
  Eurostat: { texto: "Reutilização livre com indicação da fonte (CC BY 4.0)", url: "https://ec.europa.eu/eurostat/help/copyright-notice" },
  "Comissão Europeia": { texto: "Reutilização livre com indicação da fonte (CC BY 4.0)", url: "https://eur-lex.europa.eu/eli/dec/2011/833/oj" },
  OCDE: { texto: "Creative Commons Atribuição 4.0 (CC BY 4.0)", url: CC_BY },
  "Banco Mundial": { texto: "Creative Commons Atribuição 4.0 (CC BY 4.0)", url: "https://www.worldbank.org/en/about/legal/terms-of-use-for-datasets" },
  BCE: { texto: "Reutilização livre com indicação da fonte e sem alteração dos dados", url: SEBC },
  "Banco de Portugal": { texto: "Reutilização livre com indicação da fonte e sem alteração dos dados", url: SEBC },
  SNS: { texto: "Dados abertos da Administração Pública, reutilizados com indicação da fonte (Lei n.º 26/2016)", url: null },
  IEFP: { texto: "Informação do setor público, reutilizada com indicação da fonte (Lei n.º 26/2016)", url: null },
  ENIPSSA: { texto: "Informação do setor público, reutilizada com indicação da fonte (Lei n.º 26/2016)", url: null },
};

/** Séries de terceiros publicadas por uma entidade oficial, com condições próprias. */
const POR_SERIE: { prefixo: string; licenca: Licenca }[] = [
  {
    prefixo: "zona-euro.juros.euribor",
    licenca: {
      texto: "Médias mensais publicadas pelo BCE, com dados fornecidos pela LSEG. O European Money Markets Institute (EMMI), que administra a Euribor, só permite o uso sem licença para fins não comerciais",
      url: "https://www.emmi-benchmarks.eu/benchmarks/euribor/",
    },
  },
];

/**
 * Para os motores de busca, que pedem sempre uma página com as condições de reutilização dos dados: quando a fonte não indica uma licença
 * própria, ou há várias, é o capítulo «Licenças e reutilização», que diz as condições de cada fonte.
 */
export const PAGINA_LICENCAS = `${URL_SITE}/fontes#licencas`;

export function licencaDe(id: string, entidade: string): Licenca | null {
  const serie = POR_SERIE.find((s) => id.startsWith(s.prefixo));
  if (serie) return serie.licenca;
  // "INE / DGPJ" e afins: dados de outras entidades difundidos pelo INE, nas condições do INE.
  const base = entidade.split("/")[0].trim();
  return POR_ENTIDADE[entidade] ?? POR_ENTIDADE[base] ?? null;
}
