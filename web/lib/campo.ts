/** Do campo à mesa: os tipos de data/temas/campo.json, os alimentos e os grupos. Sem módulos do servidor. */
export interface SerieMesa { de: number; /** Grau de autoaprovisionamento, em percentagem, ano a ano. */ g: (number | null)[]; /** Consumo por pessoa e por ano. */ c: (number | null)[] | null }
export interface Cultura { n: string; t: number; r: number[] }
export interface Produto { c: string; n: string; v: number[]; i: number[]; d: [string, number][] }
export interface DadosCampo {
  atualizado: string; mesa: Record<string, SerieMesa>; calorias: { anos: number[]; grupos: (number | null)[][]; total: number[] }; culturas: { ano: number; regioes: string[]; lista: Cultura[] };
  vinho: { anos: number[]; concelhos: Record<string, number[]>; pais: number[]; tipos: { tinto: number; branco: number; licoroso: number } }; azeite: { anos: number[]; pais: (number | null)[]; regioes: Record<string, number> }; comercio: { anos: number[]; produtos: Produto[] };
}
export const num = (v: number, c = 0) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: c, maximumFractionDigits: c }).replace(/\u00a0| /g, "\u202f");
export const pct = (v: number, c = 0) => `${num(v, c)}\u00a0%`;
/** Os pratos da mesa, pela ordem em que se sentam. `de`: «do trigo», «da batata»; `un`: a unidade do consumo por pessoa. */
export const PRATOS: { k: string; n: string; de: string; un?: string }[] = [
  { k: "pao", n: "Trigo para pão", de: "do trigo", un: "kg de cereal de trigo" }, { k: "batata", n: "Batata", de: "da batata" }, { k: "feijao", n: "Feijão", de: "do feijão seco" }, { k: "acucar", n: "Açúcar", de: "do açúcar" },
  { k: "vaca", n: "Carne de vaca", de: "da carne de vaca", un: "kg" }, { k: "porco", n: "Carne de porco", de: "da carne de porco", un: "kg" }, { k: "frango", n: "Frango e outras aves", de: "da carne de aves", un: "kg" }, { k: "ovos", n: "Ovos", de: "dos ovos", un: "kg" },
  { k: "leite", n: "Leite", de: "do leite", un: "kg" }, { k: "queijo", n: "Queijo", de: "do queijo", un: "kg" }, { k: "uva", n: "Uva de mesa", de: "da uva de mesa", un: "kg" }, { k: "maca", n: "Maçã", de: "da maçã", un: "kg" },
  { k: "laranja", n: "Laranja", de: "da laranja", un: "kg" }, { k: "vinho", n: "Vinho", de: "do vinho", un: "litros" }, { k: "pera", n: "Pera", de: "da pera", un: "kg" }, { k: "azeite", n: "Azeite", de: "do azeite", un: "kg" },
];
export const GRUPOS: [string, string][] = [["Cereais e arroz", "#e0a72f"], ["Batata e outras raízes", "#b98a5a"], ["Açúcar e mel", "#ff9f80"], ["Feijão e grão", "#8a4b2a"], ["Legumes", "#0e9384"], ["Fruta", "#7ab648"], ["Carne", "#c43f22"], ["Ovos", "#ffc72e"], ["Leite, queijo e iogurte", "#8db6fa"], ["Peixe e marisco", "#1764f2"], ["Óleos e gorduras", "#5d6b1f"], ["Cacau e café", "#5a3a22"]];
export const CORES_PRODUTOS: Record<string, string> = { "2204": "#8c1c3f", "45": "#c98f56", "1509": "#7b8b1e", "08": "#ff8a2b", "03": "#1764f2", "1604": "#6a9cf7", "2002": "#e0301e", "02": "#f79a8a", "07": "#0e9384", "0406": "#ffc72e", "2203": "#5a3a22" };
