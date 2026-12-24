/**
 * Bandeiras dos Estados-membros e da União Europeia, nas proporções oficiais de cada país (public/bandeiras).
 * Desenhos do projeto country-flags (Hampus Nilsson), tirados da Wikimedia Commons e acertados pela lei de
 * cada país; as bandeiras nacionais são do domínio público. Sem leitura de ficheiros: serve também no navegador.
 */

/** Largura a dividir pela altura de cada bandeira (ex.: Portugal, 3:2). */
export const PROPORCAO: Record<string, number> = {
  at: 1.5,
  be: 1.1538,
  bg: 1.6667,
  cy: 1.5,
  cz: 1.5,
  de: 1.6667,
  dk: 1.3214,
  ee: 1.5714,
  es: 1.5,
  eu: 1.5,
  fi: 1.6364,
  fr: 1.5,
  gr: 1.5,
  hr: 2.0,
  hu: 2.0,
  ie: 2.0,
  it: 1.5,
  lt: 1.6667,
  lu: 1.6667,
  lv: 2.0,
  mt: 1.5,
  nl: 1.5,
  pl: 1.6,
  pt: 1.5,
  ro: 1.5,
  se: 1.6,
  si: 2.0,
  sk: 1.5,
};

/** Código ISO da bandeira a partir do código do Eurostat ("EL" é a Grécia; a média da UE leva a bandeira europeia). */
export function isoBandeira(codigo: string): string | null {
  if (/^EA/.test(codigo)) return null;
  const iso = codigo === "EU27_2020" || codigo === "EU" ? "eu" : codigo === "EL" ? "gr" : codigo.toLowerCase();
  return PROPORCAO[iso] ? iso : null;
}

export function ficheiroBandeira(codigo: string): string | null {
  const iso = isoBandeira(codigo);
  return iso ? `/bandeiras/${iso}.svg` : null;
}

/** Largura de uma bandeira com a altura dada. */
export function larguraBandeira(codigo: string, altura: number): number {
  const iso = isoBandeira(codigo);
  return Math.round(altura * (iso ? PROPORCAO[iso] : 1.5));
}
