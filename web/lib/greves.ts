/** Os avisos prévios de greve: tipos e nomes (servem no navegador). */
export interface AnoGreve { ano: number; avisos: number; see?: number; minimos?: number; despachos?: number; ces?: number; acordos?: number; /** O último mês com dados, no ano em curso. */ ate?: number }
export interface DadosGreves { atualizado: string; fonte: string; anos: AnoGreve[]; meses: { m: string; avisos: number; see: number; minimos: number; despachos: number; ces: number; acordos: number }[]; setores: { ano: number; de: "anual" | "trimestral"; ate?: number; v: Record<string, number> }[] }
export const MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const ATIVIDADES: Record<string, string> = {
  A: "Agricultura e pesca", B: "Indústrias extrativas", C: "Indústria transformadora", D: "Eletricidade e gás", E: "Água e resíduos", F: "Construção", G: "Comércio", H: "Transportes e armazenagem", I: "Alojamento e restauração",
  J: "Informação e comunicação", K: "Banca e seguros", L: "Imobiliário", M: "Consultoria e atividades técnicas", N: "Limpeza, segurança e outros serviços de apoio", O: "Administração pública", P: "Educação", Q: "Saúde e apoio social", R: "Artes, espetáculos e desporto", S: "Outros serviços", T: "Trabalho doméstico", U: "Organismos internacionais",
};
export const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" });
export const p = (v: number, c = 0) => `${v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: c, maximumFractionDigits: c })}\u00a0%`;
