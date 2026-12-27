/**
 * As imagens para partilhar de cada página do site (botão «Partilhar» ao lado do caminho): o que
 * a imagem leva, descrito em dados simples (servem no servidor, que os prepara ao compilar, e no
 * navegador, que desenha a imagem só quando se carrega no botão, em lib/imagemPartilha.ts).
 *
 * Todas as imagens têm a mesma moldura das imagens dos indicadores: título, subtítulo, um painel
 * claro com o desenho, a fonte, a assinatura do Lusómetro e a conta do X (@lusometropt). O desenho
 * é de um dos tipos abaixo, ou vários, uns por baixo dos outros ("compor").
 */
import type { Frequencia, Ponto } from "./tipos";

/** Um número em destaque, com o nome, o período e, quando há, a variação e a linha dos últimos valores. */
export interface ItemNumero {
  rotulo: string;
  /** O número já escrito (ex.: "2,45"), com a unidade à parte. */
  valor: string;
  sufixo?: string;
  detalhe?: string;
  variacao?: { texto: string; sentido: "sobe" | "desce" | "igual"; juizo?: "melhorou" | "piorou" | "neutro" } | null;
  serie?: number[];
  /** Cor de destaque do número (ex.: a cor de um partido); por omissão, a tinta. */
  cor?: string;
}

/** Uma barra: o nome (com bandeira ou símbolos de partidos), o valor e o texto do valor. */
export interface ItemBarra {
  nome: string;
  valor: number;
  texto: string;
  /** Cor da barra (hexadecimal); por omissão, o azul do site. */
  cor?: string;
  /** Código do país (ISO ou Eurostat) para a bandeira. */
  pais?: string;
  /** Símbolos dos partidos (ficheiros em public/partidos), por ordem. */
  simbolos?: string[];
  realce?: boolean;
  /** Um traço de referência na barra (ex.: a média do mês). */
  referencia?: number;
  /** Texto pequeno a seguir ao nome. */
  detalhe?: string;
}

export interface PartidoHemiciclo { sigla: string; nome: string; lugares: number; cor: string; simbolos: string[] }

export interface ItemLista { titulo: string; texto?: string; etiqueta?: string; cor?: string }

export interface SerieLinha { rotulo: string; pontos: Ponto[]; freq: Frequencia; cor?: string; principal?: boolean }

export interface ParteResultado { rotulo: string; valor: number; texto: string; cor: string }

export interface PontoMapa { lat: number; lon: number; regiao: "continente" | "acores" | "madeira"; cor: string; r?: number }

export interface ComparacaoUltimo {
  rotulo: string;
  periodo: string;
  valor: string;
  /** "−0,34 p.p." (vazio numa quebra de série). */
  variacao: string;
  sentido: "sobe" | "desce" | "igual";
  /** "melhorou", "piorou", "estável", "quebra de série" ou nada. */
  juizo: string | null;
  tom: "melhorou" | "piorou" | "neutro";
}

export interface SegmentoFaixa { de: number; ate: number; cor: string; texto?: string }

/** Uma parte de um todo (o salário, o empréstimo, o custo do carro): o valor dá o tamanho, o texto é o que se escreve. */
export interface Fatia {
  rotulo: string; valor: number; texto: string; cor: string; detalhe?: string;
  /** O que se escreve dentro da barra, se couber (por omissão, o texto). */
  dentro?: string;
  /** O grupo da parte (ex.: "Trabalhador", "Estado"): as partes seguidas do mesmo grupo levam uma linha por cima. */
  grupo?: string;
}

/** Um número pequeno ao lado do número principal. */
export interface NumeroLado { rotulo: string; valor: string; sufixo?: string }

