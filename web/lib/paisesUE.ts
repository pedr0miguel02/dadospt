/**
 * Os 27 Estados-membros da UE: código do Eurostat (a Grécia é EL), código numérico do mapa da Europa,
 * nome, endereço da página e as formas de o dizer numa frase («da Alemanha», «a Alemanha», «os Países Baixos»).
 * Sem leitura de ficheiros: serve também no navegador.
 */

export interface PaisUE {
  codigo: string;
  numerico: string;
  nome: string;
  slug: string;
  /** «da Alemanha», «do Luxemburgo», «de Portugal». */
  de: string;
  /** Como sujeito de uma frase: «a Alemanha», «os Países Baixos», «Portugal». */
  sujeito: string;
  plural: boolean;
}

const SEM_ARTIGO = new Set(["Chipre", "Malta", "Portugal"]);
const P = (codigo: string, numerico: string, nome: string, slug: string, de: string): PaisUE => {
  const artigo = SEM_ARTIGO.has(nome) ? "" : de.startsWith("dos ") ? "os " : de.startsWith("do ") ? "o " : "a ";
  return { codigo, numerico, nome, slug, de, sujeito: `${artigo}${nome}`, plural: artigo === "os " };
};

/** Por ordem alfabética do nome. */
export const PAISES_UE: PaisUE[] = [
  P("DE", "276", "Alemanha", "alemanha", "da Alemanha"),
  P("AT", "040", "Áustria", "austria", "da Áustria"),
  P("BE", "056", "Bélgica", "belgica", "da Bélgica"),
  P("BG", "100", "Bulgária", "bulgaria", "da Bulgária"),
  P("CZ", "203", "Chéquia", "chequia", "da Chéquia"),
  P("CY", "196", "Chipre", "chipre", "de Chipre"),
  P("HR", "191", "Croácia", "croacia", "da Croácia"),
  P("DK", "208", "Dinamarca", "dinamarca", "da Dinamarca"),
  P("SK", "703", "Eslováquia", "eslovaquia", "da Eslováquia"),
  P("SI", "705", "Eslovénia", "eslovenia", "da Eslovénia"),
  P("ES", "724", "Espanha", "espanha", "de Espanha"),
  P("EE", "233", "Estónia", "estonia", "da Estónia"),
  P("FI", "246", "Finlândia", "finlandia", "da Finlândia"),
  P("FR", "250", "França", "franca", "de França"),
  P("EL", "300", "Grécia", "grecia", "da Grécia"),
  P("HU", "348", "Hungria", "hungria", "da Hungria"),
  P("IE", "372", "Irlanda", "irlanda", "da Irlanda"),
  P("IT", "380", "Itália", "italia", "de Itália"),
  P("LV", "428", "Letónia", "letonia", "da Letónia"),
  P("LT", "440", "Lituânia", "lituania", "da Lituânia"),
  P("LU", "442", "Luxemburgo", "luxemburgo", "do Luxemburgo"),
  P("MT", "470", "Malta", "malta", "de Malta"),
  P("NL", "528", "Países Baixos", "paises-baixos", "dos Países Baixos"),
  P("PL", "616", "Polónia", "polonia", "da Polónia"),
  P("PT", "620", "Portugal", "portugal", "de Portugal"),
  P("RO", "642", "Roménia", "romenia", "da Roménia"),
  P("SE", "752", "Suécia", "suecia", "da Suécia"),
];

export const paisPorCodigo = (codigo: string) => PAISES_UE.find((p) => p.codigo === codigo);
export const paisPorSlug = (slug: string) => PAISES_UE.find((p) => p.slug === slug);
