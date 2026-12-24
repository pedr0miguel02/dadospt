/**
 * Palavras compostas com hífen ("recém-diplomados", "nados-vivos", "toneladas-quilómetro") e intervalos
 * como "20-34" não se partem no fim da linha: o site não deixa palavras separadas por hífen (pedido do Pedro).
 *
 * Depois de cada hífen entre letras ou algarismos entra o carácter invisível U+2060 (word joiner), que impede a
 * quebra de linha nesse ponto sem mudar o aspeto do texto. A fonte do site não tem o hífen que não
 * quebra (U+2011), por isso usa-se o hífen normal seguido deste carácter.
 *
 * Nos sítios onde o texto sai do site (títulos para os motores de busca, partilha, procura), o
 * carácter tira-se com semJuntor().
 */
const JUNTOR = "⁠";

export function semQuebraNoHifen(s: string): string {
  return s.replace(/([\p{L}\d])-(?=[\p{L}\d])/gu, `$1-${JUNTOR}`);
}

/** "(= 100)", "2015 = 100": o sinal de igual fica sempre agarrado ao que vem antes e depois. */
export function semQuebraNoIgual(s: string): string {
  return s.replace(/(\S) = (?=\S)/g, "$1\u00a0=\u00a0").replace(/\(= (?=\S)/g, "(=\u00a0");
}

export function semJuntor(s: string): string {
  return s.replaceAll(JUNTOR, "");
}

/** Número de letras da palavra mais comprida (para o título caber no ecrã sem partir palavras). */
export function maiorPalavra(s: string): number {
  return Math.max(...semJuntor(s).split(/\s+/).map((p) => [...p].length));
}

/** Campos de texto que aparecem no site (nunca identificadores, endereços ou períodos). */
const CAMPOS = new Set(["nome", "pergunta", "explicacao", "como_ler", "unidade", "rotulo", "rotulo_vista", "rotulo_categoria", "titulo", "citacao", "notas", "mensagem_estado"]);

/** Aplica semQuebraNoHifen aos campos de texto de um objeto lido dos dados (e dos objetos dentro dele). */
export function prepararTextos<T>(o: T): T {
  if (Array.isArray(o)) {
    o.forEach((x) => prepararTextos(x));
  } else if (o && typeof o === "object") {
    const r = o as Record<string, unknown>;
    for (const [k, v] of Object.entries(r)) {
      if (typeof v === "string") {
        if (CAMPOS.has(k)) r[k] = semQuebraNoIgual(semQuebraNoHifen(v));
      } else if (v && typeof v === "object" && k !== "observacoes") {
        prepararTextos(v);
      }
    }
  }
  return o;
}

/** "Variação real…" → "variação real…" (para seguir «O que mede:»). As siglas ficam como estão
 *  ("PIB nominal", "IRS"). */
export function minuscula(s: string): string {
  if (/^\p{Lu}{2}/u.test(s)) return s;
  return s.charAt(0).toLowerCase() + s.slice(1);
}

/**
 * O nome de um indicador com «em Portugal» (títulos, descrições, RSS), menos quando o nome já diz de onde são os
 * valores ou eles não são de Portugal: «Competitividade de Portugal pelos preços», «Câmbio do euro face ao dólar»,
 * «Taxa de juro do BCE», «Curva de rendimentos da Zona Euro», a Euribor (ids zona-euro.*).
 */
/**
 * Se o valor em destaque de uma página é o de Portugal (para dizer «Portugal: …» nas imagens de partilha). Não é na
 * Euribor, na €STR, na taxa do BCE, no câmbio do euro nem na curva de rendimentos da Zona Euro; é nas comparações
 * «… na Zona Euro», em que o número grande é o de Portugal.
 */
export function valoresDePortugal(nome: string, id: string): boolean {
  if (id.startsWith("zona-euro.")) return false;
  if (/ na Zona Euro$/.test(nome) || /\bPortugal\b/.test(nome)) return true;
  return !/\b(Zona Euro|euro|BCE)\b|€STR/.test(nome);
}

export function nomeEmPortugal(nome: string, id: string): string {
  return /\b(Portugal|Zona Euro|euro|BCE)\b|€STR/.test(nome) || id.startsWith("zona-euro.") ? nome : `${nome} em Portugal`;
}

/** Um nome com uma palavra que não cabe num título grande ao lado do brasão, no telemóvel (Entroncamento). */
export const nomeComprido = (nome: string) => nome.split(/[\s-]+/).some((p) => p.length > 11);
