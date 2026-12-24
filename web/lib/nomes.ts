/** Os nomes dos bebés: os tipos de data/temas/nomes.json e o que é comum às secções. Sem módulos do servidor. */
export type Sexo = "f" | "m";
export type Contagem = [string, number];
/** Os dez primeiros de um ano que o IRN ainda não publicou por completo: contam até ao mês `ate`, num total de `mil` milhares de bebés. */
export type Recente = { ate: string; mil: number } & Record<Sexo, Contagem[]>;
export interface DadosNomes { ano: number; f: Contagem[]; m: Contagem[]; topo: Record<Sexo, Record<string, Contagem[]>>; recente: Record<string, Recente>; lista: { data: string; f: string[]; m: string[] }; recusados: { data: string; n: string[] } }
export const num = (v: number, c = 0) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: c, maximumFractionDigits: c }).replace(/\u00a0| /g, "\u202f");
export const pct = (v: number, c = 0) => `${num(v, c)}\u00a0%`;
/** Sem acentos nem maiúsculas, para procurar. */
export const chave = (n: string) => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
export const LETRAS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
/** Evento com que a parede, o alfabeto e as fitas mandam um nome para a pulseira do cimo da página. */
export const ESCOLHER = "nome:escolher";
export const escolher = (nome: string) => { window.dispatchEvent(new CustomEvent(ESCOLHER, { detail: nome })); document.getElementById("nom-pulseira")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); };
