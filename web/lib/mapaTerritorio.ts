/**
 * Geometria dos mapas do território: distritos, concelhos e regiões NUTS, todos no mesmo
 * enquadramento (lib/mapaDistritos.ts). Os desenhos dos concelhos e das NUTS são grandes, por
 * isso só se carregam no navegador quando a página tem esse mapa (import dinâmico).
 */

export interface FormaArea {
  codigo: string;
  nome: string;
  d: string;
}

/** Caixa onde ficam as regiões autónomas, com o nome por cima. */
export interface CaixaIlhas {
  codigo: string;
  nomeCurto: string;
  caixa: [number, number, number, number];
  rotulo: [number, number];
}

export interface Geometria {
  formas: FormaArea[];
  caixas: CaixaIlhas[];
  vista: readonly [number, number, number, number];
}

/** Só uma região autónoma, sem o continente, ou o país (por omissão). */
export type Recorte = "acores" | "madeira";
export const recorteDoCodigo = (codigo: string): Recorte | null => {
  const d = codigo.slice(0, 2);
  return d === "20" || (codigo.length >= 3 && d >= "41" && d <= "49") ? "acores" : d === "30" || (codigo.length >= 3 && (d === "31" || d === "32")) ? "madeira" : null;
};

export type Nivel = "distrito" | "concelho" | "nuts3" | "nuts2";

/** Concelhos das regiões autónomas: Madeira (31, 32) e Açores (41 a 49). */
export function concelhoInsular(codigo: string): boolean {
  const d = codigo.slice(0, 2);
  return d === "31" || d === "32" || (d >= "41" && d <= "49");
}

/** A caixa à volta de uns desenhos, com margem, com as proporções dadas (largura/altura). */
export function vistaDe(formas: { d: string }[], margem = 0.07, minimo = 1.05): readonly [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const f of formas) for (const p of f.d.match(/-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?/g) ?? []) {
    const [x, y] = p.split(",").map(Number);
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  let w = x1 - x0, h = y1 - y0;
  const m = Math.max(w, h) * margem;
  x0 -= m; y0 -= m; w += 2 * m; h += 2 * m;
  if (w / h < minimo) { x0 -= (h * minimo - w) / 2; w = h * minimo; }
  return [x0, y0, w, h].map((v) => Math.round(v * 100) / 100) as unknown as readonly [number, number, number, number];
}

/** O mapa de uma região autónoma sozinha, grande, sem o continente. */
async function geometriaDasIlhas(nivel: Nivel, recorte: Recorte): Promise<Geometria> {
  if (nivel === "concelho") {
    const { FORMAS_CONCELHOS } = await import("./mapaConcelhos");
    const formas = FORMAS_CONCELHOS.filter((f) => recorteDoCodigo(f.codigo) === recorte);
    return { formas, caixas: [], vista: vistaDe(formas) };
  }
  const { REGIOES_MAPA } = await import("./mapaDistritos");
  const cod = recorte === "acores" ? "20" : "30";
  const formas = REGIOES_MAPA.filter((r) => r.codigo === cod).map((r) => ({ codigo: nivel === "nuts3" ? `${cod}0` : cod, nome: r.nome, d: r.d }));
  return { formas, caixas: [], vista: vistaDe(formas) };
}

export async function geometria(nivel: Nivel, versao: string | null, continente: boolean, recorte: Recorte | null = null): Promise<Geometria> {
  if (recorte) return geometriaDasIlhas(nivel, recorte);
  const { FORMAS_DISTRITOS, REGIOES_MAPA, VISTA_CONTINENTE, VISTA_PAIS } = await import("./mapaDistritos");
  const vista = continente ? VISTA_CONTINENTE : VISTA_PAIS;
  const caixasDistritos: CaixaIlhas[] = REGIOES_MAPA.map((r) => ({ codigo: r.codigo, nomeCurto: r.nomeCurto, caixa: r.caixa, rotulo: r.rotulo }));
  if (nivel === "distrito") {
    return { formas: [...FORMAS_DISTRITOS, ...(continente ? [] : REGIOES_MAPA)], caixas: continente ? [] : caixasDistritos, vista };
  }
  if (nivel === "concelho") {
    const { CAIXAS_CONCELHOS, FORMAS_CONCELHOS } = await import("./mapaConcelhos");
    return {
      formas: continente ? FORMAS_CONCELHOS.filter((f) => !concelhoInsular(f.codigo)) : FORMAS_CONCELHOS,
      caixas: continente ? [] : CAIXAS_CONCELHOS,
      vista,
    };
  }
  const N = await import("./mapaNuts");
  const nova = versao !== "2013";
  const continentais = nivel === "nuts3" ? (nova ? N.FORMAS_NUTS3_2024 : N.FORMAS_NUTS3_2013) : nova ? N.FORMAS_NUTS2_2024 : N.FORMAS_NUTS2_2013;
  // As regiões autónomas são uma só região NUTS II e NUTS III: os desenhos do mapa dos distritos.
  const sufixo = nivel === "nuts3" ? "0" : "";
  const ilhas = REGIOES_MAPA.map((r) => ({ codigo: r.codigo + sufixo, nome: r.nome, d: r.d }));
  return {
    formas: continente ? continentais : [...continentais, ...ilhas],
    caixas: continente ? [] : caixasDistritos,
    vista,
  };
}
