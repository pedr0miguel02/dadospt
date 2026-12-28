/** As empresas criadas, dissolvidas e insolventes: os tipos de data/temas/empresas.json e as contas que o navegador também faz. */
export interface DadosEmpresas {
  atualizado: string; fonte: string;
  registos: { meses: string[]; constituidas: number[]; dissolvidas: number[]; mesesConcelhos: string[]; concelhos: Record<string, [number[], number[]]>; setores: { id: string; nome: string; constituidas: number[]; dissolvidas: number[] }[] };
  insolvencias: { trimestres: string[]; numero: number[]; setores: Record<string, number> };
  /** De cada 100 empresas criadas em `nascidas`, quantas estavam ativas 1, 2, 3… anos depois. */
  sobrevivencia: { nascidas: number; ultimo: number; setores: Record<string, number[]>; paises: Record<string, number>; ativas: Record<string, number>; criadas: Record<string, number>; encerradas: Record<string, number> };
}
export const TOTAL_NACE = "B-S_X_O_S94";
/** As atividades da rua, com o nome por que são conhecidas. */
export const ATIVIDADES: [string, string][] = [
  [TOTAL_NACE, "Todas as atividades"], ["G47", "Comércio a retalho"], ["I56", "Restaurantes e cafés"], ["I55", "Alojamento turístico"], ["F", "Construção"], ["C", "Indústria"], ["C10-C12", "Indústria alimentar"], ["H", "Transportes"], ["J62", "Informática"],
  ["L", "Imobiliário"], ["M69", "Advocacia e contabilidade"], ["N", "Serviços administrativos"], ["P", "Educação"], ["Q86", "Saúde"], ["R", "Artes, desporto e recreio"], ["S96", "Cabeleireiros e outros serviços pessoais"],
];
export const num = (v: number, c = 0) => v.toLocaleString("pt-PT", { minimumFractionDigits: c, maximumFractionDigits: c, useGrouping: "always" }).replace(/\u00a0| /g, "\u00a0");
export const pct = (v: number, c = 1) => `${v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: c, maximumFractionDigits: c })}\u00a0%`;
export const soma = (l: number[]) => l.reduce((a, b) => a + b, 0);
export const ultimos12 = (l: number[]) => soma(l.slice(-12));
/** Que lojas da rua continuam abertas: a ordem por que fecham é sempre a mesma, espalhada pela rua. */
export const ORDEM = Array.from({ length: 100 }, (_, i) => i).sort((a, b) => ((a * 61 + 17) % 101) - ((b * 61 + 17) % 101));
/** Os totais de cada ano com os doze meses publicados. */
export function porAno(meses: string[], v: number[]): { ano: number; v: number }[] {
  const m = new Map<number, number[]>();
  meses.forEach((x, i) => { const a = +x.slice(0, 4); if (!m.has(a)) m.set(a, []); m.get(a)!.push(v[i]); });
  return [...m].filter(([, l]) => l.length === 12).map(([ano, l]) => ({ ano, v: soma(l) }));
}
