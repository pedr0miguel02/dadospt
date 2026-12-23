/** Os distritos e as regiões autónomas. Sem módulos do servidor. */
// Distritos e regiões autónomas, pelo código do INE
export const DISTRITOS: { codigo: string; nome: string; slug: string }[] = [
  ["01", "Aveiro"], ["02", "Beja"], ["03", "Braga"], ["04", "Bragança"], ["05", "Castelo Branco"], ["06", "Coimbra"],
  ["07", "Évora"], ["08", "Faro"], ["09", "Guarda"], ["10", "Leiria"], ["11", "Lisboa"], ["12", "Portalegre"],
  ["13", "Porto"], ["14", "Santarém"], ["15", "Setúbal"], ["16", "Viana do Castelo"], ["17", "Vila Real"],
  ["18", "Viseu"], ["20", "Região Autónoma dos Açores"], ["30", "Região Autónoma da Madeira"],
].map(([codigo, nome]) => ({ codigo, nome, slug: codigo === "20" ? "acores" : codigo === "30" ? "madeira" : paraSlug(nome) }));

export function paraSlug(t: string): string {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/** O distrito (ou região autónoma) de um concelho, pelo código do município (DICO). */
export function distritoDoConcelho(dico: string): string {
  const d = dico.slice(0, 2);
  if (d === "31" || d === "32") return "30";
  if (d >= "41" && d <= "49") return "20";
  return d;
}
