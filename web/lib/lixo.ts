/** O lixo: os tipos de data/temas/lixo.json, as cores dos contentores e a composição medida pela APA. Sem módulos do servidor. */
/** `m`: toneladas de papel, vidro, embalagens, biorresíduos e outros recolhidos em separado; `i` e `s`: recolha indiferenciada e seletiva; `d`: destinos. */
export interface LixoLugar { kg: number; t: number; i: number; s: number; m: number[]; d: number[] }
export interface DadosLixo {
  atualizado: string; ano: number; contentores: string[]; destinos: string[]; concelhos: Record<string, LixoLugar>;
  anos: number[]; /** Milhares de toneladas: aterro, queima com energia, reciclagem de materiais, compostagem e digestão. */ destino: number[][];
  paises: Record<string, { a: number; kg: number; d: number[] }>; embalagens: { anos: number[]; pt: Record<string, (number | null)[]>; ue: Record<string, (number | null)[]> };
}
export const num = (v: number, c = 0) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: c, maximumFractionDigits: c }).replace(/\u00a0| /g, "\u202f");
export const pct = (v: number, c = 0) => `${num(v, c)}\u00a0%`;
export const CONTENTORES = [{ n: "Papel e cartão", cor: "#1764f2" }, { n: "Vidro", cor: "#0e9384" }, { n: "Embalagens", cor: "#ffc72e" }, { n: "Restos de comida e jardins", cor: "#9a5b2e" }, { n: "Volumosos e outros", cor: "#f2593d" }];
export const COMUM = { n: "Lixo indiferenciado", cor: "#33415e" };
export const DESTINOS = [{ n: "Aterro", curto: "Aterro", cor: "#7a4a2b" }, { n: "Incineração, com produção de eletricidade", curto: "Incineração", cor: "#f2593d" }, { n: "Reciclagem de materiais", curto: "Reciclagem", cor: "#1764f2" }, { n: "Compostagem e digestão", curto: "Compostagem", cor: "#0e9384" }];
/** Composição física do lixo do Continente em 2024, em percentagem do peso (APA, Relatório Anual Resíduos Urbanos 2024, figuras 5 e 6): [fração, cor, tudo o que se produz, só a recolha indiferenciada]. */
export const COMPOSICAO: [string, string, number, number][] = [
  ["Restos de comida e de jardim", "#9a5b2e", 40.69, 46.69], ["Têxteis sanitários", "#c3d3f5", 9.15, 11.77], ["Plástico", "#ffc72e", 10.49, 10.55], ["Finos, com menos de 2 cm", "#a59a8c", 7.05, 8.78], ["Papel e cartão", "#1764f2", 8.88, 6.07],
  ["Roupa e outros têxteis", "#8a5bd6", 4.55, 5.83], ["Vidro", "#0e9384", 6.67, 3.8], ["Compósitos", "#ff9f80", 2.86, 3.02], ["Metais", "#6b7a90", 1.4, 1.45], ["Volumosos", "#f2593d", 3.91, 0.05], ["Madeira", "#c98f56", 1.35, 0.68], ["Outros e perigosos", "#3c4a63", 3.02, 1.31],
];
/** Metas de reciclagem das embalagens para o fim de 2025 (Diretiva 94/62/CE, na redação de 2018). */
export const EMBALAGENS = [
  { k: "W150101", n: "Papel e cartão", meta: 75 }, { k: "W150107", n: "Vidro", meta: 70 }, { k: "W15010402", n: "Aço", meta: 70 }, { k: "W15010401", n: "Alumínio", meta: 50 }, { k: "W150102", n: "Plástico", meta: 50 }, { k: "W150103", n: "Madeira", meta: 25 },
];
