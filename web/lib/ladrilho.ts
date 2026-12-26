/**
 * Os ladrilhos do painel da página inicial: valor, unidade curta e variação de cada indicador.
 * Usados no painel (no servidor) e em "Os meus indicadores" (no navegador, a partir de
 * /dados/indicadores.json, gerado na compilação com estes mesmos dados).
 */
import { numero, palavraPontos, partesDoValor, sufixoFluxo, unidadeCurta } from "./formato";
import { periodoLongo } from "./periodos";
import type { Frequencia, Ponto } from "./tipos";
import { estadoDe as estadoDaVariacao, type Estado, type Variacao } from "./variacao";

type ResumoMinimo = {
  slug: string;
  nome: string;
  tema: string;
  unidade: string;
  casas: number;
  freq: Frequencia;
  ultimo: Ponto;
  variacao: Variacao | null;
  serie: { agregacao?: string | null };
};

export const SETA = { sobe: "↑", desce: "↓", estavel: "=" } as const;

export function estadoDe(r: { variacao: Variacao | null }): Estado {
  return estadoDaVariacao(r.variacao);
}

/**
 * A variação curta, ao lado do valor (ladrilhos, listas de indicadores): "+0,3 p.p.", "−1,2 %",
 * "+0,2 anos", "−4,76". Nas diferenças na própria unidade, a unidade só vai junto quando é curta
 * (anos, pessoas, °C) ou quando a escala muda face ao valor (valor em mil milhões de €, diferença
 * em milhões de €); as unidades longas ("por 100 mil trabalhadores") já estão escritas no valor.
 */
export function variacaoCurta(r: { variacao: Variacao | null; unidade: string }): string {
  const v = r.variacao;
  if (!v) return "";
  if (v.direcao === "estavel") return "sem alteração";
  const sinal = v.direcao === "sobe" ? "+" : "−";
  const n = numero(Math.abs(v.diferenca), v.casas);
  if (v.unidade === "pp") return `${sinal}${n}\u00a0${palavraPontos(r.unidade)}`;
  if (v.unidade === "%") return `${sinal}${n}\u202f%`;
  // Na unidade do valor, com a mesma escala do número grande (−4,76 mil milhões, e não −4757 milhões).
  const p = partesDoValor(Math.abs(v.diferenca), r.unidade, v.casas);
  const u = unidadeCurta(p.sufixo);
  const doValor = v.atual[1] === null ? null : unidadeCurta(partesDoValor(v.atual[1], r.unidade, v.casas).sufixo);
  const junto = u !== "" && (u.length <= 8 || u !== doValor);
  return `${sinal}${p.numero}${junto ? `\u00a0${u}` : ""}`;
}

/** O que um ladrilho mostra, já em texto (serializável para o navegador). */
export type Ladrilho = {
  slug: string;
  nome: string;
  tema: string;
  numero: string;
  sufixo: string | null;
  estado: Estado;
  seta: string | null;
  variacao: string | null;
  quebra: "so-quebra" | "com-quebra" | null;
  titulo: string;
};

export function dadosLadrilho(r: ResumoMinimo): Ladrilho {
  const v0 = partesDoValor(r.ultimo[1] as number, r.unidade, r.casas);
  const v = r.variacao;
  return {
    slug: r.slug,
    nome: r.nome,
    tema: r.tema,
    numero: v0.numero,
    sufixo: sufixoFluxo(v0.sufixo, r.serie.agregacao, r.freq) || null,
    estado: estadoDe(r),
    seta: v ? SETA[v.direcao] : null,
    variacao: v ? variacaoCurta(r) : null,
    quebra: v?.quebra ? (v.juizo === null ? "so-quebra" : "com-quebra") : null,
    titulo: `${r.nome}, ${periodoLongo(r.ultimo[0], r.freq)}${r.ultimo[2] ? " (provisório)" : ""}${v?.quebra ? ". A fonte mudou o método entre os dois últimos valores: não são diretamente comparáveis" : ""}`,
  };
}