export type Visual =
  | { tipo: "numeros"; itens: ItemNumero[]; colunas?: number }
  | {
      tipo: "barras"; itens: ItemBarra[]; coluna?: string; referencia?: string; minimo?: number; maximo?: number;
      /** As cores das barras e o que significam, por cima das barras. */
      legenda?: { cor: string; rotulo: string }[];
      /** Com o eixo cortado (mínimo acima de zero), pontos em vez de barras: uma barra tem de começar no zero. */
      estilo?: "barras" | "pontos";
    }
  | { tipo: "hemiciclo"; total: number; partidos: PartidoHemiciclo[]; maioria?: number; legenda?: string }
  | { tipo: "mapa"; nivel: "distrito" | "concelho" | "nuts3" | "nuts2"; versao?: string | null; linhas: { codigo: string; nome: string; valor: number }[]; unidade: string; casas: number; coluna: string; continente?: boolean; semValor?: string }
  | { tipo: "localizador"; nivel: "distrito" | "concelho" | "nuts2" | "nuts3"; codigo: string; itens: ItemNumero[] }
  | { tipo: "pontos"; pontos: PontoMapa[]; legenda: { cor: string; rotulo: string }[]; lado?: ItemNumero[]; titulo?: string }
  | { tipo: "lista"; itens: ItemLista[]; colunas?: 1 | 2 }
  | { tipo: "linha"; series: SerieLinha[]; unidade: string; tituloEixo?: string; grafico?: "linhas" | "barras" | "area"; zero?: boolean }
  | { tipo: "resultado"; destaque?: { rotulo: string; valor: string; sufixo?: string }; titulo?: string; partes?: ParteResultado[]; linhas: { rotulo: string; valor: string }[] }
  | { tipo: "faixas"; inicio: number; fim: number; linhas: { rotulo: string; segmentos: SegmentoFaixa[] }[]; marcas?: number[] }
  /** Um mapa com linhas (lib/transportes.ts): os traçados vêm em «encoded polyline», nas unidades do mapa; à direita, os números. */
  | {
      tipo: "rotas"; largura: number; altura: number; terra: string[]; molduras: [number, number, number, number][];
      camadas: { cor: string; grossura: number; tracos: string[] }[]; avioes: [number, number, number][];
      numeros: { cor: string; valor: string; rotulo: string; forma: "linha" | "estrada" | "portagem" | "aviao" }[];
    }
  | {
      /** A caixa do último valor de um indicador: o número, as duas comparações e a linha recente. */
      tipo: "ultimo"; rotulo: string; periodo: string; face?: string; provisorio?: boolean; valor: string; sufixo?: string; nota?: string;
      comparacoes: ComparacaoUltimo[];
      serie: number[]; inicio: string; fim: string;
    }
  | {
      /** O resultado de um simulador em grande: o que é, o número, uma frase (**negrito** entre asteriscos) e, ao lado, números menores. */
      tipo: "manchete"; rotulo: string; valor: string; sufixo?: string; frase?: string; lado?: NumeroLado[]; cor?: string;
    }
  /** Uma barra dividida nas partes de um todo, com a legenda por baixo (a ordem é a das partes). */
  | { tipo: "fatias"; titulo?: string; partes: Fatia[]; colunas?: number; grupos?: { nome: string; cor: string }[] }
  /** O ano em quadrados, um por dia, pintados de 0 a `dias` com a cor da parte de cada dia (inicio e fim em dias). */
  | { tipo: "calendario"; dias: number; partes: { rotulo: string; texto: string; detalhe?: string; cor: string; inicio: number; fim: number }[]; livre?: { indice: number; texto: string } }
  /** Uma escala em degraus (ex.: os decis), com um realçado e o texto de cada um por baixo. */
  | { tipo: "escala"; titulo?: string; degraus: { rotulo: string; detalhe?: string }[]; ativo: number; nota?: string }
  /** Os dados escolhidos num simulador, em etiquetas. */
  | { tipo: "etiquetas"; titulo: string; itens: { rotulo: string; valor: string }[] }
  | { tipo: "compor"; partes: Visual[] };

export interface CartaoPartilha {
  titulo: string;
  /** Código do país cuja bandeira fica à esquerda do título. */
  bandeira?: string;
  /** A empresa do Estado cujo logótipo fica à direita do título (lib/logotiposEmpresas.json). */
  logotipo?: string;
  subtitulo: string;
  /** Uma frase a negro por baixo do subtítulo. */
  destaque?: string | null;
  fonte: string;
  notas?: string[];
  /** O endereço da página, sem "https://" (ex.: "lusometro.pt/hoje"). */
  endereco: string;
  /** O nome do ficheiro, sem "lusometro-" nem ".png" (ex.: "hoje-2026-12-14"). */
  ficheiro: string;
  visual: Visual;
}

/** "Cáritas & Ação 2026" → "caritas-acao-2026" (para os nomes dos ficheiros). */
export function paraFicheiro(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

/** O endereço de uma página do site para pôr nas imagens. */
export const enderecoDe = (caminho: string) => `lusometro.pt${caminho === "/" ? "" : caminho}`;
