/** A geologia: os tipos de data/geologia/*.json (scripts/preparar-geologia.py), as cores das idades e os nomes das rochas. Sem módulos do servidor. */

/** `r`: tipo de rocha; `s`: sistema em que acabou de se formar; `s0`: em que começou; `ma`: há quantos milhões de anos acabou. */
export interface Unidade { r: number; s: number; s0: number; ma: number; n: string; km2: number }
/** [nome, começo, fim], em milhões de anos. */
export type Sistema = [string, number, number];
/** [nome, x, y, código do concelho]; nas ilhas, longitude e latitude e sem concelho. */
export type Sitio = [string, number, number, string | null];
export interface DadosGeologia { sistemas: Sistema[]; classes: string[]; unidades: Unidade[]; concelhos: [string, [number, number][]][]; sitios: Sitio[]; area: number }
export interface MapaGeologia { unidades: string[]; falhas: { f: string; c: string }; contorno: string }
/** [vulcão, ano, fim, índice de explosividade, no fundo do mar, sítio] */
export type Erupcao = [string, number, number | null, number | null, 0 | 1, string | null];

export const TERRA_MA = 4567;
/** Uma cor por sistema: quanto mais antigo o chão, mais escuro, como lava que foi arrefecendo. */
export const IDADES = ["#2a1140", "#45195c", "#652271", "#862d7a", "#a63b77", "#c44d6d", "#dc6460", "#ec7f55", "#f59b50", "#fab655", "#fccd66", "#fde285", "#fff3b8"];
export interface Rocha { k: string; nome: string; cor: string; /** A cor dos grãos e das camadas. */ tinta: string; como: string }
export const ROCHAS: Rocha[] = [
  { k: "areia", nome: "Areias, argilas e cascalhos", cor: "#f4d58a", tinta: "#c79a3f", como: "Materiais depositados por rios, pelo mar e pelo vento. Muitos ainda não se consolidaram em rocha." },
  { k: "calcario", nome: "Calcários e margas", cor: "#bcdcf2", tinta: "#5f97c2", como: "Formaram‑se no fundo de mares quentes e pouco profundos, com conchas e esqueletos. A água dissolve‑os e forma grutas." },
  { k: "arenito", nome: "Arenitos e argilitos", cor: "#e9a26b", tinta: "#b0602c", como: "Areias e lamas de rios antigos, compactadas até formarem rocha. Incluem os arenitos vermelhos do Algarve e de Coimbra." },
  { k: "xisto", nome: "Xistos, quartzitos e grauvaques", cor: "#8fa59a", tinta: "#4d6459", como: "Lamas do fundo do mar transformadas pela pressão e pelo calor de uma colisão de continentes. Dividem‑se em lâminas." },
  { k: "granito", nome: "Granitos", cor: "#f0a8a0", tinta: "#8d4a4a", como: "Magma que arrefeceu lentamente a quilómetros de profundidade. Está à superfície porque as rochas acima foram removidas pela erosão." },
  { k: "gnaisse", nome: "Gnaisses", cor: "#c9a6cf", tinta: "#6f4a7c", como: "Rochas antigas transformadas por temperaturas e pressões muito elevadas. As bandas resultam da orientação dos minerais." },
  { k: "gabro", nome: "Gabros e rochas ultrabásicas", cor: "#5f7d5c", tinta: "#26402a", como: "Rochas com origem no interior da Terra. Em Trás‑os‑Montes há fragmentos do fundo de um oceano desaparecido." },
  { k: "vulcanica", nome: "Rochas vulcânicas", cor: "#5b5566", tinta: "#d9644a", como: "Lava e cinzas consolidadas. Existem na região de Lisboa e na Faixa Piritosa, no Alentejo, onde estão associadas às minas de cobre." },
  { k: "marmore", nome: "Mármores", cor: "#f6efe9", tinta: "#d3a6a0", como: "Calcários transformados pelo calor e pela pressão. São as rochas de Estremoz, Borba e Vila Viçosa." },
  { k: "sienito", nome: "Sienitos", cor: "#8fc4bd", tinta: "#2f6f69", como: "Rocha rara, que forma a serra de Monchique. Resulta de magma que solidificou em profundidade." },
];
const n = (v: number, c = 0) => v.toLocaleString("pt-PT", { minimumFractionDigits: c, maximumFractionDigits: c, useGrouping: "always" }).replace(/\s/g, "\u00a0");
export const num = n;
/** «304 milhões de anos»; abaixo de um milhão, em milhares. */
export const anosTexto = (ma: number) => (ma >= 10 ? `${n(ma)} milhões de anos` : ma >= 1 ? `${n(ma, ma % 1 ? 1 : 0)} milhões de anos` : `${n(ma * 1e6, 0)} anos`);
export const idadeTexto = (u: Unidade, s: Sistema[]) => (u.s0 === u.s ? s[u.s][0] : `${s[u.s0][0]} a ${s[u.s][0]}`);
/** Se a Terra tivesse nascido há 24 horas: que horas seriam há `ma` milhões de anos. */
export function horas(ma: number): string {
  const seg = Math.min(86399, Math.floor((1 - ma / TERRA_MA) * 86400)), h = Math.floor(seg / 3600), m = Math.floor((seg % 3600) / 60), s = seg % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
let pronto: Promise<MapaGeologia> | null = null;
export const pedirMapa = () => (pronto ??= fetch("/dados/geologia/mapa.json").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<MapaGeologia>; }).catch((e) => { pronto = null; throw e; }));
