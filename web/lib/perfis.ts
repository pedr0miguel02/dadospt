/**
 * Os indicadores que melhor resumem um território, com o nome que levam no meio de uma frase e o nome curto da rosa. São
 * medidas por habitante, preços, taxas e índices: comparam-se entre territórios de tamanhos diferentes.
 */
import "server-only";

import type { Petala } from "@/components/territorio/RosaPosicoes";

import { numero, partesDoValor } from "./formato";
import { periodoLongo } from "./periodos";
import type { ValorTerritorio } from "./territorio";

export interface Medida {
  id: string;
  /** Com o artigo, no singular: «o ganho médio mensal». */
  nome: string;
  f?: boolean;
  curto: string;
  tema: string;
  cor: number;
  /** Pode ser negativo: não se diz «x % acima». */
  sinal?: boolean;
  /** É uma contagem (depende do tamanho): não se compara com o país nem se diz que é dos mais altos. */
  conta?: boolean;
  /** Caiu a pique em 2020 e 2021: não se compara com esses anos. */
  pandemia?: boolean;
}

const POP = { tema: "População", cor: 1 };
const REND = { tema: "Rendimento e economia", cor: 2 };
const CASA = { tema: "Habitação", cor: 3 };
const SAUDE = { tema: "Saúde", cor: 4 };
const EDU = { tema: "Educação e trabalho", cor: 5 };
const VIDA = { tema: "Sociedade e ambiente", cor: 6 };

/** Concelhos e NUTS III (pela ordem da rosa: as do mesmo tema ficam juntas). */
export const MEDIDAS: Medida[] = [
  { id: "pt.populacao.envelhecimento", nome: "o índice de envelhecimento", curto: "Envelhecimento", ...POP },
  { id: "pt.populacao.natalidade-taxa", nome: "a taxa de natalidade", f: true, curto: "Natalidade", ...POP },
  { id: "pt.populacao.saldo-migratorio", nome: "o crescimento migratório", curto: "Migração", sinal: true, ...POP },
  { id: "ine.0014103", nome: "o PIB por habitante", curto: "PIB", ...REND },
  { id: "pt.rendimentos.ganho-medio", nome: "o ganho médio mensal", curto: "Salários", ...REND },
  { id: "pt.rendimentos.gini-irs", nome: "o índice de Gini do rendimento, que mede a desigualdade,", curto: "Desigualdade", ...REND },
  { id: "pt.economia.turismo", nome: "o número de dormidas por 100 habitantes", curto: "Turismo", pandemia: true, ...REND },
  { id: "pt.habitacao.vendas-m2", nome: "o preço mediano das casas vendidas", curto: "Preço das casas", ...CASA },
  { id: "pt.habitacao.rendas.novos-contratos", nome: "a renda mediana dos novos contratos", f: true, curto: "Rendas", ...CASA },
  { id: "pt.saude.medicos", nome: "o número de médicos por mil habitantes", curto: "Médicos", ...SAUDE },
  { id: "pt.saude.enfermeiros", nome: "o número de enfermeiros por mil habitantes", curto: "Enfermeiros", ...SAUDE },
  { id: "pt.saude.mortalidade-circulatorio", nome: "a mortalidade por doenças do aparelho circulatório", f: true, curto: "Coração", ...SAUDE },
  { id: "pt.educacao.conclusao-secundario", nome: "a taxa de conclusão do secundário", f: true, curto: "Secundário", ...EDU },
  { id: "pt.rendimentos.trabalhadores-ensino-superior", nome: "a proporção de trabalhadores com ensino superior", f: true, curto: "Curso superior", ...EDU },
  { id: "ine.0012260", nome: "a taxa de criminalidade", f: true, curto: "Crimes", ...VIDA },
  { id: "pt.protecao-social.rsi", nome: "a proporção de beneficiários do RSI", f: true, curto: "RSI", ...VIDA },
  { id: "pt.ambiente.recolha-seletiva", nome: "a proporção de resíduos recolhidos para reciclar", f: true, curto: "Reciclagem", ...VIDA },
];

