/**
 * Tipos partilhados entre o servidor (compilação) e o browser.
 * Os dados chegam ao browser numa forma compacta: cada ponto é [período, valor, provisório].
 */

/** "letivo": ano letivo, guardado pelo ano em que acaba (2025 = ano letivo 2024/2025). */
export type Frequencia = "diaria" | "semanal" | "mensal" | "trimestral" | "semestral" | "anual" | "letivo";
export type TipoValor = "taxa" | "nivel" | "indice";
export type Polaridade = "mais_melhor" | "menos_melhor" | "alvo" | "neutra";
export type Agregacao = "media" | "fim" | "soma";
export type Comparacao = "periodo_anterior" | "ano_anterior";

/** [período, valor (null = a fonte não tem valor), provisório (1) ou não (0)] */
export type Ponto = [string, number | null, 0 | 1];

export interface Referencia {
  valor: number;
  rotulo: string;
}

/**
 * Como mostrar uma série numa frequência mais baixa do que a publicada (ver o campo
 * `frequencias` do catálogo): a série oficial dessa frequência, ou um método exato para
 * juntar os valores da própria série.
 */
export interface OutraFrequencia {
  /** Série oficial da fonte (já nessa frequência, ou mais alta, a juntar com `metodo`). */
  serie: SerieCliente | null;
  metodo: Agregacao | null;
  /** O que é cada valor nesta frequência (texto do catálogo da série oficial). */
  comoLer: string | null;
}

export interface FonteCliente {
  entidade: string;
  url: string | null;
  citacao: string | null;
  /** Ligação para o último valor desta série na fonte, já com os filtros certos. */
  urlValor?: string | null;
  /** Fator aplicado ao valor da fonte (ex.: 0.001 de milhões para mil milhões), para os valores lidos em tempo real. */
  escala?: number | null;
}

export interface SerieCliente {
  id: string;
  nome: string;
  rotulo: string;
  /** Nome da linha quando se compara com outras categorias do mesmo lugar (ex.: "Velhice" ao lado da "Saúde"). */
  rotuloCategoria?: string | null;
  unidade: string;
  casas: number;
  tipo: TipoValor;
  freq: Frequencia;
  agregacao: Agregacao | null;
  /** Exceções à agregação por frequência; `false`: não se mostra nessa frequência. */
  frequencias: Partial<Record<Frequencia, OutraFrequencia | false>>;
  ajustada: boolean;
  comparacao: Comparacao;
  polaridade: Polaridade;
  alvo: number | null;
  referencia: Referencia | null;
  fonte: FonteCliente;
  pontos: Ponto[];
  /** Períodos cujo valor a fonte marca como estimativa (só em médias europeias escolhidas no catálogo). */
  estimados?: string[];
  /** Períodos em que a fonte mudou o método (quebra de série): não se compara por cima deles. */
  quebras: string[];
  /** Como ler esta série, quando não é a principal da página (outras vistas). */
  comoLer?: string | null;
  /** Os valores são taxas de variação: a seta compara a taxa com a do período de comparação. */
  deTaxa: boolean;
  /** Numa taxa de variação, o período com que a própria taxa compara: "homologa" (o mesmo período do ano anterior). */
  taxaFace?: "homologa";
  /** Avaliar (melhorou/piorou) mesmo com quebra de série entre os dois valores. */
  avaliarQuebra: boolean;
}

export interface GrupoCliente {
  titulo: string;
  /** As séries do grupo são partes do total (origens, destinos, tipos de bens, setores): ao
   *  escolher uma, a linha do total sai do gráfico. */
  parteDoTotal?: boolean;
  series: SerieCliente[];
}

export interface VistaCliente {
  rotulo: string;
  serie: SerieCliente;
  grupos: GrupoCliente[];
}

export interface Evento {
  inicio: string; // AAAA-MM
  fim: string;    // AAAA-MM
  rotulo: string;
}
