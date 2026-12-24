/**
 * Rubricas das contas das câmaras (DGAL) e o seu agrupamento para os gráficos. Sem leitura de ficheiros:
 * serve também no navegador.
 */

export interface Parcela { chave: string; nome: string; valor: number }

/** Nomes das rubricas, como o site as mostra. */
export const NOMES_RECEITAS: Record<string, string> = {
  impostos_diretos: "Impostos diretos", impostos_indiretos: "Impostos indiretos", contribuicoes: "Contribuições sociais",
  taxas: "Taxas, multas e penalidades", rendimentos: "Rendimentos da propriedade", transf_correntes: "Transferências correntes",
  vendas: "Venda de bens e serviços", outras_correntes: "Outras receitas correntes", venda_investimento: "Venda de bens de investimento",
  transf_capital: "Transferências de capital", ativos: "Ativos financeiros", passivos: "Empréstimos", outras_capital: "Outras receitas de capital",
  recursos_comunitarios: "Recursos próprios comunitários", reposicoes: "Reposições",
  imi: "IMI", imt: "IMT", iuc: "IUC", derrama: "Derrama",
};
export const NOMES_DESPESAS: Record<string, string> = {
  pessoal: "Pessoal", bens_servicos: "Bens e serviços", juros: "Juros", transf_correntes: "Transferências correntes",
  subsidios: "Subsídios", outras_correntes: "Outras despesas correntes", investimento: "Investimento", transf_capital: "Transferências de capital",
  ativos: "Ativos financeiros", passivos: "Amortização de empréstimos", outras_capital: "Outras despesas de capital",
};
/** As rubricas que entram no fluxo (capítulos; os impostos municipais são parte dos impostos diretos). */
const SO_DETALHE = new Set(["imi", "imt", "iuc", "derrama"]);


function agrupar(chaves: string[], vs: (number | null)[], nomes: Record<string, string>, outras: string): Parcela[] {
  const ps = chaves.map((k, i) => ({ chave: k, nome: nomes[k] ?? k, valor: vs[i] ?? 0 })).filter((p) => !SO_DETALHE.has(p.chave) && p.valor > 0);
  const total = ps.reduce((t, p) => t + p.valor, 0);
  // As rubricas com menos de 3 % juntam-se numa só, para o gráfico se ler
  const grandes = ps.filter((p) => p.valor >= total * 0.03).sort((x, y) => y.valor - x.valor);
  const resto = ps.filter((p) => p.valor < total * 0.03).reduce((t, p) => t + p.valor, 0);
  return resto > 0 ? [...grandes, { chave: "outras", nome: outras, valor: resto }] : grandes;
}
export const agruparReceitas = (chaves: string[], vs: (number | null)[]) => agrupar(chaves, vs, NOMES_RECEITAS, "Outras receitas");
export const agruparDespesas = (chaves: string[], vs: (number | null)[]) => agrupar(chaves, vs, NOMES_DESPESAS, "Outras despesas");

/** As contas de uma câmara (ou de todas), rubrica a rubrica, como o navegador as recebe (/dados/contas/…). */
export interface ContasDetalhe {
  anos: string[];
  /** Receita: {rubrica de 10 algarismos: [valor em cada ano]}. */
  r: Record<string, (number | null)[]>;
  /** Despesa, da mesma forma. */
  d: Record<string, (number | null)[]>;
  nomes: { r: Record<string, string>; d: Record<string, string> };
  /** Só em "todas": quantas câmaras têm contas em cada ano. */
  camaras?: number[];
}