/** NUTS II: as medidas dos inquéritos do INE, que só existem para as nove regiões. */
export const MEDIDAS_NUTS2: Medida[] = [
  { id: "ine.0013277", nome: "a idade mediana da população", f: true, curto: "Idade mediana", ...POP },
  { id: "ine.0012565", nome: "a taxa de mortalidade infantil", f: true, curto: "Mort. infantil", ...POP },
  { id: "ine.0014107", nome: "o rendimento disponível das famílias por habitante", curto: "Rendimento", ...REND },
  { id: "pt.rendimentos.salario-liquido", nome: "o rendimento médio mensal líquido", curto: "Salário líquido", ...REND },
  { id: "ine.0014080", nome: "a taxa de risco de pobreza", f: true, curto: "Pobreza", ...REND },
  { id: "ine.0014472", nome: "a taxa de sobrecarga das despesas em habitação", f: true, curto: "Despesas com a casa", ...CASA },
  { id: "ine.0014474", nome: "a taxa de sobrelotação da habitação", f: true, curto: "Sobrelotação", ...CASA },
  { id: "ine.0012136", nome: "a taxa de desemprego", f: true, curto: "Desemprego", ...EDU },
  { id: "ine.0012137", nome: "a taxa de emprego", f: true, curto: "Emprego", ...EDU },
  { id: "ine.0012206", nome: "a proporção de empregados nos serviços", f: true, curto: "Serviços", ...EDU },
  { id: "ine.0012110", nome: "a taxa de jovens que não trabalham nem estudam", f: true, curto: "Nem-nem", ...EDU },
  { id: "ine.0014078", nome: "a taxa de privação material e social severa", f: true, curto: "Privação", ...VIDA },
  { id: "ine.0013423", nome: "a taxa de mortalidade por acidentes rodoviários", f: true, curto: "Estradas", ...VIDA },
];

/** Distritos: o INE quase só publica contagens. */
const conta = { conta: true, curto: "", tema: "", cor: 0 };
export const MEDIDAS_DISTRITO: Medida[] = [
  { id: "pt.populacao.residente", nome: "a população residente", f: true, ...conta },
  { id: "ine.0009107", nome: "o número de estrangeiros residentes", ...conta },
  { id: "pt.populacao.nascimentos", nome: "o número de nascimentos", ...conta },
  { id: "pt.populacao.saldo-migratorio", nome: "o saldo migratório", sinal: true, ...conta },
  { id: "pt.populacao.saldo-natural", nome: "o saldo natural", sinal: true, ...conta },
  { id: "pt.habitacao.fogos-concluidos", nome: "o número de casas novas concluídas", ...conta },
  { id: "pt.economia.turismo", nome: "o número de dormidas de turistas", pandemia: true, ...conta },
  { id: "ine.0012838", nome: "o número de médicos", ...conta },
  { id: "ine.0012841", nome: "o número de enfermeiros", ...conta },
  { id: "pt.protecao-social.rsi", nome: "o número de beneficiários do RSI", ...conta },
  { id: "pt.protecao-social.subsidio-desemprego", nome: "o número de beneficiários de subsídios de desemprego", ...conta },
  { id: "pt.justica.violencia-domestica", nome: "o número de crimes registados de violência doméstica", ...conta },
];

const base = (id: string) => id.replace(/\.regioes$/, "");

export function medidasCom(valores: ValorTerritorio[], medidas: Medida[]): { m: Medida; v: ValorTerritorio }[] {
  const por = new Map(valores.map((v) => [base(v.indicador.id), v]));
  return medidas.flatMap((m) => { const v = por.get(m.id); return v ? [{ m, v }] : []; });
}

export function escreverValor(v: { unidade: string; casas: number }, x: number): string {
  // O PIB por habitante vem em milhares de euros: escreve-se em euros
  if (v.unidade === "milhares de euros" && Math.abs(x) < 1000) return `${numero(x * 1000, 0)}\u00a0€`;
  const p = partesDoValor(x, v.unidade, v.casas);
  return `${p.numero}${p.sufixo ? `\u00a0${p.sufixo}` : ""}`;
}
/** «3,4, contra 5,7 médicos por mil habitantes»: a unidade só uma vez, quando é comprida e a mesma nos dois. */
export function doisValores(v: { unidade: string; casas: number }, a: number, b: number, meio: string): string {
  const [x, y] = [escreverValor(v, a), escreverValor(v, b)];
  const [n, ...resto] = x.split("\u00a0");
  const sufixo = resto.join("\u00a0");
  return sufixo.length > 6 && !/^(mil|milh)/.test(sufixo) && y.endsWith(sufixo) ? `${n}${meio}${y}` : `${x}${meio}${y}`;
}

export function petalas(valores: ValorTerritorio[], medidas: Medida[]): Petala[] {
  return medidasCom(valores, medidas).map(({ m, v }) => ({
    chave: m.id, nome: v.indicador.nome, curto: m.curto, tema: m.tema, cor: m.cor, posicao: v.posicao, de: v.de,
    valor: escreverValor(v, v.valor), periodo: periodoLongo(v.periodo, v.frequencia).replace(/^./, (c) => c.toUpperCase()), href: v.indicador.href,
  }));
}
