/**
 * Contas dos simuladores do trabalho e da reforma: recibos verdes, subsídio de desemprego, compensação no fim do contrato,
 * idade da reforma e Certificados de Aforro. Regras de 2026, das páginas e guias oficiais indicados em cada simulador.
 */
import { abatimentoMinimo, coletaGeral, PARAMETROS } from "./irsCalc";
import { retencaoIRS, type Perfil } from "./salarioCalc";

export const IAS = 537.13;
export const SALARIO_MINIMO = 920;
const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

// ——— Recibos verdes ———

/** Lista do artigo 151.º (médicos, advogados, consultores, programadores…) ou outros serviços. */
export type AtividadeRV = "lista" | "outros";
export interface EntradaRV {
  mensal: number; meses: number; atividade: AtividadeRV;
  /** Ano de atividade: 1, 2 ou 3 (terceiro e seguintes). */
  anoAtividade: 1 | 2 | 3;
  /** Ordenado bruto mensal por conta de outrem, se também o tiver (0 sem ordenado). */
  ordenado: number;
  /** Despesas da atividade registadas no e-fatura, no ano. */
  despesas: number;
  iva: 0.23 | 0.22 | 0.16;
}
export const RETENCAO_RV: Record<AtividadeRV, number> = { lista: 0.23, outros: 0.115 };
export const COEFICIENTE_RV: Record<AtividadeRV, number> = { lista: 0.75, outros: 0.35 };
export const LIMITE_IVA = 15_000;
export interface ResultadoRV {
  ano: number; comIva: boolean; comRetencao: boolean; iva: number; retencao: number; seguranca: number; irs: number; coletavel: number; acrescimo: number;
  liquido: number; acerto: number; porRecibo: { valor: number; iva: number; retencao: number; recebe: number }; segurancaMes: number; baseMes: number;
}
export function recibosVerdes(e: EntradaRV): ResultadoRV {
  const ano = e.mensal * e.meses;
  const acumula = e.ordenado >= IAS;
  const comIva = ano > LIMITE_IVA, comRetencao = ano > LIMITE_IVA;
  const iva = comIva ? ano * e.iva : 0;
  const retencao = comRetencao ? ano * RETENCAO_RV[e.atividade] : 0;
  // Segurança Social: 21,4 % de 70 % dos serviços; nada nos primeiros 12 meses; no mínimo 20 €; base até 12 IAS
  let baseMes = Math.min(e.mensal * 0.7, 12 * IAS);
  if (acumula) baseMes = Math.max(0, baseMes - 4 * IAS);
  const segurancaMes = e.anoAtividade === 1 || e.mensal <= 0 || (acumula && baseMes === 0) ? 0 : Math.max(20, r2(baseMes * 0.214));
  const seguranca = segurancaMes * e.meses;
  // IRS do regime simplificado: o coeficiente (metade no 1.º ano, menos um quarto no 2.º, se não houver ordenado) e a regra dos 15 % de despesas
  const p = PARAMETROS[2026];
  const reducao = e.ordenado > 0 ? 1 : e.anoAtividade === 1 ? 0.5 : e.anoAtividade === 2 ? 0.75 : 1;
  const deducao = Math.max(8.54 * p.ias, seguranca);
  const acrescimo = Math.max(0, ano * 0.15 - deducao - e.despesas);
  const liquidoFiscal = ano * COEFICIENTE_RV[e.atividade] * reducao + acrescimo;
  // O mínimo de existência só abrange as atividades da lista do artigo 151.º
  const abate = e.ordenado > 0 || e.atividade === "outros" ? 0 : abatimentoMinimo(p, ano, Math.max(0, ano - liquidoFiscal));
  const coletavel = Math.max(0, liquidoFiscal - abate);
  // Com ordenado, o IRS dos recibos é o que se junta ao do ordenado; sem ele, desconta-se só a dedução das despesas gerais (250 €)
  const doOrdenado = Math.max(0, e.ordenado * 14 - Math.max(8.54 * p.ias, e.ordenado * 14 * 0.11));
  const irs = r2(e.ordenado > 0 ? coletaGeral(p, doOrdenado + coletavel) - coletaGeral(p, doOrdenado) : Math.max(0, coletaGeral(p, coletavel) - 250));
  const liquido = ano - seguranca - irs;
  const v = e.mensal, vi = comIva ? v * e.iva : 0, vr = comRetencao ? v * RETENCAO_RV[e.atividade] : 0;
  return { ano, comIva, comRetencao, iva, retencao, seguranca, irs, coletavel, acrescimo, liquido, acerto: retencao - irs, porRecibo: { valor: v, iva: r2(vi), retencao: r2(vr), recebe: r2(v + vi - vr) }, segurancaMes, baseMes };
}

