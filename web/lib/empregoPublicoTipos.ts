/** Os tipos e os nomes da página «Quem trabalha para o Estado». Sem leitura de ficheiros: serve ao servidor e ao navegador. */
export type Familia = "servicos" | "educacao" | "saude" | "seguranca" | "direcao" | "justica";
export const FAMILIAS: Record<Familia, { nome: string; cor: string }> = {
  servicos: { nome: "Serviços e apoio", cor: "#0b2257" }, educacao: { nome: "Educação e ciência", cor: "#1764f2" }, saude: { nome: "Saúde", cor: "#0a6257" },
  seguranca: { nome: "Defesa e segurança", cor: "#c93418" }, direcao: { nome: "Direção e eleitos", cor: "#ffffff" }, justica: { nome: "Justiça", cor: "#744210" },
};
/** Um grupo da praça: quantos homens e mulheres tem em cada trimestre. */
export interface Grupo { id: string; nome: string; cor: string; h: number[]; m: number[] }
export interface Vista { id: string; nome: string; grupos: Grupo[] }
/** `v`: quantas pessoas no fim de cada ano e, no último valor, no trimestre mais recente. */
export interface Carreira { id: string; nome: string; familia: Familia; v: number[]; base: (number | null)[]; ganho: (number | null)[]; h: number; m: number }
export interface Fluxo { ano: number; recrutados: number; definitivas: number; reformas: number }
export interface Area { nome: string; de: number; ate: number; /** Uma área do Governo (e não uma autarquia ou região). */ governo?: boolean }
export const NOME_TRIMESTRE = (t: string) => { const [a, m] = t.split("-"); return `${{ "03": "março", "06": "junho", "09": "setembro", "12": "dezembro" }[m]} de ${a}`; };
