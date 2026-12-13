/**
 * Páginas que se abrem por inteiro (sem a navegação interna do Next.js): as de cada concelho e as de
 * cada indicador. São as mais pesadas e as mais numerosas (308 + perto de 400), e o ficheiro de
 * navegação de cada uma (<página>.txt) repete o que já vai no HTML; sem ele, cada publicação na
 * Vercel ocupa cerca de um quarto menos (o plano gratuito tem 10 GB para todas as publicações
 * guardadas). scripts/depois-da-compilacao.mjs apaga esses ficheiros; se faltar alguma ligação, o
 * Next.js também abre a página por inteiro quando não encontra o ficheiro.
 */
const INTEIRAS = /^\/(?:concelhos|indicadores)\/([^/?#]+)(?:[?#]|$)/;
/** Páginas destas pastas que não são de um concelho nem de um indicador (e são leves). */
const OUTRAS = new Set(["comparar", "atlas", "encontrar", "bportugal", "eurostat", "fonte", "ver"]);

export function abreInteira(href: string): boolean {
  const m = INTEIRAS.exec(href);
  return !!m && !OUTRAS.has(m[1]);
}
