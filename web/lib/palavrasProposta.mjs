/**
 * Como se partem em palavras os textos oficiais e o que se escreve na procura: têm de dar o mesmo dos dois lados, por isso está num ficheiro só,
 * lido pelo site (lib/procuraEuropeia.ts) e por quem monta o índice (scripts/indice-propostas.mjs).
 */
const LIGACAO = new Set("a ao aos as com da das de do dos e em na nas no nos o os ou para pela pelas pelo pelos por que se um uma the of and".split(" "));

/** Sem acentos, em minúsculas e só com letras e algarismos. */
export const simples = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const PROPRIAS = { pais: "pais", paises: "pais", meses: "mes", mais: "mais", leis: "lei", reis: "rei", maes: "mae", arvores: "arvore", hectares: "hectare", fosseis: "fossil", texteis: "textil", faceis: "facil", dificeis: "dificil", uteis: "util", inuteis: "inutil", repteis: "reptil" };
/** A mesma palavra no singular e no plural: «negociações» e «negociação», «sociais» e «social», «jovens» e «jovem», «países» e «país». */
export function raiz(p) {
  if (p.length < 4 || /\d/.test(p) || p.endsWith("ss")) return p;
  if (Object.hasOwn(PROPRIAS, p)) return PROPRIAS[p];
  if (/(oes|aes|aos)$/.test(p)) return `${p.slice(0, -3)}ao`;
  if (p.endsWith("is")) return `${p.slice(0, /[aeou]is$/.test(p) ? -2 : -1)}l`;
  if (p.endsWith("ns")) return `${p.slice(0, -2)}m`;
  if (/(gu|[cdln])eses$/.test(p)) return p.slice(0, -3);
  if (/([aeio]r|[aeiou]z)es$/.test(p)) return p.slice(0, -2);
  return p.endsWith("s") ? p.slice(0, -1) : p;
}

/** As palavras que contam, por ordem. */
export const palavras = (t) => (simples(t).match(/[a-z0-9]+/g) ?? []).filter((p) => !LIGACAO.has(p)).map(raiz);

/** Em que ficheiro do índice está uma palavra ou um par de palavras seguidas. */
export const GAVETAS = 512;
export function gaveta(termo) {
  if (!termo.includes(" ")) return `p-${termo.slice(0, 2)}`;
  let h = 5381;
  for (let i = 0; i < termo.length; i++) h = ((h * 33) ^ termo.charCodeAt(i)) >>> 0;
  return `s-${h % GAVETAS}`;
}
