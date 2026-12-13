/**
 * As fotografias dos Presidentes da República e dos primeiros-ministros (sem módulos do servidor).
 *
 * Todas vêm da Wikimedia Commons e têm licença livre (domínio público, Creative Commons ou reutilização
 * com atribuição); foram recortadas em quadrado à volta do rosto e reduzidas. Fotografias de agências,
 * de jornais ou com "uso restrito" não entram: quem não tem uma fotografia com licença clara aparece
 * com as iniciais. Os créditos completos estão em /fontes#fotografias.
 */

export interface Foto {
  /** Ficheiro em /fotos/pessoas/<ficheiro>.webp */
  ficheiro: string;
  autor: string;
  ano: string;
  licenca: string;
  urlLicenca: string;
  /** A página do ficheiro original na Wikimedia Commons. */
  origem: string;
}

const commons = (f: string) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(f.replace(/ /g, "_"))}`;
const CC = (t: string, v: string, pais = "") => `https://creativecommons.org/licenses/${t}/${v}/${pais ? `${pais}/` : ""}deed.pt`;
const UE = "https://eur-lex.europa.eu/eli/dec/2011/833/oj";

export const FOTOS: Record<string, Foto> = {
  "António de Spínola": {
    ficheiro: "spinola", autor: "Keystone Press, Nationaal Archief (Países Baixos)", ano: "1974",
    licenca: "CC BY-SA 3.0 NL", urlLicenca: CC("by-sa", "3.0", "nl"), origem: commons("António_de_Spínola_(1974).png"),
  },
  "Francisco da Costa Gomes": {
    ficheiro: "costa-gomes", autor: "Presidência da República Italiana (Quirinale.it)", ano: "1975",
    licenca: "reutilização com atribuição", urlLicenca: "https://commons.wikimedia.org/wiki/Template:Attribution",
    origem: commons("Francisco_Costa_Gomes_Roma_1975_(cropped).jpg"),
  },
  "António Ramalho Eanes": {
    ficheiro: "eanes", autor: "Filipe Silva", ano: "2019",
    licenca: "CC BY-SA 2.0", urlLicenca: CC("by-sa", "2.0"), origem: commons("General_António_Ramalho_Eanes_(cropped).png"),
  },
  "Mário Soares": {
    ficheiro: "soares", autor: "Claude Truong-Ngoc", ano: "1978",
    licenca: "CC BY-SA 3.0", urlLicenca: CC("by-sa", "3.0"), origem: commons("Mário_Soares_-_Claude_Truong-Ngoc_1978_(cropped).jpg"),
  },
  "Jorge Sampaio": {
    ficheiro: "sampaio", autor: "Wilson Dias, Agência Brasil", ano: "2010",
    licenca: "CC BY 3.0 BR", urlLicenca: CC("by", "3.0", "br"), origem: commons("Jorge_Sampaio_(2010).jpg"),
  },
  "Aníbal Cavaco Silva": {
    ficheiro: "cavaco", autor: "Georges Boulougouris, União Europeia", ano: "2013",
    licenca: "CC BY 4.0", urlLicenca: CC("by", "4.0"), origem: commons("Анибал_Каваку_Силва_01_(13-06-2013)_(cropped).jpg"),
  },
  "Marcelo Rebelo de Sousa": {
    ficheiro: "marcelo", autor: "João Pedro Correia, Web Summit", ano: "2017",
    licenca: "CC BY 2.0", urlLicenca: CC("by", "2.0"), origem: commons("Marcelo_Rebelo_de_Sousa_(Web_Summit).jpg"),
  },
  "António José Seguro": {
    ficheiro: "seguro", autor: "Ana Rocha, Presidência da República", ano: "2026",
    licenca: "CC BY 4.0", urlLicenca: CC("by", "4.0"), origem: commons("Crop_Foto_oficial_do_Presidente_da_República_António_José_Seguro.jpg"),
  },
  "Maria de Lourdes Pintasilgo": {
    ficheiro: "pintasilgo", autor: "Roland Gerrits, Anefo, Nationaal Archief (Países Baixos)", ano: "1986",
    licenca: "CC BY-SA 3.0 NL", urlLicenca: CC("by-sa", "3.0", "nl"), origem: commons("Maria_de_Lourdes_Pintasilgo_(1986)_(cropped).jpg"),
  },
  "Francisco Pinto Balsemão": {
    ficheiro: "balsemao", autor: "Rob Croes, Anefo, Nationaal Archief (Países Baixos)", ano: "1982",
    licenca: "CC BY-SA 3.0", urlLicenca: CC("by-sa", "3.0"),
    origem: commons("Dries_van_Agt_en_Francisco_José_Pereira_Pinto_Balsemão_(1982)_(cropped).jpg"),
  },
  "António Guterres": {
    ficheiro: "guterres", autor: "Ministério dos Negócios Estrangeiros da Áustria", ano: "2025",
    licenca: "CC BY 2.0", urlLicenca: CC("by", "2.0"),
    origem: commons("Beate_Meinl-Reisinger_New-York_visit_-_March_2025_-_MGR8622_(cropped_1).jpg"),
  },
  "José Manuel Durão Barroso": {
    ficheiro: "durao-barroso", autor: "Chancelaria de Estado da Letónia", ano: "2013",
    licenca: "CC BY-SA 2.0", urlLicenca: CC("by-sa", "2.0"), origem: commons("José_Manuel_Barroso_(cropped).jpg"),
  },
  "Pedro Santana Lopes": {
    ficheiro: "santana-lopes", autor: "Roberto Santorini", ano: "2005",
    licenca: "CC BY-SA 2.0", urlLicenca: CC("by-sa", "2.0"), origem: commons("Pedro_Santana_Lopes_01.jpg"),
  },
  "José Sócrates": {
    ficheiro: "socrates", autor: "José Cruz, Agência Brasil", ano: "2006",
    licenca: "CC BY 3.0 BR", urlLicenca: CC("by", "3.0", "br"), origem: commons("Josesocrates09082006.jpg"),
  },
  "Pedro Passos Coelho": {
    ficheiro: "passos-coelho", autor: "Cruks", ano: "2012",
    licenca: "CC BY-SA 3.0", urlLicenca: CC("by-sa", "3.0"), origem: commons("Pedro_Passos_Coelho_1.jpg"),
  },
  "António Costa": {
    ficheiro: "antonio-costa", autor: "Frédéric Sierakowski, Conselho Europeu, © União Europeia", ano: "2024",
    licenca: "reutilização com atribuição (Decisão 2011/833/UE)", urlLicenca: UE, origem: commons("Antonio_Costa_Portrait_2024_(cropped).jpg"),
  },
  "Luís Montenegro": {
    ficheiro: "montenegro", autor: "Conselho Europeu, © União Europeia", ano: "2025",
    licenca: "reutilização com atribuição (Decisão 2011/833/UE)", urlLicenca: UE, origem: commons("Luís_Montenegro,_2025.06.26_(01)_(cropped).jpg"),
  },
};

/** O crédito de uma fotografia numa linha: "Fotografia: autor, ano (licença)". */
export const creditoFoto = (f: Foto) => `Fotografia: ${f.autor}, ${f.ano} (${f.licenca})`;

/** As iniciais de um nome: a primeira e a última palavra com maiúscula. */
export function iniciais(nome: string): string {
  const p = nome.split(/\s+/).filter((x) => /^[A-ZÀ-Ý]/.test(x));
  if (!p.length) return "";
  return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
}
