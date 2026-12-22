/** O que a página da água da torneira manda para o navegador. */
export type Ramo = "AA" | "AR" | "RU";
export const RAMOS: { id: Ramo; nome: string; curto: string; cor: string }[] = [
  { id: "AA", nome: "Abastecimento de água", curto: "Água", cor: "var(--cat-1)" },
  { id: "AR", nome: "Saneamento", curto: "Saneamento", cor: "var(--cat-5)" },
  { id: "RU", nome: "Recolha do lixo", curto: "Lixo", cor: "var(--cat-2)" },
];
/** Para onde vai a água que entra na rede, em litros por cada cem. */
export const DESTINOS = [
  { id: "paga", nome: "chegam ao contador e são pagos", cor: "var(--cat-1)" },
  { id: "fugas", nome: "perdem-se em fugas e ruturas", cor: "var(--cat-3)" },
  { id: "erros", nome: "não ficam registados por erro dos contadores", cor: "var(--cat-0)" },
  { id: "gratis", nome: "são usados com autorização, sem ser cobrados", cor: "var(--cat-2)" },
  { id: "furtada", nome: "são tirados sem autorização", cor: "var(--cat-6)" },
] as const;

export interface ConcelhoAgua {
  /** Quem presta cada serviço, com o peso no concelho (%). */
  e: Partial<Record<Ramo, [string, number][]>>;
  /** O encargo anual em cada um dos anos de `anos` (euros). */
  p: Partial<Record<Ramo, (number | null)[]>>;
  /** O encargo com tarifário social, no último ano. */
  s: Partial<Record<Ramo, number>>;
  /** Como é gerida a água. */
  g: string | null;
  /** Litros em cada cem, pela ordem de DESTINOS. */
  b: number[] | null;
  /** Quantos concelhos partilham a mesma entidade da água. */
  partilha: number;
  /** Indicadores do regulador: valor e classe (3 boa, 2 mediana, 1 insatisfatória, 0 sem classe). */
  v: Record<string, [number, number]>;
}
export interface IndicadorAgua { codigo: string; ramo: Ramo; nome: string; oficial: string; unidade: string; nota: string; classes: [number, number, number] }
export interface DadosAgua { concelhos: Record<string, ConcelhoAgua>; segura: Record<string, (number | null)[]> }
export const GESTAO: { id: string; nome: string; re: RegExp }[] = [
  { id: "camara", nome: "A própria câmara", re: /servi[çc]o municipal\)/i },
  { id: "smas", nome: "Serviços municipalizados", re: /municipalizado/i },
  { id: "empresa", nome: "Empresa municipal ou intermunicipal", re: /empresa municipal/i },
  { id: "parceria", nome: "Parceria com o Estado ou empresa do Estado", re: /parceria|estatal/i },
  { id: "concessao", nome: "Concessão a uma empresa", re: /concess[ãa]o/i },
];
export const gestaoDe = (m: string | null) => (m ? GESTAO.find((g) => g.re.test(m))?.id ?? null : null);
export const somaRamos = (p: (number | null)[], quais: Ramo[]) => { let s = 0; for (const [i, r] of RAMOS.entries()) if (quais.includes(r.id)) { const v = p[i]; if (v === null || v === undefined) return null; s += v; } return s; };
