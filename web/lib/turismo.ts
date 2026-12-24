/** O turismo: os tipos de data/temas/turismo.json e o que é comum às secções. Sem módulos do servidor. */
export interface DadosTurismo {
  atualizado: string; anos: number[]; paises: [string, string][]; nacional: (number | null)[][]; total: number[]; concelhos: Record<string, (number | null)[]>;
  meses: string[]; mensal: Record<string, (number | null)[]>; mesesPais: string[]; residentes: number[]; estrangeiros: number[];
  viagens: { anos: number[]; dentro: number[]; fora: number[]; destinos: Record<string, (number | null)[]> };
}
export const num = (v: number, c = 0) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: c, maximumFractionDigits: c }).replace(/\u00a0| /g, "\u202f");
export const pct = (v: number, c = 0) => `${num(v, c)}\u00a0%`;
/** Milhões ou milhares, por extenso. */
export const grande = (v: number) => (v >= 1e6 ? `${num(v / 1e6, v >= 1e7 ? 0 : 1)} milhões` : v >= 1e4 ? `${num(v / 1e3)} mil` : num(v));
export const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const mesLongo = (m: string) => `${MESES[Number(m.slice(5)) - 1]} de ${m.slice(0, 4)}`;
export const mesCurto = (m: string) => `${MESES[Number(m.slice(5)) - 1].slice(0, 3)}. ${m.slice(0, 4)}`;
/** «dos alemães», «dos britânicos»: como se chama quem vem de cada país. */
export const GENTE: Record<string, string> = { GB: "britânicos", DE: "alemães", US: "norte-americanos", ES: "espanhóis", FR: "franceses", NL: "neerlandeses", BR: "brasileiros", IE: "irlandeses", IT: "italianos", CA: "canadianos", PL: "polacos", BE: "belgas", CH: "suíços", DK: "dinamarqueses", SE: "suecos", CN: "chineses", AT: "austríacos", AU: "australianos", KR: "sul-coreanos", FI: "finlandeses", CZ: "checos", RO: "romenos", NO: "noruegueses", IL: "israelitas", UA: "ucranianos", IN: "indianos", HU: "húngaros", TR: "turcos", AO: "angolanos", RU: "russos", MX: "mexicanos", AR: "argentinos", JP: "japoneses", LU: "luxemburgueses", GR: "gregos", LT: "lituanos", SK: "eslovacos", MA: "marroquinos", BG: "búlgaros", LV: "letões", SI: "eslovenos", HR: "croatas", EE: "estónios", RS: "sérvios", MT: "malteses", CY: "cipriotas", PT: "portugueses" };
/** Evento com que o quadro das partidas manda um país para o mapa. */
export const ESCOLHER_PAIS = "turismo:pais";