// ——— Subsídio de desemprego ———

export interface EntradaSD { bruto: number; subsidios: boolean; idade: number; meses: number; anos20: number; perfil: Perfil; majoracao: boolean }
export type LimiteSD = "65" | "maximo" | "liquido" | "minimo" | "nenhum";
export interface ResultadoSD { referencia: number; liquidaReferencia: number; base: number; valor: number; limite: LimiteSD; dias: number; diasBase: number; diasExtra: number; temDireito: boolean; total: number; liquidoSalario: number }
const DURACAO: { ate: number; dias: [number, number, number]; extra: number }[] = [
  { ate: 29, dias: [150, 210, 330], extra: 30 }, { ate: 39, dias: [180, 330, 420], extra: 30 },
  { ate: 49, dias: [210, 360, 540], extra: 45 }, { ate: 200, dias: [270, 480, 540], extra: 60 },
];
export const DURACAO_SD = DURACAO;
export function subsidioDesemprego(e: EntradaSD): ResultadoSD {
  // A remuneração de referência junta os subsídios de férias e de Natal: 14 meses a dividir por 12
  const referencia = r2((e.bruto * (e.subsidios ? 14 : 12)) / 12);
  const liquida = (r: number) => Math.max(0, r2(r - r * 0.11 - retencaoIRS(r, e.perfil).valor));
  const liquidaReferencia = liquida(referencia);
  const base = r2(referencia * 0.65);
  const maximo = r2(2.5 * IAS), tecto = r2(0.75 * liquidaReferencia);
  let valor = base, limite: LimiteSD = "65";
  if (valor > maximo) { valor = maximo; limite = "maximo"; }
  if (valor > tecto) { valor = tecto; limite = "liquido"; }
  const minimo = Math.min(e.bruto >= SALARIO_MINIMO ? r2(1.15 * IAS) : IAS, liquidaReferencia);
  if (valor < minimo) { valor = minimo; limite = "minimo"; }
  const temDireito = e.meses >= 12 && e.bruto > 0;
  if (e.majoracao) valor = r2(valor * 1.1);
  const linha = DURACAO.find((d) => e.idade <= d.ate)!;
  const diasBase = linha.dias[e.meses < 15 ? 0 : e.meses < 24 ? 1 : 2];
  const diasExtra = Math.floor(Math.min(20, e.anos20) / 5) * linha.extra;
  const dias = diasBase + diasExtra;
  return { referencia, liquidaReferencia, base, valor, limite: temDireito ? limite : "nenhum", dias, diasBase, diasExtra, temDireito, total: r2((valor / 30) * dias), liquidoSalario: liquida(e.bruto) };
}

// ——— Compensação no fim do contrato ———

