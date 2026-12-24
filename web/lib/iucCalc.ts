/**
 * Imposto Único de Circulação (IUC): as taxas de 2026 e a conta, para o simulador.
 *
 * Fonte: Autoridade Tributária e Aduaneira, «Sistema Fiscal Português — Taxas aplicáveis 2026»
 * (Código do IUC, artigos 9.º, 10.º e 13.º; adicional do IUC sobre o gasóleo, artigo 216.º da Lei
 * n.º 82-B/2014, prorrogado pelo artigo 94.º da Lei n.º 73-A/2025, Orçamento do Estado para 2026).
 * As taxas são as mesmas de 2024 e 2025. Quando um Orçamento do Estado as mudar, basta mudar as
 * tabelas daqui (e o ANO_TAXAS).
 *
 * Só os automóveis ligeiros de passageiros (categorias A e B) e os motociclos, triciclos e
 * quadriciclos (categoria E): as mercadorias (C e D), as embarcações (F) e as aeronaves (G) ficam
 * de fora.
 */

export const ANO_TAXAS = 2026;
export const URL_TAXAS = "https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/Folhetos_informativos/Documents/SFP-Taxas-2026.pdf";

export type Veiculo = "ligeiro" | "motociclo";
export type Combustivel = "gasolina" | "gasoleo" | "outro" | "eletrico";
export type Norma = "NEDC" | "WLTP";

export interface DadosIUC {
  veiculo: Veiculo;
  /** Ano e mês da primeira matrícula (em Portugal ou noutro país da União Europeia ou do EEE). */
  ano: number;
  mes: number;
  combustivel: Combustivel;
  /** Cilindrada, em cm³. */
  cilindrada: number;
  /** Emissões de CO₂, em g/km (só na categoria B). */
  co2: number | null;
  norma: Norma;
  /** Isenção das pessoas com deficiência (grau de incapacidade de 60 % ou mais). */
  deficiencia: boolean;
}

export interface ParcelaIUC { nome: string; valor: number; detalhe?: string }

export interface ResultadoIUC {
  /** "A", "B", "E" ou null quando o veículo não está sujeito ao imposto. */
  categoria: "A" | "B" | "E" | null;
  /** Porque não paga (sem categoria, elétrico, abaixo da cilindrada mínima). */
  motivo?: string;
  parcelas: ParcelaIUC[];
  /** Coeficiente do ano da matrícula (categoria B). */
  coeficiente?: number;
  /** IUC e adicional, antes da isenção. */
  bruto: number;
  /** Parte isenta (deficiência). */
  isencao: number;
  total: number;
  /** Mês em que se paga (o da matrícula). */
  mesPagamento: number;
  /** Nome curto do escalão em que o veículo está, para o gráfico dos escalões. */
  escalao?: string;
}

const c = (v: number) => Math.round(v * 100) / 100;

// --- Categoria A: matrícula de 1981 a 30 de junho de 2007 ---------------------------------------
// Escalões de cilindrada da gasolina e dos outros combustíveis; taxas por período da matrícula
// (posterior a 1995, de 1990 a 1995, de 1981 a 1989).
const A_GASOLINA = [1000, 1300, 1750, 2600, 3500, Infinity];
const A_OUTROS = [1500, 2000, 3000, Infinity];
const A_TAXAS: [number, number, number][] = [
  [19.9, 12.55, 8.8],
  [39.95, 22.45, 12.55],
  [62.4, 34.87, 17.49],
  [158.31, 83.49, 36.09],
  [287.49, 156.54, 79.72],
  [512.23, 263.11, 120.9],
];
// Adicional do IUC dos ligeiros a gasóleo da categoria A
const A_GASOLEO = [1500, 2000, 3000, Infinity];
const A_ADICIONAL: [number, number, number][] = [
  [3.14, 1.98, 1.39],
  [6.31, 3.55, 1.98],
  [9.86, 5.51, 2.76],
  [25.01, 13.19, 5.7],
];

// --- Categoria B: matrícula desde 1 de julho de 2007 --------------------------------------------
export const B_CILINDRADA: { ate: number; taxa: number; nome: string }[] = [
  { ate: 1250, taxa: 31.77, nome: "Até 1 250 cm³" },
  { ate: 1750, taxa: 63.74, nome: "1 251 a 1 750 cm³" },
  { ate: 2500, taxa: 127.35, nome: "1 751 a 2 500 cm³" },
  { ate: Infinity, taxa: 435.84, nome: "Mais de 2 500 cm³" },
];
export const B_CO2: { NEDC: number; WLTP: number; taxa: number }[] = [
  { NEDC: 120, WLTP: 140, taxa: 65.15 },
  { NEDC: 180, WLTP: 205, taxa: 97.63 },
  { NEDC: 250, WLTP: 260, taxa: 212.04 },
  { NEDC: Infinity, WLTP: Infinity, taxa: 363.25 },
];
/** Taxas adicionais do CO₂, com a primeira matrícula depois de 1 de janeiro de 2017 (artigo 10.º, n.º 2). */
const B_CO2_ADICIONAL = [0, 0, 31.77, 63.74];
const B_GASOLEO: { ate: number; taxa: number }[] = [
  { ate: 1250, taxa: 5.02 },
  { ate: 1750, taxa: 10.07 },
  { ate: 2500, taxa: 20.12 },
  { ate: Infinity, taxa: 68.85 },
];
export function coeficienteB(ano: number): number {
  return ano <= 2007 ? 1 : ano === 2008 ? 1.05 : ano === 2009 ? 1.1 : 1.15;
}

