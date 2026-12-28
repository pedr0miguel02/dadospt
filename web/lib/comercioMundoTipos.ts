/** Os tipos e os nomes da página do comércio com o mundo. Sem leitura de ficheiros: serve ao servidor e ao navegador. */
export type Sentido = "exp" | "imp";
export type Setor = "veiculos" | "maquinas" | "energia" | "quimica" | "floresta" | "moda" | "metais" | "comida" | "outros";
export const SETORES: Record<Setor, { nome: string; curto: string; cor: string }> = {
  veiculos: { nome: "Veículos", curto: "Veículos", cor: "#1764f2" }, maquinas: { nome: "Máquinas e eletrónica", curto: "Máquinas", cor: "#0b2257" }, energia: { nome: "Energia", curto: "Energia", cor: "#8a5a2b" },
  quimica: { nome: "Medicamentos, química e plásticos", curto: "Química", cor: "#0e9384" }, floresta: { nome: "Papel, cortiça, madeira e móveis", curto: "Floresta", cor: "#e0a100" }, moda: { nome: "Roupa, calçado e têxteis", curto: "Moda", cor: "#d6457f" },
  metais: { nome: "Metais, pedra, vidro e cerâmica", curto: "Metais e pedra", cor: "#7a8799" }, comida: { nome: "Alimentação, bebidas e tabaco", curto: "Alimentação", cor: "#f2593d" }, outros: { nome: "Outros", curto: "", cor: "#b9c2d0" },
};
/** Um produto: exportações e importações por ano, em milhões de euros, e os países com que mais se troca no último ano. */
export interface Familia { id: string; nome: string; setor: Setor; exp: number[]; imp: number[]; paraOnde: [string, number][]; deOnde: [string, number][] }
export interface PaisComercio { nome: string; exp: number[]; imp: number[]; topExp: string[]; topImp: string[] }
export interface ConcelhoComercio { exp: number; imp: number; fam: [string, number][] }
export const milhoes = (v: number, casas = v < 10 ? 1 : 0) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 0, maximumFractionDigits: casas });
/** 4565 → «4565 milhões de euros»; 0,4 → «400 mil euros». */
export const euros = (v: number) => (v >= 1 ? `${milhoes(v)} ${v < 1.95 && v >= 0.95 ? "milhão" : "milhões"} de euros` : `${Math.round(v * 1000).toLocaleString("pt-PT", { useGrouping: "always" })} mil euros`);
export const curtos = (v: number) => (v >= 1 ? `${milhoes(v)} M€` : `${Math.round(v * 1000).toLocaleString("pt-PT", { useGrouping: "always" })} mil €`);
