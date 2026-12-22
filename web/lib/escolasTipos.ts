/** As escolas do Continente (data/temas/escolas.json, ver pipeline/escolas.py). Sem módulos do servidor. */
export type NivelEscola = "b1" | "b2" | "b3" | "sc" | "sp";
/** Alunos na amostra, % que concluiu no tempo esperado, % do país com um perfil semelhante. */
export type Conclusao = [number | null, number | null, number | null];
export interface Escola { id: string; nome: string; c: string; n: Partial<Record<NivelEscola, { cte?: Conclusao[]; alunos?: (number | null)[]; pds?: Conclusao[] }>> }
interface Grupo { anos: string[]; v: [number | null, number | null][] }
export interface DadosEscolas {
  edicao: string; fonte: string; url: string; atualizado: string; anos: Record<NivelEscola, string[]>; anos_alunos: string[];
  pais: Record<NivelEscola, { cte: [number, number][]; alunos: number[]; pds?: [number, number][]; ase?: Grupo; sem_ase?: Grupo; pt?: Grupo; fora?: Grupo }>;
  concelhos: Record<string, Partial<Record<NivelEscola, Conclusao[]>>>; escolas: Escola[];
}
/** Um ponto do desenho: id, nome, concelho e, por ano, amostra, observado e esperado. */
export type PontoEscola = [string, string, string, Conclusao[]];

export const NIVEIS_ESCOLA: { id: NivelEscola; nome: string; curto: string; frase: string; anos: string }[] = [
  { id: "b1", nome: "1.º ciclo", curto: "1.º ciclo", frase: "o 1.º ciclo", anos: "quatro anos" },
  { id: "b2", nome: "2.º ciclo", curto: "2.º ciclo", frase: "o 2.º ciclo", anos: "dois anos" },
  { id: "b3", nome: "3.º ciclo", curto: "3.º ciclo", frase: "o 3.º ciclo", anos: "três anos" },
  { id: "sc", nome: "Secundário, cursos científico-humanísticos", curto: "Secundário", frase: "o secundário", anos: "três anos" },
  { id: "sp", nome: "Secundário, cursos profissionais", curto: "Profissional", frase: "o ensino profissional", anos: "três anos" },
];
/** Do que mais fica abaixo do esperado (castanho) ao que mais fica acima (azul). */
export const corDiferenca = (d: number) => (d >= 0 ? `color-mix(in oklab, #14348f ${Math.min(100, d * 6 + 14)}%, #dfe3ea)` : `color-mix(in oklab, #8a3410 ${Math.min(100, -d * 6 + 14)}%, #e8e2dc)`);
