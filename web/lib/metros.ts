/** As redes de metro da União Europeia (data/transportes/metros.json) e o desenho de cada uma (public/mapas/metros.json). */
export interface Rede {
  id: string; pais: string; cidade: string; nome: string; abriu: number; linhas: number; km: number | null; estacoes: number | null;
  /** «u»: cada estação conta uma vez; «l»: conta uma vez por cada linha que lá passa. */
  contagem: "u" | "l" | null;
  /** Milhões de passageiros no ano indicado. */
  passageiros: number | null; ano: number | null; fontes: [string, string][]; nota: string | null;
}
/** «c» é a extensão medida no traçado, só para ordenar os desenhos. */
export interface Desenho { w: number; h: number; c: number; l: [cor: string, d: string][] }
export interface Desenhos { unidade: number; redes: Record<string, Desenho> }

export type Medida = "km" | "estacoes" | "passageiros" | "linhas";
export const MEDIDAS: { valor: Medida; rotulo: string }[] = [{ valor: "km", rotulo: "Extensão" }, { valor: "estacoes", rotulo: "Estações" }, { valor: "passageiros", rotulo: "Passageiros" }, { valor: "linhas", rotulo: "Linhas" }];

export const PAISES_METRO: Record<string, string> = { AT: "Áustria", BE: "Bélgica", BG: "Bulgária", CZ: "Chéquia", DE: "Alemanha", DK: "Dinamarca", ES: "Espanha", FI: "Finlândia", FR: "França", GR: "Grécia", HU: "Hungria", IT: "Itália", NL: "Países Baixos", PL: "Polónia", PT: "Portugal", RO: "Roménia", SE: "Suécia" };
export const SEM_METRO: [string, string][] = [["HR", "Croácia"], ["CY", "Chipre"], ["SK", "Eslováquia"], ["SI", "Eslovénia"], ["EE", "Estónia"], ["IE", "Irlanda"], ["LV", "Letónia"], ["LT", "Lituânia"], ["LU", "Luxemburgo"], ["MT", "Malta"]];

const n = (v: number, c = 0) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 0, maximumFractionDigits: c });
/** O valor de uma medida, como se escreve na página; «–» quando a empresa não o publica. */
export function escrito(r: Rede, m: Medida): string {
  const v = r[m];
  if (v === null) return "–";
  if (m === "km") return `${n(v, 1)}\u00a0km`;
  if (m === "passageiros") return `${n(v, v < 10 ? 1 : 0)}\u00a0milhões`;
  return n(v);
}
/** Da maior para a menor; as que não têm o valor ficam no fim, por ordem alfabética. */
export const ordenadas = (redes: Rede[], m: Medida) => redes.toSorted((a, b) => (b[m] ?? -1) - (a[m] ?? -1) || a.cidade.localeCompare(b.cidade, "pt"));
/** O lugar de uma rede entre as que publicam o valor, com as empatadas no mesmo lugar; null se não o publica. */
export const lugar = (redes: Rede[], id: string, m: Medida) => { const v = redes.find((r) => r.id === id)?.[m]; return v === null || v === undefined ? null : redes.filter((r) => (r[m] ?? -1) > v).length + 1; };
