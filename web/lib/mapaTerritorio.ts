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

export type Nivel = "distrito" | "concelho" | "nuts3" | "nuts2";

/** Concelhos das regiões autónomas: Madeira (31, 32) e Açores (41 a 49). */
export function concelhoInsular(codigo: string): boolean {
  const d = codigo.slice(0, 2);
  return d === "31" || d === "32" || (d >= "41" && d <= "49");
}

export async function geometria(nivel: Nivel, versao: string | null, continente: boolean): Promise<Geometria> {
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
