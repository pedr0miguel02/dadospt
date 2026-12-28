/** Contas anuais dos partidos: os tipos e os nomes de data/temas/contas-partidos.json. Sem módulos do servidor. */
import { euros } from "./euros";

/**
 * Um ano de um partido, em euros. `r` e `g`: rendimentos por origem e gastos por natureza; `R`, `G`, `res`: os totais e o resultado
 * publicado; `bl`: ativo, fundos, passivo e empréstimos; `prox`: sem contas entregues nesse ano, com os valores do documento seguinte;
 * `entrega`: «s» ou «n», a data (só quando foi depois de 31 de maio do ano seguinte) e a data da versão corrigida; `cor`: rendimentos, resultado e ativo que o partido corrigiu nas contas do ano seguinte.
 */
export interface ContaAno { r: Record<string, number>; g: Record<string, number>; R: number; G: number; res: number; bl: [number, number, number, number] | null; doc: string; prox?: 1; nota?: string; cor?: [number | null, number | null, number | null] }
export interface PartidoContas { id: string; sigla: string; nome: string; entrega: Record<string, [string, (string | null)?, (string | null)?]>; contas: Record<string, ContaAno> }
export interface DadosContasPartidos { fonte: string; url: string; lido: string; anos: number[]; partidos: PartidoContas[] }

export const DOCUMENTOS = "https://www.tribunalconstitucional.pt/tc/";
export const TODOS = "todos";

/** As origens dos rendimentos, juntas em famílias com a mesma cor. */
export const FAMILIAS = [
  { id: "estado", nome: "Subvenções do Estado", cor: "var(--azulejo)", k: ["estado", "campanhaEstado"] },
  { id: "filiados", nome: "Filiados e eleitos", cor: "var(--s-de)", k: ["filiados", "eleitos"] },
  { id: "donativos", nome: "Donativos e angariação de fundos", cor: "var(--s-es)", k: ["donativos", "angariacao"] },
  { id: "campanha", nome: "Outros rendimentos de campanha", cor: "var(--s-el)", k: ["campanhaOutros", "transferencias"] },
  { id: "outros", nome: "Vendas e outros", cor: "var(--s-regiao)", k: ["vendas", "outros"] },
  { id: "conjunto", nome: "Sem separação por origem", cor: "var(--cdp-riscas)", k: ["conjunto"] },
] as const;
export const ORIGENS: Record<string, string> = {
  estado: "Subvenção anual do Estado", campanhaEstado: "Subvenção do Estado para campanhas", filiados: "Quotas e contribuições de filiados", eleitos: "Contribuições de candidatos e eleitos",
  donativos: "Donativos", angariacao: "Angariação de fundos", campanhaOutros: "Outros rendimentos de campanha", transferencias: "Transferências do partido para campanhas", vendas: "Vendas e serviços prestados", outros: "Outros rendimentos", conjunto: "Rendimentos sem separação por origem",
};
export const GASTOS: Record<string, string> = { pessoal: "Pessoal", servicos: "Fornecimentos e serviços externos", campanhas: "Campanhas eleitorais", depreciacoes: "Depreciações", juros: "Juros", outros: "Outros gastos" };

const CURTO: Record<string, string> = { a: "Aliança", ch: "Chega", livre: "Livre", nd: "Nova Direita", purp: "(A)TUA", nc: "Nós, Cidadãos!" };
export const curtoDe = (p: { id: string; sigla: string }) => CURTO[p.id] ?? p.sigla;
/** A sigla com que o símbolo está guardado em components/SimboloPartido.tsx. */
export const simboloDe = (p: { id: string; sigla: string }) => (p.id === "nd" ? "Nova Direita" : p.id === "nc" ? "Nós, Cidadãos!" : p.id === "purp" ? "(A)TUA" : p.sigla);

export const familia = (c: ContaAno, k: readonly string[]) => k.reduce((t, x) => t + (c.r[x] ?? 0), 0);
export const pc = (v: number, t: number) => `${((v / t) * 100).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: Math.abs(v / t) < 0.0995 ? 1 : 0 })}\u00a0%`;
/** Abaixo de 100 mil euros, o valor ao euro: num partido pequeno, os arredondamentos escondiam o resultado. */
export const eur = (v: number) => (Math.abs(v) < 1e5 ? `${v < 0 ? "−" : ""}${Math.abs(Math.round(v)).toString().replace(/\B(?=(\d{3})+$)/g, " ")} €` : euros(v)).replace(/ /g, "\u00a0");

