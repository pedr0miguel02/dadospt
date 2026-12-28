/**
 * Até que dia do ano se trabalha para pagar impostos e contribuições: a parte do rendimento de um
 * ano que vai para o Estado, passada para dias do calendário (365) e horas de um dia de trabalho.
 *
 * Contas, todas com as regras em vigor:
 * - IRS do ano (lib/irsCalc.ts, regras de 2026), na liquidação anual e não na retenção na fonte;
 *   casados ou unidos de facto: a declaração de um deles, com o outro a ganhar o mesmo (é igual na
 *   tributação conjunta e na separada); dependentes com mais de 6 anos; despesas gerais familiares
 *   pelo máximo da dedução, sem as outras deduções (saúde, educação, renda), que dependem de cada um.
 * - Segurança Social: 11 % do trabalhador; 23,75 % da empresa na conta do custo do trabalho.
 * - IVA: o que sobra do rendimento líquido, tirada a poupança, a renda ou prestação da casa, os
 *   combustíveis, o IUC e o IMI, vezes o IVA médio por cada 100 € de consumo (escolhido no simulador).
 * - Combustíveis: a parte de impostos no preço (ISP, taxa de carbono e IVA), do preço com e sem
 *   impostos do Weekly Oil Bulletin da Comissão Europeia.
 * - IUC e IMI: os valores escritos (há um simulador para cada um).
 */
import { simularIRS, type Agregado, type Titular } from "./irsCalc";
import { TAXA_SS, TAXA_SS_EMPRESA } from "./salarioCalc";

export const DIAS_ANO = 365;
export const HORAS_DIA = 8;

export type SituacaoDia = "sozinho" | "casado" | "monoparental";
export type VistaDia = "pessoal" | "economica";
export type TipoCombustivel = "gasolina" | "gasoleo";

export interface EntradaDia {
  /** Salário bruto mensal. */
  bruto: number;
  pagamentos: 12 | 14;
  situacao: SituacaoDia;
  dependentes: number;
  vista: VistaDia;
  /** Parte do rendimento líquido que fica poupada, em %. */
  poupanca: number;
  /** Renda ou prestação da casa, por mês (sem IVA). */
  habitacao: number;
  /** IVA por cada 100 € de consumo. */
  ivaMedio: number;
  carro: boolean;
  combustivelMes: number;
  tipoCombustivel: TipoCombustivel;
  iuc: number;
  casa: boolean;
  imi: number;
}

/** Parte do imposto no preço de cada combustível (0 a 1). */
export type ImpostoCombustivel = Record<TipoCombustivel, number>;

export type ChaveParte = "empresa" | "ss" | "irs" | "iva" | "combustiveis" | "iuc" | "imi";

export interface ParteDia {
  chave: ChaveParte;
  nome: string;
  /** Euros por ano. */
  valor: number;
  /** Dias do ano (com decimais). */
  dias: number;
  /** Dia do ano (contínuo, 0 a 365) em que começa e acaba. */
  inicio: number;
  fim: number;
}

export interface ResultadoDia {
  /** O rendimento de referência: salário bruto do ano, ou o custo total para a empresa. */
  base: number;
  brutoAno: number;
  liquido: number;
  consumoComIva: number;
  partes: ParteDia[];
  total: number;
  fracao: number;
  dias: number;
  /** Último dia (1 a 365) em que se trabalha para o Estado. */
  ultimoDia: number;
  taxaIrs: number;
}

export const NOMES_PARTES: Record<ChaveParte, string> = {
  empresa: "Segurança Social paga pela empresa",
  ss: "Segurança Social",
  irs: "IRS",
  iva: "IVA",
  combustiveis: "Impostos nos combustíveis",
  iuc: "IUC",
  imi: "IMI",
};

