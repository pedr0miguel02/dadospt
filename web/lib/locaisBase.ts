/**
 * Os concelhos como o Portal BASE os escreve. O portal abrevia alguns nomes («Vila Real Sto Antonio», «Fig. Castelo Rodrigo») e
 * tira as preposições e os acentos de outros («Freixo Espada a Cinta»). A comparação faz-se sem acentos, sem preposições e com as
 * abreviaturas por extenso; o que não se reconhecer faz falhar o teste (testes/contratos-recentes.test.mjs).
 */
const ABREVIATURAS: Record<string, string> = { sto: "santo", "sto.": "santo", sta: "santa", "sta.": "santa", "s.": "sao", "fig.": "figueira", "v.": "vila", "vª": "vila", "p.": "ponte" };
const PEQUENAS = new Set(["de", "da", "do", "das", "dos", "a", "e", "o"]);
/** Nas ilhas, três concelhos com um nome diferente do oficial. */
const OUTROS: Record<string, string> = { "a|calheta": "a|calheta sao jorge", "a|praia vitoria": "a|vila praia vitoria", "a|vila corvo": "a|corvo" };

export type Zona = "a" | "c" | "m";
export function chaveLocal(zona: Zona, nome: string): string {
  const palavras = nome.replace(/\s*\(.*\)$/, "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[-–]/g, " ").split(/\s+/).filter(Boolean);
  const k = `${zona}|${palavras.map((p) => ABREVIATURAS[p] ?? p).filter((p) => !PEQUENAS.has(p)).join(" ")}`;
  return OUTROS[k] ?? k;
}
/** Há concelhos com o mesmo nome no continente e nas ilhas (Lagoa, Calheta): a região desempata. */
export const zonaDoCodigo = (codigo: string): Zona => (codigo.startsWith("3") ? "m" : codigo.startsWith("4") ? "a" : "c");
export const zonaDoDistrito = (distrito: string): Zona => (/madeira/i.test(distrito) ? "m" : /a[cç]ores/i.test(distrito) ? "a" : "c");
/** Os municípios das ilhas têm NIF começado por 511 (Madeira) e 512 (Açores). */
export const zonaDoNif = (nif: string): Zona => (nif.startsWith("511") ? "m" : nif.startsWith("512") ? "a" : "c");
export const SEM_LOCAL = "Distrito não determinado|Concelho não determinado";

export function indiceDosConcelhos(lista: { codigo: string; nome: string }[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const c of lista) {
    const k = chaveLocal(zonaDoCodigo(c.codigo), c.nome);
    if (m.has(k)) throw new Error(`Concelhos com a mesma chave: ${k}`);
    m.set(k, c.codigo);
  }
  return m;
}
/** «Faro|Vila Real Sto Antonio» → «0816». */
export function codigoDoLocal(local: string, indice: Map<string, string>): string | null {
  const [distrito, nome] = local.split("|");
  return indice.get(chaveLocal(zonaDoDistrito(distrito), nome ?? "")) ?? null;
}
/** O concelho de uma câmara municipal, pelo nome e pelo NIF; null se a entidade não for uma câmara. */
export function codigoDaCamara(nif: string | null, nome: string, indice: Map<string, string>): string | null {
  const m = /^(?:c[aâ]mara\s+municipal|mun[ií]c[ií]pio)\s+(?:[-–]\s+)?(?:d[aeo]s?\s+)?(.+)$/iu.exec(nome.normalize("NFC").trim());
  if (!nif || !m) return null;
  return indice.get(chaveLocal(zonaDoNif(nif), m[1].replace(/\s+[-–]\s+.*$/, ""))) ?? indice.get(chaveLocal(zonaDoNif(nif), m[1])) ?? null;
}
