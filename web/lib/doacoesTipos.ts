/** O património público doado (data/temas/doacoes.json, ver pipeline/doacoes.py). Sem módulos do servidor. */
export type TipoBem = "imoveis" | "viaturas" | "equipamento" | "consumo" | "outros";
export interface Doacao { ano: number; de: string; valor: number; data: string | null; tipo: TipoBem; para?: string; fim?: string; pessoa?: true; fora?: true }
export interface DadosDoacoes { fonte: string; pagina: string; atualizado: string; doacoes: Doacao[] }
export const TIPOS_BEM: { id: TipoBem; nome: string; cor: string }[] = [
  { id: "imoveis", nome: "Terrenos e edifícios", cor: "var(--cat-3)" }, { id: "viaturas", nome: "Viaturas", cor: "var(--cat-1)" }, { id: "equipamento", nome: "Equipamento e mobiliário", cor: "var(--cat-2)" },
  { id: "consumo", nome: "Combustível e apoio em espécie", cor: "var(--cat-5)" }, { id: "outros", nome: "Sem indicação do bem", cor: "var(--cat-0)" },
];