// --- Categoria E: motociclos, triciclos e quadriciclos desde 1992 --------------------------------
export const E_CILINDRADA: { ate: number; depois1996: number; ate1996: number; nome: string }[] = [
  { ate: 250, depois1996: 6.19, ate1996: 0, nome: "120 a 250 cm³" },
  { ate: 350, depois1996: 8.76, ate1996: 6.19, nome: "251 a 350 cm³" },
  { ate: 500, depois1996: 21.18, ate1996: 12.53, nome: "351 a 500 cm³" },
  { ate: 750, depois1996: 63.62, ate1996: 37.47, nome: "501 a 750 cm³" },
  { ate: Infinity, depois1996: 138.15, ate1996: 67.76, nome: "Mais de 750 cm³" },
];

/** Isenção das pessoas com deficiência: até 240 € por ano, num só veículo (Código do IUC, artigo 5.º). */
export const ISENCAO_DEFICIENCIA = 240;

const indice = (limites: number[], v: number) => limites.findIndex((l) => v <= l);
const periodoA = (ano: number) => (ano > 1995 ? 0 : ano >= 1990 ? 1 : 2);
export const NOMES_PERIODO_A = ["posterior a 1995", "de 1990 a 1995", "de 1981 a 1989"];

/** Categoria do veículo pela data da primeira matrícula (null se não estiver sujeito ao imposto). */
export function categoriaIUC(d: Pick<DadosIUC, "veiculo" | "ano" | "mes">): "A" | "B" | "E" | null {
  if (d.veiculo === "motociclo") return d.ano >= 1992 ? "E" : null;
  if (d.ano < 1981) return null;
  return d.ano < 2007 || (d.ano === 2007 && d.mes < 7) ? "A" : "B";
}

export function calcularIUC(d: DadosIUC): ResultadoIUC {
  const categoria = categoriaIUC(d);
  const base = { parcelas: [] as ParcelaIUC[], bruto: 0, isencao: 0, total: 0, mesPagamento: d.mes };
  if (!categoria) {
    return {
      ...base,
      categoria: null,
      motivo: d.veiculo === "motociclo"
        ? "Os motociclos, triciclos e quadriciclos matriculados antes de 1992 não pagam IUC."
        : "Os automóveis ligeiros matriculados antes de 1981 não pagam IUC.",
    };
  }
  if (d.combustivel === "eletrico") {
    return { ...base, categoria, motivo: "Os veículos exclusivamente elétricos estão isentos de IUC (Código do IUC, artigo 5.º)." };
  }
  const parcelas: ParcelaIUC[] = [];
  let coleta = 0;
  let adicional = 0;
  let coeficiente: number | undefined;
  let escalao: string | undefined;
  let comIsencao = true;

  if (categoria === "A") {
    const p = periodoA(d.ano);
    const linha = d.combustivel === "gasolina" ? indice(A_GASOLINA, d.cilindrada) : indice(A_OUTROS, d.cilindrada);
    coleta = A_TAXAS[linha][p];
    parcelas.push({ nome: "Cilindrada", valor: coleta, detalhe: `${d.combustivel === "gasolina" ? "gasolina" : "outros combustíveis"}, matrícula ${NOMES_PERIODO_A[p]}` });
    if (d.combustivel === "gasoleo") {
      adicional = A_ADICIONAL[indice(A_GASOLEO, d.cilindrada)][p];
      parcelas.push({ nome: "Adicional do gasóleo", valor: adicional });
    }
  } else if (categoria === "B") {
    const k = B_CILINDRADA.findIndex((x) => d.cilindrada <= x.ate);
    const co2 = d.co2 ?? 0;
    const j = B_CO2.findIndex((x) => co2 <= x[d.norma]);
    const cil = B_CILINDRADA[k].taxa;
    const emissoes = B_CO2[j].taxa;
    const extra = d.ano >= 2017 ? B_CO2_ADICIONAL[j] : 0;
    coeficiente = coeficienteB(d.ano);
    parcelas.push({ nome: "Cilindrada", valor: cil, detalhe: B_CILINDRADA[k].nome });
    parcelas.push({ nome: "Emissões de CO₂", valor: emissoes, detalhe: `${co2} g/km (${d.norma})` });
    if (extra) parcelas.push({ nome: "Taxa adicional do CO₂", valor: extra, detalhe: "primeira matrícula depois de 2016" });
    const soma = cil + emissoes + extra;
    coleta = c(soma * coeficiente);
    if (coeficiente !== 1) parcelas.push({ nome: `Coeficiente do ano (× ${String(coeficiente).replace(".", ",")})`, valor: c(coleta - soma) });
    if (d.combustivel === "gasoleo") {
      adicional = B_GASOLEO.find((x) => d.cilindrada <= x.ate)!.taxa;
      parcelas.push({ nome: "Adicional do gasóleo", valor: adicional });
    }
    escalao = String(j);
    comIsencao = co2 <= (d.norma === "NEDC" ? 180 : 205);
  } else {
    const linha = E_CILINDRADA.find((x) => d.cilindrada <= x.ate)!;
    if (d.cilindrada < 120) {
      return { ...base, categoria, motivo: "Os motociclos com menos de 120 cm³ não pagam IUC (o primeiro escalão começa nos 120 cm³)." };
    }
    coleta = d.ano > 1996 ? linha.depois1996 : linha.ate1996;
    parcelas.push({ nome: "Cilindrada", valor: coleta, detalhe: `${linha.nome}, matrícula ${d.ano > 1996 ? "posterior a 1996" : "de 1992 a 1996"}` });
    escalao = linha.nome;
  }

  const bruto = c(coleta + adicional);
  const isencao = d.deficiencia && comIsencao ? Math.min(bruto, ISENCAO_DEFICIENCIA) : 0;
  return { categoria, parcelas, coeficiente, bruto, isencao, total: c(bruto - isencao), mesPagamento: d.mes, escalao };
}
