/** Ocupação do solo: os tipos e os nomes de data/ocupacao-solo.json e de public/solo/concelhos.json. Sem módulos do servidor. */
export type IdSerie = "s1" | "s2";
/** Uma série da COS: hectares por classe e ano, por classe detalhada e ano, e o que mudou entre a primeira e a última edição (linha: antes; coluna: depois). */
export interface Serie { anos: string[]; referencia: string; classes: Record<string, string>; total: Record<string, number[]>; detalhe: Record<string, Record<string, number>>; mudou: number[][] }
export interface DadosSolo { fonte: string; series: Record<IdSerie, Serie>; nomes: Record<string, string>; mapa: { largura: number; altura: number; metros: number } }
/** [código, contorno, lugar da imagem no mapa, hectares do concelho, hectares por ano e classe na série 1 e na série 2] */
export type ConcelhoSolo = [string, string, [number, number, number, number], number, number[][], number[][]];
export interface ConcelhosSolo { concelhos: ConcelhoSolo[]; distritos: string }

/** As nove classes: a cor é a mesma no mapa e nos gráficos. */
export const CLASSES = [
  { c: 1, nome: "Territórios artificializados", cor: "#e02b3c", ex: "Casas, estradas, fábricas, pedreiras, equipamentos e jardins." },
  { c: 2, nome: "Agricultura", cor: "#f2a92b", ex: "Culturas temporárias, arrozais, vinhas, pomares e olivais." },
  { c: 3, nome: "Pastagens", cor: "#dfe486", ex: "Terreno com erva para o gado, semeada ou espontânea." },
  { c: 4, nome: "Superfícies agroflorestais", cor: "#9a6428", ex: "Árvores dispersas com cultivo ou pasto por baixo, como os montados." },
  { c: 5, nome: "Florestas", cor: "#17734a", ex: "Terreno com árvores florestais, como eucaliptos, pinheiros, sobreiros e carvalhos." },
  { c: 6, nome: "Matos", cor: "#b687cf", ex: "Vegetação arbustiva, como urze, giesta, tojo e esteva." },
  { c: 7, nome: "Espaços descobertos", cor: "#9aa3ad", ex: "Praias, dunas, rocha nua e vegetação esparsa." },
  { c: 8, nome: "Zonas húmidas", cor: "#10a99a", ex: "Pauis, sapais e zonas entre marés." },
  { c: 9, nome: "Massas de água", cor: "#2467e6", ex: "Rios, albufeiras, lagoas costeiras e estuários." },
] as const;
export const classe = (c: number) => CLASSES[c - 1];
/** A ordem das listas: da classe com mais área para a que tem menos. */
export const ORDEM = [5, 2, 6, 3, 4, 1, 9, 7, 8];
export const ordemDe = (s: Serie) => { const v = s.total[s.anos.at(-1)!]; return [...ORDEM].sort((a, b) => v[b - 1] - v[a - 1]); };
export const NOME_SERIE: Record<IdSerie, string> = { s1: "1995 a 2018", s2: "2018 a 2025" };
export const CONTINENTE = "continente";

