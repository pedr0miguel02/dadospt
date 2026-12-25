/**
 * A NATO: quem a dirige, quando entrou cada país e o que se gastou em defesa antes de 2014. Os números desde 2014 vêm
 * do Excel anual (data/organizacoes/nato.json, pipeline/pipeline/organizacoes.py).
 */
import type { Dirigente, Sede } from "./organizacoesTipos";

export const SEDE_NATO: Sede = { id: "nato", nome: "Sede da NATO, em Bruxelas", vista: { az: 20, el: 26, sol: 60, perto: 0.62 }, recorte: [760, 219] };

/** nato.int, «NATO Secretaries General». */
export const SECRETARIOS_NATO: Dirigente[] = [
  { nome: "Lord Ismay", pais: "UK", terra: "Reino Unido", de: 1952, ate: 1957 }, { nome: "Paul‑Henri Spaak", pais: "BE", terra: "Bélgica", de: 1957, ate: 1961 }, { nome: "Dirk Stikker", pais: "NL", terra: "Países Baixos", de: 1961, ate: 1964 },
  { nome: "Manlio Brosio", pais: "IT", terra: "Itália", de: 1964, ate: 1971 }, { nome: "Joseph Luns", pais: "NL", terra: "Países Baixos", de: 1971, ate: 1984 }, { nome: "Lord Carrington", pais: "UK", terra: "Reino Unido", de: 1984, ate: 1988 },
  { nome: "Manfred Wörner", pais: "DE", terra: "Alemanha", de: 1988, ate: 1994 }, { nome: "Willy Claes", pais: "BE", terra: "Bélgica", de: 1994, ate: 1995 }, { nome: "Javier Solana", pais: "ES", terra: "Espanha", de: 1995, ate: 1999 },
  { nome: "Lord Robertson", pais: "UK", terra: "Reino Unido", de: 1999, ate: 2003 }, { nome: "Jaap de Hoop Scheffer", pais: "NL", terra: "Países Baixos", de: 2004, ate: 2009 }, { nome: "Anders Fogh Rasmussen", pais: "DK", terra: "Dinamarca", de: 2009, ate: 2014 },
  { nome: "Jens Stoltenberg", pais: "NO", terra: "Noruega", de: 2014, ate: 2024 }, { nome: "Mark Rutte", pais: "NL", terra: "Países Baixos", de: 2024, ate: null },
];

/** nato.int, «NATO member countries»: o dia da adesão e quem entrou nele. */
export const ADESOES: { dia: string; ano: number; paises: string[] }[] = [
  { dia: "4 de abril de 1949", ano: 1949, paises: ["BE", "CA", "DK", "FR", "IS", "IT", "LU", "NL", "NO", "PT", "UK", "US"] }, { dia: "18 de fevereiro de 1952", ano: 1952, paises: ["EL", "TR"] },
  { dia: "6 de maio de 1955", ano: 1955, paises: ["DE"] }, { dia: "30 de maio de 1982", ano: 1982, paises: ["ES"] }, { dia: "12 de março de 1999", ano: 1999, paises: ["CZ", "HU", "PL"] },
  { dia: "29 de março de 2004", ano: 2004, paises: ["BG", "EE", "LV", "LT", "RO", "SK", "SI"] }, { dia: "1 de abril de 2009", ano: 2009, paises: ["AL", "HR"] }, { dia: "5 de junho de 2017", ano: 2017, paises: ["ME"] },
  { dia: "27 de março de 2020", ano: 2020, paises: ["MK"] }, { dia: "4 de abril de 2023", ano: 2023, paises: ["FI"] }, { dia: "7 de março de 2024", ano: 2024, paises: ["SE"] },
];
export const NOMES_NATO: Record<string, string> = {
  AL: "Albânia", BE: "Bélgica", BG: "Bulgária", CA: "Canadá", HR: "Croácia", CZ: "Chéquia", DK: "Dinamarca", EE: "Estónia", FI: "Finlândia", FR: "França", DE: "Alemanha", EL: "Grécia", HU: "Hungria", IS: "Islândia", IT: "Itália", LV: "Letónia",
  LT: "Lituânia", LU: "Luxemburgo", ME: "Montenegro", NL: "Países Baixos", MK: "Macedónia do Norte", NO: "Noruega", PL: "Polónia", PT: "Portugal", RO: "Roménia", SK: "Eslováquia", SI: "Eslovénia", ES: "Espanha", SE: "Suécia", TR: "Turquia", UK: "Reino Unido", US: "Estados Unidos",
};

/**
 * Despesa em defesa em percentagem do PIB, de 1971 a 2013: [ano, Portugal, aliados da Europa, Estados Unidos]. Transcrita dos comunicados
 * anuais da NATO («Financial and Economic Data Relating to NATO Defence»): em cada ano, o valor do comunicado mais recente que o traz.
 */
export const DEFESA_ANTES: [number, number, number, number][] = [
  [1971, 7.4, 3.7, 7.0], [1972, 7.0, 3.8, 6.6], [1973, 6.0, 3.6, 6.0], [1974, 7.4, 3.7, 6.1], [1975, 5.3, 3.8, 6.0], [1976, 4.0, 3.7, 5.3], [1977, 3.5, 3.6, 5.3], [1978, 3.5, 3.6, 5.1], [1979, 3.5, 3.6, 5.1], [1980, 3.5, 3.5, 5.1],
  [1981, 3.5, 3.8, 5.8], [1982, 3.4, 3.9, 6.2], [1983, 3.4, 3.7, 6.4], [1984, 3.3, 3.6, 6.2], [1985, 3.2, 3.5, 6.5], [1986, 3.2, 3.4, 6.7], [1987, 3.1, 3.3, 6.5], [1988, 3.2, 3.2, 6.1], [1989, 3.2, 3.1, 5.8], [1990, 3.1, 3.0, 5.6],
  [1991, 3.1, 2.9, 5.0], [1992, 2.7, 2.6, 5.1], [1993, 2.7, 2.6, 4.8], [1994, 2.6, 2.4, 4.3], [1995, 2.6, 2.3, 3.8], [1996, 2.4, 2.2, 3.5], [1997, 2.2, 2.2, 3.3], [1998, 2.1, 2.1, 3.1], [1999, 2.1, 2.1, 3.0], [2000, 2.1, 2.1, 3.1],
  [2001, 2.1, 2.0, 3.1], [2002, 1.5, 2.0, 3.4], [2003, 1.5, 2.0, 3.8], [2004, 1.6, 1.9, 4.0], [2005, 1.7, 1.8, 4.0], [2006, 1.6, 1.8, 4.1], [2007, 1.4, 1.7, 4.2], [2008, 1.42, 1.69, 5.04], [2009, 1.53, 1.7, 5.32], [2010, 1.49, 1.63, 4.81],
  [2011, 1.49, 1.55, 4.78], [2012, 1.41, 1.52, 4.42], [2013, 1.44, 1.49, 4.08],
];
