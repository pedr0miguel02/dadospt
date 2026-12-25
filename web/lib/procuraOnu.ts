/** As votações da ONU numa lista só, da mais recente para a mais antiga, e a procura nos títulos, em português e em inglês, e nos códigos. */
import { outrosNomes } from "./nomesCorrentes";
import type { Letra, ListaVotos, Resultado } from "./onuVotosTipos";
import { palavras, raiz, simples } from "./palavrasProposta.mjs";

export interface Votacao {
  orgao: "AG" | "CS"; /** A linha em letras.txt (só na Assembleia Geral). */ i: number;
  dia: string; codigo: string; pt: string; en: string; r: Resultado | null;
  /** A favor, contra e abstenções; `null` quando a fonte não os conta. */
  s: number | null; n: number; a: number; contra: string; abst: string; fora: string; /** Quem estava à mesa, no Conselho; vazio se a fonte não diz. */ mesa: string;
  /** O voto de Portugal; «S» quando se aprovou sem votação. */ pt_: Letra | "S"; id: number | null;
}
const quantos = (t: string) => (t ? t.split(" ").length : 0), tem = (t: string, c: string) => ` ${t} `.includes(` ${c} `);

export function votacoes(l: ListaVotos): Votacao[] {
  const ag = l.ag.map(([dia, codigo, t, s, n, a, id, voto], i): Votacao => ({ orgao: "AG", i, dia, codigo: `A/RES/${codigo}`, pt: l.titulos[t][1] ?? l.titulos[t][0], en: l.titulos[t][0], r: null, s, n, a, contra: "", abst: "", fora: "", mesa: "", pt_: voto, id }));
  const cs = l.cs.map(([dia, codigo, en, pt, r, contra, abst, fora, m, id]): Votacao => {
    const mesa = m < 0 ? "" : l.mesas[m], n = quantos(contra), a = quantos(abst);
    return { orgao: "CS", i: -1, dia, codigo: /^\d+$/.test(codigo) ? `S/RES/${codigo} (${dia.slice(0, 4)})` : codigo, pt, en, r, s: mesa && r !== "S" ? quantos(mesa) - n - a - quantos(fora) : null, n, a, contra, abst, fora, mesa, pt_: !tem(mesa, "PT") ? "-" : r === "S" ? "S" : tem(contra, "PT") ? "N" : tem(abst, "PT") ? "A" : tem(fora, "PT") ? "X" : "Y", id };
  });
  // O mesmo dia: primeiro o Conselho, e as mais recentes de cada lista à frente
  return [...cs, ...ag].map((v, k) => ({ v, k })).sort((a, b) => (a.v.dia === b.v.dia ? b.k - a.k : a.v.dia < b.v.dia ? 1 : -1)).map((x) => x.v);
}
/** Um nome que não se repete, para a ligação e para o React. */
export const chaveVoto = (v: Votacao) => `${v.codigo}|${v.dia}|${v.s}-${v.n}-${v.a}|${v.i}`;

/** O registo na biblioteca e o texto, nas páginas da ONU. */
export function ligacoesOnu(v: Votacao): { registo: string | null; texto: string | null } {
  const c = v.orgao === "AG" ? v.codigo.replace(/\[.*$/, "").replace(/(\d)[A-Z]+$/, "$1").replace(/(\))[A-Z]$/, "$1") : v.codigo.replace(" (", "(").split(",")[0].trim();
  return { registo: v.id ? `https://digitallibrary.un.org/record/${v.id}` : null, texto: /^[AS]\//.test(c) ? `https://docs.un.org/en/${c}` : null };
}

const NOMES: [string, string][] = [["coreia do norte", "República Popular Democrática da Coreia"], ["coreia do sul", "República da Coreia"], ["birmania", "Mianmar"], ["burma", "Mianmar"], ["sahara", "Sara"], ["saara", "Sara"], ["zimbabwe", "Zimbabué"], ["armas atomicas", "armas nucleares"], ["ivory coast", "Costa do Marfim"]];
const cache = new WeakMap<Votacao[], Set<string>[]>();
/** As votações que têm todas as palavras no título (português ou inglês) ou no código; se nenhuma as tiver, a última pode estar a meio. */
export function procurarVotacoes(q: string, lista: Votacao[]): Votacao[] {
  let indice = cache.get(lista); if (!indice) { const feitos = new Map<string, string[]>(), de = (t: string) => { let p = feitos.get(t); if (!p) { p = palavras(t); feitos.set(t, p); } return p; }; indice = lista.map((v) => new Set([...de(v.pt), ...de(v.en), ...palavras(v.codigo)])); cache.set(lista, indice); }
  const k = ` ${simples(q).replace(/\s+/g, " ").trim()} `, outro = NOMES.find(([de]) => k.includes(` ${de} `));
  const variantes = [q, ...(outro ? [k.replace(` ${outro[0]} `, ` ${outro[1]} `)] : []), ...outrosNomes(q).map((n) => n.frase)].map(palavras).filter((v) => v.length); if (!variantes.length) return lista;
  const certas = lista.filter((_, i) => variantes.some((v) => v.every((p) => indice[i].has(p)))); if (certas.length) return certas;
  const ultima = simples(q).match(/[a-z0-9]+$/)?.[0] ?? "", antes = variantes[0].slice(0, -1); if (ultima.length < (antes.length ? 3 : 4)) return [];
  return lista.filter((_, i) => antes.every((p) => indice[i].has(p)) && [...indice[i]].some((p) => p.startsWith(ultima) || p.startsWith(raiz(ultima))));
}