export const ha = (v: number) => Math.round(v).toString().replace(/\B(?=(\d{3})+$)/g, "\u00a0");
export const pct = (v: number, casas = Math.abs(v) < 9.95 ? 1 : 0) => `${v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: casas, maximumFractionDigits: casas })}\u00a0%`;
export const sinal = (v: number, t: string) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${t.replace(/^[−-]/, "")}`;
export const soma = (l: number[]) => l.reduce((a, b) => a + b, 0);

/** As árvores do desenho das florestas: a forma da copa, o tom e o código de cada espécie em cada série. */
export const ARVORES: { id: string; nome: string; copa: "alta" | "larga" | "guarda-sol" | "cone" | "redonda"; cor: string; s1?: string; s2?: string }[] = [
  { id: "eucalipto", nome: "Eucalipto", copa: "alta", cor: "#5f9e8a", s1: "5.1.1.5", s2: "5.1.1.6" },
  { id: "bravo", nome: "Pinheiro bravo", copa: "cone", cor: "#1f6b43", s1: "5.1.2.1", s2: "5.1.2.1" },
  { id: "sobreiro", nome: "Sobreiro", copa: "larga", cor: "#6f8f3a", s1: "5.1.1.1", s2: "5.1.1.1" },
  { id: "folhosas", nome: "Outras folhosas", copa: "redonda", cor: "#7fb24c", s1: "5.1.1.7", s2: "5.1.1.8" },
  { id: "carvalhos", nome: "Outros carvalhos", copa: "redonda", cor: "#4f8433", s1: "5.1.1.3", s2: "5.1.1.3" },
  { id: "manso", nome: "Pinheiro manso", copa: "guarda-sol", cor: "#2f7f4d", s1: "5.1.2.2", s2: "5.1.2.2" },
  { id: "azinheira", nome: "Azinheira", copa: "larga", cor: "#5c7550", s1: "5.1.1.2", s2: "5.1.1.2" },
  { id: "resinosas", nome: "Outras resinosas", copa: "cone", cor: "#2c5a4c", s1: "5.1.2.3", s2: "5.1.2.3" },
  { id: "castanheiro", nome: "Castanheiro", copa: "redonda", cor: "#8fa83a", s1: "5.1.1.4", s2: "5.1.1.4" },
  { id: "invasoras", nome: "Espécies invasoras", copa: "redonda", cor: "#c9b13a", s1: "5.1.1.6" },
  { id: "acacias", nome: "Acácias", copa: "redonda", cor: "#c9b13a", s2: "5.1.1.7" },
  { id: "alfarrobeira", nome: "Alfarrobeira", copa: "larga", cor: "#6b7f45", s2: "5.1.1.5" },
];

export function analiseSolo(d: DadosSolo, por: ConcelhosSolo | null, nomes: Map<string, { nome: string }>): { destaque: string; texto: string }[] {
  const N = d.series.s2, V = d.series.s1, u = N.anos.at(-1)!, a = N.anos[0], v0 = V.anos[0], v1 = V.anos.at(-1)!, T = soma(N.total[u]), nome = (s: IdSerie, c: string) => d.nomes[`${s}.${c}`].charAt(0).toLowerCase() + d.nomes[`${s}.${c}`].slice(1);
  const mais = [...CLASSES].sort((x, y) => N.total[u][y.c - 1] - N.total[u][x.c - 1])[0], dif = (s: Serie, de: string, ate: string) => Object.keys(s.detalhe[ate]).flatMap((c) => { const x = s.detalhe[de][c], y = s.detalhe[ate][c]; return x === undefined ? [] : [{ c, x, y, d: y - x, p: ((y - x) / x) * 100 }]; });
  const n = dif(N, a, u), sobe = n.reduce((m, z) => (z.d > m.d ? z : m)), desce = n.reduce((m, z) => (z.d < m.d ? z : m)), ritmo = n.filter((z) => z.x >= 1000).reduce((m, z) => (z.p > m.p ? z : m));
  const g = CLASSES.map((k) => ({ k, x: V.total[v0][k.c - 1], y: V.total[v1][k.c - 1] })), cl = [...g].sort((p, q) => (q.y - q.x) / q.x - (p.y - p.x) / p.x), f = dif(V, v0, v1).filter((z) => z.c.startsWith("5.")), fs = f.reduce((m, z) => (z.d > m.d ? z : m)), fd = f.reduce((m, z) => (z.d < m.d ? z : m));
  const troca = V.mudou.flatMap((l, i) => l.map((x, j) => ({ i, j, x }))).filter((z) => z.i !== z.j).reduce((m, z) => (z.x > m.x ? z : m)), mudou = soma(V.mudou.flatMap((l, i) => l.filter((_, j) => j !== i)));
  const topo = por?.concelhos.map((c) => ({ c: c[0], p: (c[5].at(-1)![mais.c - 1] / soma(c[5].at(-1)!)) * 100 })).reduce((m, z) => (z.p > m.p ? z : m));
  return [
    { destaque: pct((N.total[u][mais.c - 1] / T) * 100), texto: `Parte de Portugal continental ocupada por **${mais.nome.toLowerCase()}** em ${u}, a classe com mais área: ${ha(N.total[u][mais.c - 1])} hectares.${topo ? ` O concelho com a percentagem mais alta era **${nomes.get(topo.c)?.nome}**, com ${pct(topo.p)}.` : ""}` },
    { destaque: pct((mudou / soma(V.mudou.flat())) * 100), texto: `Parte do território que mudou de classe entre ${v0} e ${v1}. A mudança com mais área foi de **${classe(troca.i + 1).nome.toLowerCase()}** para **${classe(troca.j + 1).nome.toLowerCase()}**: ${ha(troca.x)} hectares.` },
    { destaque: sinal(1, pct(((cl[0].y - cl[0].x) / cl[0].x) * 100)), texto: `Aumento dos **${cl[0].k.nome.toLowerCase()}** entre ${v0} e ${v1}, o maior das nove classes em percentagem.` },
    { destaque: sinal(fs.d, pct(fs.p)), texto: `Mudança da área de **${nome("s1", fs.c)}** entre ${v0} e ${v1}, o tipo de floresta que mais aumentou: de ${ha(fs.x)} para ${ha(fs.y)} hectares. O que mais diminuiu foi o de **${nome("s1", fd.c)}**: de ${ha(fd.x)} para ${ha(fd.y)} hectares.` },
    { destaque: `×\u00a0${(ritmo.y / ritmo.x).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })}`, texto: `Aumento da área de **${nome("s2", ritmo.c)}** entre ${a} e ${u}, o maior em proporção entre as classes detalhadas com mais de mil hectares: de ${ha(ritmo.x)} para ${ha(ritmo.y)} hectares.` },
    { destaque: sinal(sobe.d, pct(sobe.p)), texto: `Mudança da área de **${nome("s2", sobe.c)}** entre ${a} e ${u}, a classe detalhada que mais aumentou em hectares: de ${ha(sobe.x)} para ${ha(sobe.y)}. A que mais diminuiu foi a de **${nome("s2", desce.c)}**: de ${ha(desce.x)} para ${ha(desce.y)} hectares.` },
  ];
}
