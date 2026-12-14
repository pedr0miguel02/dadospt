/**
 * As redes de transportes da página /transportes (GTFS oficial de cada operador, gravado pelo pipeline:
 * carris_metropolitana.py e redes_transportes.py) e o mapa de base (CAOP e águas de transição: scripts/mapa-base-transportes.py).
 */

export type Regiao = "lisboa" | "porto";
export type Modo = "metro" | "autocarro";

/** [número, nome, cor, extensão em km, viagens no dia de referência, paragens] */
export type LinhaCarris = [string, string, string, number, number, number];

/** [código do município (DICO, vazio se fora da lista), nome, paragens, linhas que lá param] */
export type MunicipioCarris = [string, string, number, number];

/** O que o mapa pede quando abre (/dados/transportes/carris.json). */
export interface MapaCarris {
  /** [longitude oeste, latitude sul, longitude este, latitude norte] */
  caixa: [number, number, number, number];
  /** As coordenadas das paragens vêm em 1/passo de grau a partir do canto noroeste da caixa. */
  passo: number;
  /** x, y de cada paragem, seguidos */
  xy: number[];
  /** O município de cada paragem (índice em `municipios`) */
  m: number[];
  /** Quantas linhas param em cada paragem */
  nLinhas: number[];
  municipios: MunicipioCarris[];
  linhas: LinhaCarris[];
}

/** Os traçados ("encoded polyline", em 1/passo de grau) e as paragens de cada linha. */
export interface TracadosCarris {
  linhas: Record<string, { t: string[]; p: number[] }>;
}

/** Uma rede pequena (metro, STCP), toda num pedido: /dados/transportes/<rede>.json. */
export interface RedeGtfsMapa {
  caixa: [number, number, number, number];
  passo: number;
  xy: number[];
  nomes: string[];
  nLinhas: number[];
  linhas: LinhaCarris[];
  tracados: Record<string, { t: string[]; p: number[] }>;
}

/** O mapa de base de uma região: /dados/transportes/mapa-<região>.json. */
export interface MapaBase {
  caixa: [number, number, number, number];
  passo: number;
  /** Anéis da terra (pintar com «evenodd») */
  terra: string[];
  /** Limites entre municípios */
  limites: string[];
  /** [código, nome, x, y, área em km²] */
  municipios: [string, string, number, number, number][];
  /** [código, nome, x, y, área em km², município] */
  freguesias: [string, string, number, number, number, string][];
}

/** [linha, viagens no dia de referência, paragens pela ordem, minutos desde a primeira paragem] */
export type Percurso = [string, number, number[], number[]];

/** Uma rede tal como a página a descreve (calculado na compilação). */
export interface RedeInfo {
  chave: string;
  nome: string;
  operador: string;
  modo: Modo;
  pagina: string;
  dados: string;
  licenca: string;
  licencaUrl: string;
  linhas: number;
  paragens: number;
  viagens: number;
  diaReferencia: string | null;
  validoAte: string | null;
  /** O plano publicado já não cobre o dia de hoje (usa-se o último dia que tem) */
  caducado: boolean;
  verificado: string;
  versao: string;
}

/** Os números e as listas de uma região (calculados na compilação). */
export interface ResumoRegiao {
  regiao: Regiao;
  nome: string;
  redes: RedeInfo[];
  maisViagens: (LinhaCarris & { rede?: string })[];
  maisCompridas: LinhaCarris[];
  paragensMaisLinhas: { nome: string; onde: string; linhas: number; i: number }[];
  porMunicipio: { codigo: string; nome: string; paragens: number; linhas: number; i: number }[];
  metro: LinhaCarris[];
  /** A rede de autocarros da região (a das listas) */
  autocarros: string;
}

/** O resumo antigo da Carris Metropolitana (página e listas). */
export interface ResumoCarris {
  linhas: number;
  paragens: number;
  municipios: number;
  viagens: number;
  diaReferencia: string | null;
  maisViagens: LinhaCarris[];
  maisCompridas: LinhaCarris[];
  paragensMaisLinhas: { nome: string; municipio: string; linhas: number; i: number }[];
  porMunicipio: { codigo: string; nome: string; paragens: number; linhas: number; i: number }[];
}

/**
 * A cor de uma linha no site: o site não usa amarelo fora dos avisos do IPMA, por isso as linhas amarelas passam a
 * ocre (as rápidas da Carris Metropolitana, a laranja, como antes); o preto passa a cinzento, para se ver no escuro.
 */
export function corSite(cor: string): string {
  const c = cor.toUpperCase();
  if (c === "#FDB71A") return "#E07B39";
  const h = c.replace("#", "");
  if (!/^[0-9A-F]{6}$/.test(h)) return "#6B7684";
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max < 0.14) return "#6B7684";
  if (max !== min) {
    const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let hue = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hue *= 60;
    if (hue >= 40 && hue <= 66 && s > 0.5 && l > 0.4) return "#B88300";
  }
  return c;
}

/** A cor de fundo das insígnias com o número da linha (texto branco): escurecida o necessário para o contraste de 4,5:1. */
export function corInsignia(cor: string): string {
  const c = corSite(cor).replace("#", "");
  let [r, g, b] = [0, 2, 4].map((k) => parseInt(c.slice(k, k + 2), 16));
  const lum = (x: number, y: number, z: number) => {
    const f = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(x) + 0.7152 * f(y) + 0.0722 * f(z);
  };
  for (let i = 0; i < 20 && 1.05 / (lum(r, g, b) + 0.05) < 4.6; i++) { r *= 0.92; g *= 0.92; b *= 0.92; }
  return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
}

/** Descodifica um traçado em pares [x, y] (1/passo de grau a partir do canto da caixa). */
export function descodificar(t: string): [number, number][] {
  const pontos: [number, number][] = [];
  let i = 0, x = 0, y = 0;
  const valor = () => {
    let r = 0, s = 0, b: number;
    do { b = t.charCodeAt(i++) - 63; r |= (b & 0x1f) << s; s += 5; } while (b >= 0x20);
    return r & 1 ? ~(r >> 1) : r >> 1;
  };
  while (i < t.length) { x += valor(); y += valor(); pontos.push([x, y]); }
  return pontos;
}

/** Metros por unidade do mapa (1/10 000 de grau de latitude). */
export const METROS_POR_UNIDADE = 11.12;

/** Sem acentos e em minúsculas, para procurar nomes. */
export function semAcentos(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
