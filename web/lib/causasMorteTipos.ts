export interface Contagem { anos: number[]; M: number[]; F: number[] }
export interface GrupoCausa extends Contagem { id: string; n: string; partes: (Contagem & { n: string })[] }
export interface DadosCausas { anos: string[]; idades: string[]; grupos: GrupoCausa[]; total: Contagem; fonte: string; url: string; atualizado: string }

export const COR_CAUSA: Record<string, string> = {
  circulacao: "var(--cat-3)", tumores: "var(--cat-1)", respiracao: "var(--cat-4)", mental: "var(--cat-6)", nervoso: "var(--s-el)", endocrino: "var(--cat-5)", digestivo: "var(--cat-2)", renal: "var(--s-oliva)", infeciosas: "var(--s-castanho)",
  covid: "var(--tinta-3)", externas: "var(--cau-laranja)", nascenca: "var(--cau-rosa)", "mal-definidas": "var(--cat-0)", outras: "var(--cau-cinza)",
};