export type FimContrato = "coletivo" | "termo";
export interface TrocoFC { de: string; ate: string; anos: number; dias: number; nome: string; valor: number }
export interface ResultadoFC { trocos: TrocoFC[]; anos: number; diaria: number; valor: number; soma: number; limite: "maximo" | "minimo" | null; diasTotal: number }
const diaMs = 86_400_000;
const somaAnos = (iso: string, n: number) => { const [a, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(a + n, m - 1, d)).toISOString().slice(0, 10); };
/** Anos entre duas datas (a segunda não conta), com a fração do ano. */
export function anosEntre(de: string, ate: string): number {
  if (ate <= de) return 0;
  let n = 0;
  while (somaAnos(de, n + 1) <= ate) n++;
  const a = somaAnos(de, n), b = somaAnos(de, n + 1);
  return n + (Date.parse(ate) - Date.parse(a)) / (Date.parse(b) - Date.parse(a));
}
export function compensacao(inicio: string, fim: string, retribuicao: number, tipo: FimContrato): ResultadoFC {
  const depois = new Date(Date.parse(fim) + diaMs).toISOString().slice(0, 10);
  const r = Math.min(retribuicao, 20 * SALARIO_MINIMO), diaria = r / 30;
  const cortes: { de: string; dias: number; nome: string }[] = [];
  if (tipo === "termo") {
    cortes.push({ de: "0001-01-01", dias: 18, nome: "Até 30 de abril de 2023" }, { de: "2023-05-01", dias: 24, nome: "Desde 1 de maio de 2023" });
  } else {
    if (inicio < "2011-11-01") cortes.push({ de: "0001-01-01", dias: 30, nome: "Até 31 de outubro de 2012" }, { de: "2012-11-01", dias: 20, nome: "Até 30 de setembro de 2013" });
    else if (inicio < "2013-10-01") cortes.push({ de: "0001-01-01", dias: 20, nome: "Até 30 de setembro de 2013" });
    // 18 dias nos três primeiros anos, só se a 1 de outubro de 2013 o contrato ainda não os tinha
    const tres = somaAnos(inicio, 3);
    if (inicio < "2013-10-01" && tres > "2013-10-01") cortes.push({ de: "2013-10-01", dias: 18, nome: "Até fazer três anos" }, { de: tres, dias: 12, nome: "Até 30 de abril de 2023" });
    else cortes.push({ de: inicio < "2013-10-01" ? "2013-10-01" : "0001-01-01", dias: 12, nome: "Até 30 de abril de 2023" });
    cortes.push({ de: "2023-05-01", dias: 14, nome: "Desde 1 de maio de 2023" });
  }
  const trocos: TrocoFC[] = [];
  cortes.forEach((c, i) => {
    const de = c.de > inicio ? c.de : inicio, ateN = cortes[i + 1]?.de ?? "9999-12-31", ate = ateN < depois ? ateN : depois;
    const anos = anosEntre(inicio, ate) - anosEntre(inicio, de);
    if (ate > de && anos > 0) trocos.push({ de, ate, anos, dias: c.dias, nome: c.nome, valor: anos * c.dias * diaria });
  });
  const soma = trocos.reduce((s, t) => s + t.valor, 0);
  let valor = soma, limite: ResultadoFC["limite"] = null;
  if (tipo === "coletivo") {
    const teto = Math.min(12 * retribuicao, 240 * SALARIO_MINIMO);
    // O que se ganhou até outubro de 2012 mantém-se mesmo acima do limite, mas não cresce mais
    const antiga = inicio < "2011-11-01" ? trocos.filter((t) => t.dias === 30).reduce((s, t) => s + t.valor, 0) : 0;
    if (soma > teto) { valor = Math.max(teto, antiga); limite = "maximo"; }
    if (inicio < "2013-10-01" && valor < 3 * r) { valor = 3 * r; limite = "minimo"; }
  }
  return { trocos, anos: anosEntre(inicio, depois), diaria, valor: r2(valor), soma: r2(soma), limite, diasTotal: trocos.reduce((s, t) => s + t.anos * t.dias, 0) };
}

// ——— Idade da reforma ———

