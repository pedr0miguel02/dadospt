/** As taxas fixadas na lei que os simuladores usam (data/imi/taxas-legais.json, pipeline/taxas_legais.py). */
export interface Escalao { ate: number | null; taxa: number; unica: boolean }
export interface TaxasIMT {
  hpp: Escalao[];
  hpp_jovem: Escalao[];
  habitacao: Escalao[];
  rusticos: number;
  outros_urbanos: number;
  nao_residentes?: number;
}
export interface TaxasSelo {
  aquisicao_imoveis: number;
  credito: { mes: number; ano: number; cinco_anos: number };
  credito_consumo: { mes: number; ano: number; cinco_anos: number };
  juros: number;
  comissoes: number;
}
export interface TaxasLegais { imt: TaxasIMT; selo: TaxasSelo; fontes: { imt: string; selo: string }; fonte: string; atualizado: string; lido: string }