/** IRS do ano de quem ganha `brutoAno`, com as regras de 2026 (uma declaração, ver o topo). */
export function irsDoAno(brutoAno: number, situacao: SituacaoDia, dependentes: number): number {
  const titular: Titular = { trabalho: brutoAno, pensoes: 0, contribuicoes: brutoAno * TAXA_SS, retido: 0, idade: 40, jovem: null, ppr: 0 };
  const casado = situacao === "casado";
  const a: Agregado = {
    ano: 2026,
    titulares: casado ? [titular, { ...titular }] : [titular],
    conjunta: false,
    dependentes: Array.from({ length: dependentes }, () => 10),
    ascendentes: 0,
    monoparental: situacao === "monoparental",
    // Despesas gerais familiares: o bastante para a dedução chegar ao máximo
    despesasGerais: 100000,
    saude: 0,
    educacao: 0,
    rendas: 0,
    lares: 0,
    ivaFaturas: 0,
  };
  const s = simularIRS(a);
  return casado ? (s.separada?.titulares[0].imposto ?? s.principal.imposto) : s.principal.imposto;
}

export function calcularDia(e: EntradaDia, impostoCombustivel: ImpostoCombustivel): ResultadoDia {
  const brutoAno = Math.max(0, e.bruto) * e.pagamentos;
  const ss = brutoAno * TAXA_SS;
  const irs = irsDoAno(brutoAno, e.situacao, e.dependentes);
  const empresa = e.vista === "economica" ? brutoAno * TAXA_SS_EMPRESA : 0;
  const liquido = Math.max(0, brutoAno - ss - irs);
  const combustivel = e.carro ? Math.max(0, e.combustivelMes) * 12 : 0;
  const iuc = e.carro ? Math.max(0, e.iuc) : 0;
  const imi = e.casa ? Math.max(0, e.imi) : 0;
  const poupado = liquido * Math.min(100, Math.max(0, e.poupanca)) / 100;
  const consumoComIva = Math.max(0, liquido - poupado - Math.max(0, e.habitacao) * 12 - combustivel - iuc - imi);
  const iva = consumoComIva * Math.min(23, Math.max(0, e.ivaMedio)) / 100;
  const combustiveis = combustivel * (impostoCombustivel[e.tipoCombustivel] ?? 0);
  const base = brutoAno + empresa;

  const valores: [ChaveParte, number][] = [
    ["empresa", empresa],
    ["ss", ss],
    ["irs", irs],
    ["iva", iva],
    ["combustiveis", combustiveis],
    ["iuc", iuc],
    ["imi", imi],
  ];
  let acumulado = 0;
  const partes: ParteDia[] = valores
    .filter(([, v]) => v > 0.005)
    .map(([chave, valor]) => {
      const dias = base > 0 ? Math.min(DIAS_ANO, (valor / base) * DIAS_ANO) : 0;
      const inicio = Math.min(DIAS_ANO, acumulado);
      acumulado += dias;
      return { chave, nome: NOMES_PARTES[chave], valor, dias, inicio, fim: Math.min(DIAS_ANO, acumulado) };
    });
  const total = partes.reduce((s, p) => s + p.valor, 0);
  const fracao = base > 0 ? Math.min(1, total / base) : 0;
  const dias = fracao * DIAS_ANO;
  return {
    base,
    brutoAno,
    liquido,
    consumoComIva,
    partes,
    total,
    fracao,
    dias,
    ultimoDia: Math.min(DIAS_ANO, Math.max(0, Math.ceil(dias - 1e-9))),
    taxaIrs: brutoAno > 0 ? irs / brutoAno : 0,
  };
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const DIAS_MES = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** Dia do ano (1 a 365, ano comum) → «15 de maio». */
export function dataDoDia(n: number): { dia: number; mes: number; texto: string } {
  let resto = Math.min(DIAS_ANO, Math.max(1, Math.round(n)));
  let m = 0;
  while (resto > DIAS_MES[m]) { resto -= DIAS_MES[m]; m++; }
  return { dia: resto, mes: m, texto: `${resto} de ${MESES[m]}` };
}

/** Horas e minutos de um dia de trabalho: 3,2 → «3 h 12 min». */
export function horasMinutos(horas: number): string {
  const total = Math.round(horas * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m} min`;
  return m ? `${h}\u00a0h\u00a0${String(m).padStart(2, "0")}\u00a0min` : `${h}\u00a0h`;
}
