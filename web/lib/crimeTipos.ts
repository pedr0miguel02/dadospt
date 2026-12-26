/** O crime registado (data/temas/crime.json, ver pipeline/crime.py). Sem módulos do servidor. */
export interface SerieNacional { anos: number[]; v: Record<string, (number | null)[]> }
export interface Nacionais {
  lesados: SerieNacional; suspeitos: SerieNacional; condenados: SerieNacional; naoCondenados: SerieNacional; vdLesados: SerieNacional; vdSuspeitos: SerieNacional;
  reclusosSituacao: SerieNacional; reclusosCrime: SerieNacional; reclusosSexo: SerieNacional; reclusosInstrucao: SerieNacional; arguidos: { anos: number[]; v: (number | null)[] };
  reclusosPaises: { ano: number; v: Record<string, number>; idades: Record<string, number>; serie: Record<string, Record<string, number>> };
}
/** Uma categoria em todos os concelhos: valores por ano, pela ordem dos anos. */
export interface CrimeNoMapa { n: Record<string, (number | null)[]>; t: Record<string, (number | null)[]> | null }
/** Um concelho em todas as categorias: categoria → valores por ano. */
export interface CrimeNoConcelho { n: Record<string, (number | null)[]>; t: Record<string, (number | null)[]> }

export const CRIMES: { id: string; nome: string; grupo: "tudo" | "grandes" | "concretos"; cor?: string }[] = [
  { id: "total", nome: "Todos os crimes", grupo: "tudo" },
  { id: "patrimonio", nome: "Contra o património", grupo: "grandes", cor: "var(--cat-1)" }, { id: "pessoas", nome: "Contra as pessoas", grupo: "grandes", cor: "var(--cat-3)" }, { id: "sociedade", nome: "Contra a vida em sociedade", grupo: "grandes", cor: "var(--cat-5)" },
  { id: "avulsa", nome: "Legislação avulsa, como o tráfico de droga", grupo: "grandes", cor: "var(--cat-2)" }, { id: "estado", nome: "Contra o Estado", grupo: "grandes", cor: "var(--cat-6)" }, { id: "animais", nome: "Contra animais de companhia", grupo: "grandes", cor: "var(--s-castanho)" },
  { id: "identidade", nome: "Contra a identidade cultural e a integridade pessoal", grupo: "grandes", cor: "var(--cat-0)" },
  { id: "veiculo", nome: "Furto de veículos e em veículos", grupo: "concretos", cor: "var(--cat-1)" }, { id: "domestica", nome: "Violência doméstica entre casais", grupo: "concretos", cor: "var(--cat-3)" }, { id: "ofensa", nome: "Ofensa à integridade física simples", grupo: "concretos", cor: "var(--cat-6)" },
  { id: "alcool", nome: "Condução com 1,2 g/l ou mais de álcool", grupo: "concretos", cor: "var(--cat-5)" }, { id: "sem-carta", nome: "Condução sem habilitação legal", grupo: "concretos", cor: "var(--cat-2)" }, { id: "esticao", nome: "Roubo por esticão e na via pública", grupo: "concretos", cor: "var(--cat-4)" },
  { id: "integridade", nome: "Contra a integridade física", grupo: "concretos", cor: "var(--cat-3)" }, { id: "homicidio", nome: "Homicídio voluntário consumado", grupo: "concretos", cor: "var(--s-castanho)" },
];
export const nomeCrime = (id: string) => CRIMES.find((c) => c.id === id)?.nome ?? id;
