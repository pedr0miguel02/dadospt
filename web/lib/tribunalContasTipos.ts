/** Os relatórios do Tribunal de Contas (data/temas/tribunal-contas.json, ver pipeline/tribunal_contas.py). Sem módulos do servidor. */
export type Especie = "a" | "e" | "i" | "r" | "o";
export type TemaTC = "autarquias" | "saude" | "fundos" | "obras" | "educacao" | "social" | "financas" | "soberania" | "ambiente" | "cultura" | "outros";
/** [ano, espécie, número, data, secção, título, endereço (sem o começo comum), tema, código do concelho ou vazio] */
export type LinhaTC = [number, Especie, string, string | null, string, string, string, TemaTC, string];
export const COMUM_TC = "https://www.tcontas.pt/pt-pt/ProdutosTC/Relatorios/";
export const GRUPOS_TC: { id: string; nome: string; especies: Especie[] }[] = [
  { id: "auditorias", nome: "Auditorias", especies: ["a"] }, { id: "contas", nome: "Contas verificadas", especies: ["e", "i"] }, { id: "responsabilidades", nome: "Responsabilidades", especies: ["r"] },
  { id: "orcamento", nome: "Execução do orçamento", especies: ["o"] }, { id: "todos", nome: "Tudo", especies: ["a", "e", "i", "r", "o"] },
];
export const TEMAS_TC: { id: TemaTC; nome: string; cor: string }[] = [
  { id: "autarquias", nome: "Câmaras e freguesias", cor: "var(--cat-1)" }, { id: "saude", nome: "Saúde", cor: "var(--cat-3)" }, { id: "educacao", nome: "Educação e ciência", cor: "var(--cat-5)" }, { id: "financas", nome: "Orçamento, impostos e contratos", cor: "var(--cat-2)" },
  { id: "fundos", nome: "Fundos europeus", cor: "var(--cat-4)" }, { id: "soberania", nome: "Justiça, defesa e governo", cor: "var(--s-el)" }, { id: "obras", nome: "Obras e transportes", cor: "var(--tct-laranja)" }, { id: "social", nome: "Emprego e segurança social", cor: "var(--cat-6)" },
  { id: "ambiente", nome: "Ambiente, agricultura e energia", cor: "var(--s-oliva)" }, { id: "cultura", nome: "Cultura e desporto", cor: "var(--s-castanho)" }, { id: "outros", nome: "Outros serviços e empresas", cor: "var(--cat-0)" },
];
export const SECCOES_TC: Record<string, string> = { "1": "1.ª Secção", "2": "2.ª Secção", "3": "3.ª Secção", A: "Secção Regional dos Açores", M: "Secção Regional da Madeira" };
