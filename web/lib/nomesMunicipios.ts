/**
 * Os nomes que o IMPIC dá aos municípios («calheta - sao jorge», «- vila do corvo») e o concelho que lhes corresponde.
 */
/** Chave de comparação dos nomes dos concelhos (a mesma do pipeline). */
export const chaveConcelho = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/** O nome do município como chave: sem acentos, sem "(Açores)" nem " - São Jorge" (há dois Lagoa e dois
 *  Calheta: a região, pela NUTS II do município, desempata). */
export const chaveNome = (nome: string) => chaveConcelho(nome.replace(/^\s*-\s*/, "").replace(/\s*\(.*\)$/, "").replace(/\s+-\s+.*$/, ""));
const regiaoDe = (nuts: string) => (nuts === "PT20" ? "20" : nuts === "PT30" ? "30" : nuts.length >= 4 ? "continente" : "");
export function compativel(c: { distrito: string }, nuts: string): boolean {
  const r = regiaoDe(nuts);
  if (!r) return true;
  return r === "continente" ? c.distrito !== "20" && c.distrito !== "30" : c.distrito === r;
}

/** As chaves possíveis de um município: "calheta - sao jorge" pode ser "Calheta de São Jorge" ou "Calheta". */
export function chavesDoMunicipio(nome: string): string[] {
  const limpo = nome.replace(/^\s*-\s*/, "").replace(/\s*\(.*\)$/, "");
  // O IMPIC escreve «Município - Vila do Corvo», que é o concelho do Corvo
  return [...new Set([chaveConcelho(limpo.replace(/\s+-\s+/, " de ")), chaveNome(limpo)])].map((k) => (k === "vila do corvo" ? "corvo" : k));
}

/** O concelho do site de um município dos contratos. */
export function encontrarConcelho<T extends { nome: string; distrito: string }>(m: { nome: string; nuts: string }, concelhos: T[]): T | undefined {
  for (const k of chavesDoMunicipio(m.nome)) {
    const c = concelhos.filter((x) => chaveNome(x.nome) === k).find((x) => compativel(x, m.nuts));
    if (c) return c;
  }
  return undefined;
}
