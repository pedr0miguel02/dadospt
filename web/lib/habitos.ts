/** Os hábitos de saúde: tipos, nomes das respostas e a resposta que resume cada hábito (servem no navegador). */
export type Sexo = "T" | "1" | "2"; export type Escola = "T" | "2" | "3" | "4";
export interface Habito { id: string; anos: number[]; pessoas: number[]; v: Record<Sexo, Record<Escola, (number | null)[][]>> }
export interface DadosHabitos { atualizado: string; fonte: string; ano: number; habitos: Habito[]; idade: { anos: number[]; v: Record<Sexo, (number | null)[][]> }; regioes: { fuma: Record<string, number | null>; refrigerantes: Record<string, number | null> } }
export const SEXOS: [Sexo, string][] = [["T", "Todos"], ["1", "Homens"], ["2", "Mulheres"]];
export const ESCOLAS: [Escola, string][] = [["T", "Todos"], ["2", "Básico"], ["3", "Secundário"], ["4", "Superior"]];
export const IDADES = ["15 a 24", "25 a 34", "35 a 44", "45 a 54", "55 a 64", "65 ou mais"];
export const REGIOES: Record<string, string> = { "11": "Norte", "19": "Centro", "1D": "Oeste e Vale do Tejo", "1A": "Grande Lisboa", "1B": "Península de Setúbal", "1C": "Alentejo", "15": "Algarve", "2": "Região Autónoma dos Açores", "3": "Região Autónoma da Madeira" };
const VEZES = ["Todos os dias", "4 a 6 vezes por semana", "1 a 3 vezes por semana", "Menos de uma vez por semana", "Nunca"], DIAS = ["Nenhum dia", "1 ou 2 dias", "3 ou 4 dias", "5 ou 6 dias", "Todos os dias"];
export interface InfoHabito {
  id: string; nome: string; grupo: string; titulo: string; respostas: string[];
  /** As respostas que resumem o hábito e a frase: «{valor} fumam». */
  chave: number[]; resumo: string; curto: string;
  nota?: string;
}
const comida = (id: string, nome: string, que: string, chave: number[], resumo: string, curto: string): InfoHabito => ({ id, nome, grupo: "Alimentação", titulo: `Consumo de ${que}`, respostas: VEZES, chave, resumo, curto });
export const HABITOS: InfoHabito[] = [
  { id: "tabaco", nome: "Tabaco", grupo: "Tabaco e álcool", titulo: "Consumo de tabaco", respostas: ["Fumam todos os dias", "Fumam às vezes", "Deixaram de fumar", "Nunca fumaram"], chave: [0, 1], resumo: "fumam", curto: "Fumam", nota: "O INE assinala uma quebra de série em 2025 nos dados do tabaco: os valores não são diretamente comparáveis com os de 2014 e de 2019." },
  { id: "alcool", nome: "Álcool", grupo: "Tabaco e álcool", titulo: "Consumo de bebidas alcoólicas", respostas: ["Todos os dias", "Todas as semanas", "Todos os meses", "Menos vezes", "Nenhuma vez no último ano", "Nunca beberam"], chave: [0], resumo: "bebem álcool todos os dias", curto: "Bebem álcool todos os dias" },
  { id: "peso", nome: "Peso", grupo: "Peso", titulo: "Peso em relação à altura", respostas: ["Baixo peso", "Peso normal", "Excesso de peso, grau I", "Excesso de peso, grau II", "Obesidade"], chave: [2, 3, 4], resumo: "têm excesso de peso ou obesidade", curto: "Têm excesso de peso ou obesidade", nota: "Usa o índice de massa corporal (o peso em quilogramas a dividir pelo quadrado da altura em metros), com o peso e a altura que cada pessoa disse ter. Peso normal é um índice de 18,5 a menos de 25; obesidade é 30 ou mais. São as pessoas com 18 ou mais anos." },
  { id: "exercicio", nome: "Exercício físico", grupo: "Movimento", titulo: "Dias por semana com exercício físico", respostas: DIAS, chave: [1, 2, 3, 4], resumo: "fazem exercício físico pelo menos um dia por semana", curto: "Fazem exercício físico" },
  { id: "pe", nome: "Andar a pé", grupo: "Movimento", titulo: "Dias por semana com deslocações a pé", respostas: DIAS, chave: [1, 2, 3, 4], resumo: "deslocam-se a pé pelo menos um dia por semana", curto: "Deslocam-se a pé" },
  { id: "bicicleta", nome: "Andar de bicicleta", grupo: "Movimento", titulo: "Dias por semana com deslocações de bicicleta", respostas: DIAS, chave: [1, 2, 3, 4], resumo: "deslocam-se de bicicleta pelo menos um dia por semana", curto: "Deslocam-se de bicicleta" },
  { id: "sentado", nome: "Tempo sentado", grupo: "Movimento", titulo: "Horas por dia em que está sentado", respostas: ["Menos de 4 horas", "4 a 6 horas", "6 a 8 horas", "8 a 10 horas", "10 a 12 horas", "12 ou mais horas"], chave: [3, 4, 5], resumo: "passam 8 ou mais horas por dia sentadas", curto: "Passam 8 ou mais horas sentadas" },
  comida("fruta", "Fruta", "fruta", [0], "comem fruta todos os dias", "Comem fruta todos os dias"),
  comida("legumes", "Legumes e saladas", "legumes e saladas", [0], "comem legumes ou saladas todos os dias", "Comem legumes todos os dias"),
  comida("sopa", "Sopa", "sopa de legumes", [0], "comem sopa todos os dias", "Comem sopa todos os dias"),
  comida("leite", "Leite e derivados", "leite, iogurte e queijo", [0], "consomem leite ou derivados todos os dias", "Consomem leite ou derivados todos os dias"),
  comida("peixe", "Peixe", "peixe e marisco", [0, 1], "comem peixe quatro ou mais vezes por semana", "Comem peixe 4 ou mais vezes por semana"),
  comida("carne", "Carne vermelha", "carne vermelha", [0, 1], "comem carne vermelha quatro ou mais vezes por semana", "Comem carne vermelha 4 ou mais vezes por semana"),
  comida("aves", "Carne de aves", "carne de aves", [0, 1], "comem carne de aves quatro ou mais vezes por semana", "Comem carne de aves 4 ou mais vezes por semana"),
  comida("processada", "Carne processada", "carne processada", [0, 1], "comem carne processada quatro ou mais vezes por semana", "Comem carne processada 4 ou mais vezes por semana"),
  comida("ovos", "Ovos", "ovos", [0, 1], "comem ovos quatro ou mais vezes por semana", "Comem ovos 4 ou mais vezes por semana"),
  comida("refrigerantes", "Refrigerantes", "refrigerantes com açúcar", [0], "bebem refrigerantes com açúcar todos os dias", "Bebem refrigerantes todos os dias"),
];
/** A soma das respostas que resumem o hábito; sem valor se faltar alguma. */
export const chaveDe = (h: Habito, i: InfoHabito, s: Sexo, e: Escola, k: number): number | null => { const l = i.chave.map((c) => h.v[s][e][k]?.[c] ?? null); return l.some((v) => v === null) ? null : l.reduce<number>((a, b) => a + b!, 0); };
export const f1 = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 })}\u00a0%`;
