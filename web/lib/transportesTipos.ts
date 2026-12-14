/** A rede da Carris Metropolitana (GTFS oficial, gravado por pipeline/pipeline/carris_metropolitana.py). */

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

/** O resumo da página, calculado na compilação. */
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

/** A cor amarela das linhas rápidas passa a laranja (o site não usa amarelo fora dos avisos do IPMA). */
export function corSite(cor: string): string {
  return cor.toUpperCase() === "#FDB71A" ? "#E07B39" : cor;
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
