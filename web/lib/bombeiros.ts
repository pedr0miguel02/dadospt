/** Os bombeiros: tipos e nomes (servem no navegador). */
type L = (number | null)[];
export interface DadosBombeiros {
  atualizado: string; fonte: string; anos: number[]; bombeiros: number[]; corpos: number[];
  perfil: { anos: number[]; homens: number[]; mulheres: number[]; profissionais: number[]; voluntarios: number[]; idades: { ate25: number[]; "26a50": number[]; "51mais": number[] }; escola: { nenhum: number[]; basico: number[]; secundario: number[]; superior: number[] } };
  servicos: Record<"total" | "florestais" | "incendios" | "prehospitalar" | "acidentes" | "infraestruturas" | "conflitos" | "industriais" | "outros" | "outros2", L>;
  /** Milhares de euros. */
  contas: Record<"investimentos" | "gastos" | "mercadorias" | "fornecimentos" | "pessoal" | "outrosGastos" | "financiamento" | "rendimentos" | "vendas" | "servicos" | "propria" | "subsidios" | "outrosRendimentos" | "naoEspecificados", L>;
  /** Bombeiros, corpos de bombeiros, bombeiros há dez anos e em 1998. */
  concelhos: Record<string, [number | null, number | null, number | null, number | null]>;
}
export type Viatura = "ambulancia" | "autotanque" | "carrinha";
export const SERVICOS: { nome: string; de: (keyof DadosBombeiros["servicos"])[]; v: Viatura }[] = [
  { nome: "Assistência pré‑hospitalar", de: ["prehospitalar"], v: "ambulancia" },
  { nome: "Acidentes com meios de transporte", de: ["acidentes"], v: "autotanque" },
  { nome: "Incêndios", de: ["florestais", "incendios"], v: "autotanque" },
  { nome: "Infraestruturas e vias", de: ["infraestruturas"], v: "carrinha" },
  { nome: "Conflitos legais", de: ["conflitos"], v: "carrinha" },
  { nome: "Situações tecnológicas e industriais", de: ["industriais"], v: "autotanque" },
  { nome: "Outros serviços de proteção civil", de: ["outros2"], v: "carrinha" },
  { nome: "Outros serviços prestados", de: ["outros"], v: "carrinha" },
];
