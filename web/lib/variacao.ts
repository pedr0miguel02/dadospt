/**
 * Variação do último valor e o seu significado ("melhorou", "piorou").
 * Taxas variam em pontos percentuais; níveis e índices em %.
 */
import { arredondar } from "./formato";
import { anterior, POR_ANO } from "./periodos";
import type { Frequencia, Polaridade, Ponto, SerieCliente, TipoValor } from "./tipos";

export type Direcao = "sobe" | "desce" | "estavel";
export type Juizo = "melhorou" | "piorou" | "estavel" | null;

/** Margem à volta do alvo (pp) dentro da qual a variação conta como estável. */
export const MARGEM_ALVO = 0.5;

export interface Variacao {
  atual: Ponto;
  anterior: Ponto;
  diferenca: number;
  unidade: "pp" | "%" | "abs";
  casas: number;
  direcao: Direcao;
  juizo: Juizo;
  homologa: boolean;
  /** Há uma quebra de série entre os dois valores: a diferença não é comparável. */
  quebra: boolean;
  /** Falso quando o valor de comparação não é o do período imediatamente anterior (a fonte saltou períodos). */
  seguido: boolean;
}

interface Opcoes {
  tipo: TipoValor;
  freq: Frequencia;
  homologa: boolean;
  casas: number;
  polaridade: Polaridade;
  alvo: number | null;
  /** Para taxas sem "%" (anos, filhos por mulher…), a variação diz-se na própria unidade. */
  unidade?: string;
  /** Períodos com quebra de série (a fonte mudou o método a partir deles). */
  quebras?: string[];
  /** Avaliar mesmo com uma quebra entre os dois valores (decisão editorial, no catálogo). */
  avaliarQuebra?: boolean;
}

export function variacaoDe(pontos: Ponto[], o: Opcoes): Variacao | null {
  const com = pontos.filter((p) => p[1] !== null);
  if (com.length < 2) return null;
  const atual = com[com.length - 1];
  let ant: Ponto | undefined;
  if (o.homologa && o.freq !== "anual" && o.freq !== "letivo") {
    const alvo = anterior(atual[0], o.freq, POR_ANO[o.freq]);
    ant = com.find((p) => p[0] === alvo);
  } else {
    ant = com[com.length - 2];
  }
  if (!ant) return null;
  const a = atual[1] as number;
  const b = ant[1] as number;
  // Taxas variam em pontos; níveis em %, exceto quando podem ser negativos
  // (ex.: saldo natural), em que a variação em % não faz sentido: aí, na unidade.
  const emPontos = o.tipo === "taxa" && (!o.unidade || o.unidade.includes("%") || o.unidade.startsWith("saldo"));
  const unidade = emPontos ? "pp" : o.tipo === "taxa" || a < 0 || b < 0 ? "abs" : "%";
  if (unidade === "%" && b === 0) return null;
  const diferenca = unidade === "%" ? ((a - b) / Math.abs(b)) * 100 : a - b;
  const casas = unidade === "%" ? 1 : o.casas;
  const arred = arredondar(diferenca, casas);
  const direcao: Direcao = arred > 0 ? "sobe" : arred < 0 ? "desce" : "estavel";
  // Quebra de série entre os dois valores: mostra-se a diferença, mas sem juízo.
  const antPer = ant[0];
  const quebra = (o.quebras ?? []).some((q) => q > antPer && q <= atual[0]);
  const homologaReal = o.homologa && o.freq !== "anual" && o.freq !== "letivo";
  const seguido = homologaReal || antPer === anterior(atual[0], o.freq, 1);
  return {
    atual, anterior: ant, diferenca, unidade, casas, direcao,
    juizo: quebra && !o.avaliarQuebra ? null : juizo(o, a, b, direcao), homologa: o.homologa, quebra, seguido,
  };
}

export type Estado = "melhorou" | "piorou" | "estavel" | "neutro";

/**
 * O estado de um indicador no painel e nos cartões. Com uma quebra de série entre os dois
 * valores, a diferença não mede uma mudança real: fica neutro, mesmo que o valor tenha mexido.
 */
export function estadoDe(v: Variacao | null): Estado {
  if (!v) return "neutro";
  if (v.juizo === "melhorou" || v.juizo === "piorou") return v.juizo;
  if (v.quebra) return "neutro";
  if (v.juizo === "estavel" || v.direcao === "estavel") return "estavel";
  return "neutro";
}

export function variacaoSerie(s: SerieCliente): Variacao | null {
  return variacaoDe(s.pontos, {
    tipo: s.tipo, freq: s.freq, homologa: s.comparacao === "ano_anterior", casas: s.casas,
    polaridade: s.polaridade, alvo: s.alvo, unidade: s.unidade, quebras: s.quebras, avaliarQuebra: s.avaliarQuebra,
  });
}

function juizo(o: Opcoes, atual: number, ant: number, direcao: Direcao): Juizo {
  if (o.polaridade === "neutra") return null;
  if (direcao === "estavel") return "estavel";
  switch (o.polaridade) {
    case "mais_melhor": return direcao === "sobe" ? "melhorou" : "piorou";
    case "menos_melhor": return direcao === "desce" ? "melhorou" : "piorou";
    case "alvo": {
      if (o.alvo === null) return null;
      const antes = Math.abs(ant - o.alvo);
      const agora = Math.abs(atual - o.alvo);
      if (Math.max(antes, agora) <= MARGEM_ALVO || agora === antes) return "estavel";
      return agora < antes ? "melhorou" : "piorou";
    }
  }
}
