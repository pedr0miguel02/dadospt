/**
 * IMT e imposto do selo na compra de uma casa (ou de outro imóvel), com as taxas do Código do IMT
 * (artigo 17.º) e da Tabela Geral do Imposto do Selo, lidas do Portal das Finanças.
 *
 * - Habitação: escalões progressivos (o mesmo que a taxa média do escalão anterior mais a taxa
 *   marginal do excedente, como diz o n.º 3 do artigo 17.º) e, nos dois últimos, uma taxa única
 *   sobre o valor todo.
 * - Jovens até 35 anos na primeira casa própria e permanente: a tabela da alínea b) e, no imposto do
 *   selo, uma dedução até ao imposto que corresponderia ao 1.º escalão dessa tabela (artigo 7.º-A do
 *   Código do Imposto do Selo). Num casal em que só um tem direito, cada um paga metade, com a sua
 *   tabela aplicada ao valor total (artigo 9.º, n.º 4, e artigo 17.º, n.º 6, do Código do IMT).
 * - Regiões autónomas: os escalões são 25 % mais altos, como nas tabelas práticas da AT.
 * - Não residentes: taxa de 7,5 % na habitação, sem isenções (artigo 17.º, n.º 10, desde 2026).
 */
import type { Escalao, TaxasIMT, TaxasSelo } from "./taxasLegaisTipos";

export type TipoImovel = "hpp" | "habitacao" | "outros_urbanos" | "rusticos";
export type Jovem = "nao" | "todos" | "metade";

const c = (v: number) => Math.round(v * 100) / 100;

/** Os escalões das regiões autónomas: os do continente acrescidos de 25 % (arredondados ao euro). */
export function escaloesRegioes(e: Escalao[]): Escalao[] {
  return e.map((x) => ({ ...x, ate: x.ate === null ? null : Math.round(x.ate * 1.25) }));
}

export interface ParteIMT { de: number; ate: number; taxa: number; imposto: number }
/** O IMT de um valor numa tabela de escalões, com as partes (para o gráfico da escada). */
export function imtTabela(valor: number, e: Escalao[]): { imposto: number; partes: ParteIMT[]; unica: boolean } {
  if (valor <= 0) return { imposto: 0, partes: [], unica: false };
  const k = e.findIndex((x) => x.ate === null || valor <= x.ate);
  const esc = e[k < 0 ? e.length - 1 : k];
  if (esc.unica) return { imposto: c((valor * esc.taxa) / 100), partes: [{ de: 0, ate: valor, taxa: esc.taxa, imposto: c((valor * esc.taxa) / 100) }], unica: true };
  const partes: ParteIMT[] = [];
  let anterior = 0, total = 0;
  for (const x of e.slice(0, k + 1)) {
    const ate = Math.min(valor, x.ate ?? valor);
    const imposto = ((ate - anterior) * x.taxa) / 100;
    partes.push({ de: anterior, ate, taxa: x.taxa, imposto: c(imposto) });
    total += imposto;
    anterior = ate;
    if (ate >= valor) break;
  }
  return { imposto: c(total), partes, unica: false };
}

export interface DadosCompra {
  valor: number;
  tipo: TipoImovel;
  regioes: boolean;
  jovem: Jovem;
  naoResidente: boolean;
  /** Empréstimo para a compra (0 se não houver) e o prazo, em anos. */
  credito: number;
  prazoAnos: number;
}
export interface ResultadoCompra {
  imt: number;
  /** O IMT sem o benefício dos jovens (para mostrar quanto se poupa). */
  imtSemJovem: number;
  partes: ParteIMT[];
  unica: boolean;
  taxaFixa: number | null;
  seloCompra: number;
  seloCompraSemJovem: number;
  seloCredito: number;
  total: number;
  /** A tabela usada, para o texto. */
  tabela: "hpp" | "hpp_jovem" | "habitacao" | "metade" | "fixa";
}

export function calcularCompra(d: DadosCompra, imt: TaxasIMT, selo: TaxasSelo): ResultadoCompra {
  const ajustar = (e: Escalao[]) => (d.regioes ? escaloesRegioes(e) : e);
  const habitacao = d.tipo === "hpp" || d.tipo === "habitacao";
  const seloBruto = c((d.valor * selo.aquisicao_imoveis) / 100);
  let r: Omit<ResultadoCompra, "seloCompra" | "seloCompraSemJovem" | "seloCredito" | "total">;
  let quotaJovem = 0;
  if (habitacao && d.naoResidente && imt.nao_residentes) {
    const v = c((d.valor * imt.nao_residentes) / 100);
    r = { imt: v, imtSemJovem: v, partes: [{ de: 0, ate: d.valor, taxa: imt.nao_residentes, imposto: v }], unica: true, taxaFixa: imt.nao_residentes, tabela: "fixa" };
  } else if (d.tipo === "outros_urbanos" || d.tipo === "rusticos") {
    const t = d.tipo === "rusticos" ? imt.rusticos : imt.outros_urbanos;
    const v = c((d.valor * t) / 100);
    r = { imt: v, imtSemJovem: v, partes: [{ de: 0, ate: d.valor, taxa: t, imposto: v }], unica: true, taxaFixa: t, tabela: "fixa" };
  } else if (d.tipo === "habitacao") {
    const t = imtTabela(d.valor, ajustar(imt.habitacao));
    r = { imt: t.imposto, imtSemJovem: t.imposto, partes: t.partes, unica: t.unica, taxaFixa: null, tabela: "habitacao" };
  } else {
    const normal = imtTabela(d.valor, ajustar(imt.hpp));
    if (d.jovem === "nao") {
      r = { imt: normal.imposto, imtSemJovem: normal.imposto, partes: normal.partes, unica: normal.unica, taxaFixa: null, tabela: "hpp" };
    } else {
      const jov = imtTabela(d.valor, ajustar(imt.hpp_jovem));
      quotaJovem = d.jovem === "todos" ? 1 : 0.5;
      const valor = d.jovem === "todos" ? jov.imposto : c(0.5 * jov.imposto + 0.5 * normal.imposto);
      r = { imt: valor, imtSemJovem: normal.imposto, partes: d.jovem === "todos" ? jov.partes : normal.partes, unica: d.jovem === "todos" ? jov.unica : normal.unica, taxaFixa: null, tabela: d.jovem === "todos" ? "hpp_jovem" : "metade" };
    }
  }
  // A dedução dos jovens no imposto do selo, até ao imposto do 1.º escalão da tabela dos jovens (proporcional à quota)
  const limite = ajustar(imt.hpp_jovem)[0].ate ?? 0;
  const deducao = quotaJovem > 0 ? Math.min(seloBruto * quotaJovem, c(((limite * selo.aquisicao_imoveis) / 100) * quotaJovem)) : 0;
  const seloCompra = c(seloBruto - deducao);
  const prazoMeses = Math.round(d.prazoAnos * 12);
  const taxaCredito = d.prazoAnos >= 5 ? selo.credito.cinco_anos : d.prazoAnos >= 1 ? selo.credito.ano : selo.credito.mes * Math.max(1, prazoMeses);
  const seloCredito = d.credito > 0 ? c((d.credito * taxaCredito) / 100) : 0;
  return { ...r, seloCompra, seloCompraSemJovem: seloBruto, seloCredito, total: c(r.imt + seloCompra + seloCredito) };
}
