/**
 * A procura dentro de uma lista de opções (países, concelhos, hospitais…): usada por todas as caixas
 * onde se escreve para encontrar uma opção. Ignora acentos e maiúsculas, aceita as palavras por qualquer
 * ordem («impostos gasolina») e também encontra as opções de um grupo pelo nome do grupo («Espanha»).
 */

/** @param {string} t */
export function simplificar(t) {
  return t.replaceAll("\u2060", "").replaceAll("\u00a0", " ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

/**
 * As opções que correspondem ao que se escreveu, das mais próximas para as mais distantes: o nome exato, os que
 * começam assim, os que têm uma palavra que começa assim, os que o têm a meio e, por fim, os do grupo com esse nome.
 * As opções do mesmo grupo ficam juntas, e o grupo com a melhor correspondência vem primeiro.
 * @template {{ rotulo: string, grupo?: string, extra?: string }} T
 * @param {T[]} opcoes
 * @param {string} escrito
 * @returns {T[]}
 */
export function filtrarOpcoes(opcoes, escrito) {
  const n = simplificar(escrito);
  if (!n) return opcoes;
  const pedidas = n.split(/\s+/);
  /** @param {T} o */
  const nivel = (o) => {
    const nome = simplificar(o.rotulo);
    if (nome === n) return 0;
    if (nome.startsWith(n)) return 1;
    const tudo = o.extra ? `${nome} ${simplificar(o.extra)}` : nome;
    const palavras = tudo.split(/[\s(),./-]+/);
    if (pedidas.every((q) => palavras.some((p) => p.startsWith(q)))) return 2;
    if (pedidas.every((q) => tudo.includes(q))) return 3;
    return o.grupo && simplificar(o.grupo).startsWith(n) ? 4 : 5;
  };
  const achadas = opcoes.map((o, i) => ({ o, i, v: nivel(o) })).filter((x) => x.v < 5);
  /** @type {Map<string, { v: number, i: number }>} */
  const grupos = new Map();
  for (const { o, i, v } of achadas) {
    const g = grupos.get(o.grupo ?? "");
    if (!g) grupos.set(o.grupo ?? "", { v, i });
    else if (v < g.v) g.v = v;
  }
  return achadas
    .sort((a, b) => {
      const ga = grupos.get(a.o.grupo ?? ""), gb = grupos.get(b.o.grupo ?? "");
      if (ga && gb && ga !== gb) return ga.v - gb.v || ga.i - gb.i;
      return a.v - b.v || a.i - b.i;
    })
    .map((x) => x.o);
}
