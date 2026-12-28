/** O orçamento da UE país a país (data/paises/orcamento-ue.json, pipeline/orcamento_ue.py), em milhões de euros. Sem ficheiros: serve no navegador. */
export interface PaisOrcamento {
  /** Recebe, paga, rendimento nacional bruto e, desde 2021, o que veio do NextGenerationEU. */
  r: number; p: number; y: number; n?: number;
  /** A despesa por área e as contribuições por origem (desde 2021). */
  a?: Record<string, number>; c?: Record<string, number>;
}
export type AnosOrcamento = Record<string, Record<string, PaisOrcamento>>;
export const AREAS_UE: { chave: string; nome: string; cor: number }[] = [
  { chave: "coesao", nome: "Coesão e regiões", cor: 1 },
  { chave: "natureza", nome: "Agricultura e ambiente", cor: 2 },
  { chave: "mercado", nome: "Inovação e mercado único", cor: 4 },
  { chave: "administracao", nome: "Administração europeia", cor: 0 },
  { chave: "solidariedade", nome: "Fundos de solidariedade", cor: 3 },
  { chave: "migracao", nome: "Migração e fronteiras", cor: 5 },
  { chave: "defesa", nome: "Segurança e defesa", cor: 6 },
  { chave: "mundo", nome: "Vizinhança e ação externa", cor: 0 },
  { chave: "fora", nome: "Outros", cor: 0 },
];
export const ORIGENS_UE: { chave: string; nome: string }[] = [
  { chave: "rnb", nome: "Contribuição sobre o rendimento nacional" },
  { chave: "iva", nome: "Contribuição do IVA" },
  { chave: "alfandega", nome: "Direitos aduaneiros" },
  { chave: "plastico", nome: "Plástico não reciclado" },
  { chave: "ajustes", nome: "Descontos concedidos a outros países" },
];
/** Milhões de euros por extenso curto: «1,14 mil M€», «834 M€». */
export const milhoes = (v: number) => { const a = Math.abs(v); return a >= 1000 ? `${(a / 1000).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 2 })} mil M€` : `${a.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: a < 10 ? 1 : 0 })} M€`; };
/** O saldo de um país: positivo quando recebe mais do que paga. */
export const saldo = (x: PaisOrcamento, comNGEU: boolean) => x.r + (comNGEU ? x.n ?? 0 : 0) - x.p;