/** Em meses: 66 anos e 9 meses em 2026, 66 anos e 11 meses em 2027 e 67 anos em 2028 (Portarias n.º 358/2024/1, 476/2025/1 e 583/2026/1). */
export const IDADE_NORMAL: Record<number, number> = { 2026: 66 * 12 + 9, 2027: 66 * 12 + 11, 2028: 67 * 12 };
/** O último ano com a idade já fixada: o simulador usa-a também nos anos seguintes. */
export const ULTIMA_IDADE = Math.max(...Object.keys(IDADE_NORMAL).map(Number));
/** O corte do fator de sustentabilidade, pelo ano em que a pensão começa: 1 − 0,8237 e 1 − 0,8196. */
const FATORES: Record<number, number> = { 2026: 0.1763, 2027: 0.1804 };
export const fatorSustentabilidade = (ano: number) => FATORES[Math.min(2027, Math.max(2026, ano))];
export interface EntradaRF { nascimento: { ano: number; mes: number }; anosDescontos: number; antesDos17: boolean; hoje: { ano: number; mes: number } }
export interface PontoRF { idade: number; anos: number; ano: number; mes: number; pessoal: number; fracao: number | null; motivo: "sem direito" | "antecipada" | "antecipada-fs" | "longa" | "normal" | "bonificada"; meses: number }
/** O que acontece à pensão em cada mês possível, entre os 60 e os 70 anos (em % da pensão calculada). */
export function percursoReforma(e: EntradaRF): PontoRF[] {
  const idadeHoje = (e.hoje.ano - e.nascimento.ano) * 12 + e.hoje.mes - e.nascimento.mes;
  const pontos: PontoRF[] = [];
  /** O primeiro mês em que se chega à idade pessoal: é a partir daí que se contam os meses de aumento. */
  let chegou: number | null = null;
  for (let idade = Math.max(60 * 12, idadeHoje); idade <= 70 * 12; idade++) {
    const mm = e.nascimento.ano * 12 + (e.nascimento.mes - 1) + idade, ano = Math.floor(mm / 12), mes = (mm % 12) + 1;
    const anos = e.anosDescontos + (idade - idadeHoje) / 12;
    const aos60 = anos - (idade - 720) / 12;
    const normal = IDADE_NORMAL[Math.min(ULTIMA_IDADE, Math.max(2026, ano))];
    const pessoal = Math.max(720, normal - 4 * Math.max(0, Math.floor(anos) - 40));
    let fracao: number | null = null, motivo: PontoRF["motivo"] = "sem direito", meses = 0;
    if (anos >= 48 || (anos >= 46 && e.antesDos17)) { fracao = 1; motivo = "longa"; }
    if (idade >= pessoal && anos >= 15) {
      chegou ??= idade;
      meses = idade - chegou;
      const taxa = anos >= 40 ? 0.01 : anos >= 35 ? 0.0065 : anos >= 25 ? 0.005 : 0.0033;
      fracao = 1 + meses * taxa; motivo = meses ? "bonificada" : "normal";
    } else if (fracao === null && anos >= 40) {
      meses = pessoal - idade;
      const sem = aos60 >= 40;
      fracao = (1 - meses * 0.005) * (sem ? 1 : 1 - fatorSustentabilidade(ano)); motivo = sem ? "antecipada" : "antecipada-fs";
    }
    pontos.push({ idade, anos, ano, mes, pessoal, fracao, motivo, meses });
  }
  return pontos;
}

// ——— Certificados de Aforro, série F ———

export const PREMIOS_AFORRO = [0, 0.25, 0.25, 0.25, 0.25, 0.5, 0.5, 0.5, 0.5, 1, 1, 1.5, 1.5, 1.75, 1.75];
export interface AnoAforro { ano: number; taxa: number; premio: number; valor: number; juros: number; imposto: number }
/** Juros a cada três meses, somados ao capital já sem os 28 % de IRS; o prémio de permanência sobe com os anos. */
export function certificadosAforro(capital: number, base: number, anos = 15): AnoAforro[] {
  let v = capital, imposto = 0;
  return PREMIOS_AFORRO.slice(0, anos).map((premio, i) => {
    const taxa = base + premio, antes = v;
    for (let t = 0; t < 4; t++) { const j = (v * taxa) / 100 / 4; imposto += j * 0.28; v += j * 0.72; }
    return { ano: i + 1, taxa, premio, valor: v, juros: v - antes, imposto };
  });
}