/** A soma das contas publicadas de todos os partidos num ano. */
export function somar(d: DadosContasPartidos, ano: number): ContaAno | null {
  const l = d.partidos.flatMap((p) => (p.contas[ano] ? [p.contas[ano]] : []));
  if (!l.length) return null;
  const junta = (q: "r" | "g") => { const o: Record<string, number> = {}; for (const c of l) for (const [k, v] of Object.entries(c[q])) o[k] = (o[k] ?? 0) + v; return o; };
  const s = (q: "R" | "G" | "res") => l.reduce((t, c) => t + c[q], 0), b = l.flatMap((c) => (c.bl ? [c.bl] : []));
  return { r: junta("r"), g: junta("g"), R: s("R"), G: s("G"), res: s("res"), bl: [0, 1, 2, 3].map((k) => b.reduce((t, x) => t + x[k], 0)) as ContaAno["bl"], doc: "" };
}

export function analiseContasPartidos(d: DadosContasPartidos): { destaque: string; texto: string }[] {
  const u = d.anos.at(-1)!, l = d.partidos.flatMap((p) => (p.contas[u] ? [{ p, c: p.contas[u] }] : [])), t = somar(d, u)!, E = (v: number) => euros(Math.abs(v));
  const maior = l.reduce((a, b) => (b.c.R > a.c.R ? b : a)), ativo = l.filter((x) => x.c.bl).reduce((a, b) => (b.c.bl![0] > a.c.bl![0] ? b : a)), passivo = l.filter((x) => x.c.bl).reduce((a, b) => (b.c.bl![2] > a.c.bl![2] ? b : a));
  const lucro = l.reduce((a, b) => (b.c.res > a.c.res ? b : a)), perda = l.reduce((a, b) => (b.c.res < a.c.res ? b : a)), falta = d.partidos.filter((p) => p.entrega[u]?.[0] === "n"), negativos = l.filter((x) => x.c.bl && x.c.bl[1] < 0);
  const todos = d.partidos.flatMap((p) => Object.entries(p.contas).map(([a, c]) => ({ p, a, c }))), max = todos.reduce((a, b) => (b.c.R > a.c.R ? b : a));
  const FEM = new Set(["il", "a", "nd", "adn"]), o = (x: { p: PartidoContas }) => `${FEM.has(x.p.id) ? "a" : "o"} **${curtoDe(x.p)}**`, d_ = (x: { p: PartidoContas }) => `d${o(x)}`, sub = max.c.r.campanhaEstado ?? 0;
  return [
    { destaque: euros(t.R), texto: `Soma dos rendimentos dos **${l.length} partidos** com contas publicadas de ${u}. Os gastos somaram ${E(t.G)}.` },
    { destaque: euros(maior.c.R), texto: `Rendimentos do partido com o valor mais alto em ${u}, ${o(maior)}. Os gastos foram de ${E(maior.c.G)}.` },
    { destaque: euros(lucro.c.res), texto: `Maior resultado positivo de ${u}, ${d_(lucro)}. O maior resultado negativo foi o ${d_(perda)}, com ${E(perda.c.res)} de gastos acima dos rendimentos.` },
    { destaque: euros(ativo.c.bl![0]), texto: `Ativo ${d_(ativo)} no fim de ${u}, o mais alto. O passivo mais alto era o ${d_(passivo)}, com ${E(passivo.c.bl![2])}.` },
    { destaque: String(negativos.length), texto: `**${negativos.length} partidos** tinham no fim de ${u} um passivo superior ao ativo: ${negativos.map((x) => curtoDe(x.p)).sort((a, b) => a.localeCompare(b, "pt")).join(", ").replace(/, ([^,]*)$/, " e $1")}.` },
    { destaque: String(falta.length), texto: `**${falta.length} partidos** não entregaram as contas de ${u}, segundo a Entidade das Contas: ${falta.map(curtoDe).sort((a, b) => a.localeCompare(b, "pt")).join(", ").replace(/, ([^,]*)$/, " e $1")}.` },
    { destaque: max.a, texto: `Ano com os rendimentos mais altos de um partido desde ${d.anos[0]}: ${E(max.c.R)}, ${`n${o(max)}`}.${sub ? ` Desse valor, ${E(sub)} são subvenções do Estado para campanhas eleitorais.` : ""}` },
  ];
}
