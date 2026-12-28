/**
 * O que os números de um território dizem, em frases escritas por regras (sem opinião e sem estimativas): os lugares nas
 * pontas, a distância ao país, os recordes, o que mais mudou em cinco anos, as subidas e descidas de lugar, as diferenças
 * entre concelhos e, nos distritos, o que pesa mais do que a população. Cada regra só escreve quando os dados a sustentam.
 */
import { prepEm } from "@/lib/lugares";
import "server-only";

import type { Achado } from "@/components/Analise";

import { lerDistritos, lerMapa } from "./dados";
import { autarquicas, nacionais } from "./eleicoes";
import { ganhos, porPartido, somar } from "./eleicoesCalc";
import { numero } from "./formato";
import { partido } from "./partidos";
import { doisValores, escreverValor, medidasCom, MEDIDAS, type Medida } from "./perfis";
import { emPeriodo, periodoLongo, POR_ANO } from "./periodos";
import type { Frequencia } from "./tipos";
import type { ValorTerritorio } from "./territorio";

/** A diferença entre duas percentagens diz-se em pontos percentuais, qualquer que seja o total («% dos trabalhadores», «% da população»). */
const emPercentagem = (unidade: string) => /^%/.test(unidade);

const maiuscula = (t: string) => t.replace(/^./, (c) => c.toUpperCase());
/** «2020», «o 2.º trimestre de 2020»: o período depois de «desde». */
const desde = (p: string, f: Frequencia) => `${f === "trimestral" || f === "semestral" || f === "letivo" ? "o " : ""}${periodoLongo(p, f)}`;
const ord = (n: number) => `${n.toLocaleString("pt-PT", { useGrouping: "always" })}.º`;

/** O lugar de um território num período anterior do mesmo ficheiro. */
function lugarEm(id: string, tipo: "mapa" | "distrito", periodo: string, codigo: string): { posicao: number; de: number } | null {
  const vs: Record<string, number> = tipo === "mapa"
    ? lerMapa(id)?.valores[periodo] ?? {}
    : Object.fromEntries((lerDistritos(id)?.distritos ?? []).filter((d) => d.valores[periodo] !== undefined).map((d) => [d.codigo, d.valores[periodo]]));
  const v = vs[codigo];
  if (v === undefined) return null;
  const todos = Object.values(vs);
  return { posicao: 1 + todos.filter((x) => x > v).length, de: todos.length };
}

export function analiseTerritorio(valores: ValorTerritorio[], medidas: Medida[], { codigo, entre, tipo = "mapa", concelhos = [], dentro = "" }: {
  codigo: string;
  /** «os 308 concelhos», «as 26 regiões». */
  entre: (n: number) => string;
  tipo?: "mapa" | "distrito";
  /** Os concelhos do grupo, para as diferenças entre eles. */
  concelhos?: { codigo: string; nome: string }[];
  /** «Dentro do distrito», «Dentro da região». */
  dentro?: string;
}): Achado[] {
  const com = medidasCom(valores, medidas);
  const usados = new Set<string>();
  const fora: Achado[] = [];
  const usar = (id: string, a: Achado) => { usados.add(id); fora.push(a); };
  const pais = (v: ValorTerritorio) => (v.continente ? "do continente" : "do país");

  // Nas pontas: o valor mais alto ou mais baixo, ou perto disso
  const pontas = com.map((x) => ({ ...x, d: Math.min(x.v.posicao - 1, x.v.de - x.v.posicao) })).filter((x) => !x.m.conta && x.v.de >= 9 && x.d < Math.max(1, x.v.de * 0.03)).sort((a, b) => a.d - b.d);
  for (const { m, v } of pontas.slice(0, 3)) {
    const alto = v.posicao <= v.de / 2;
    const lugar = alto ? v.posicao : v.de - v.posicao + 1;
    const [mais, art] = [alto ? (m.f ? "mais alta" : "mais alto") : m.f ? "mais baixa" : "mais baixo", m.f ? "a" : "o"];
    // O número em grande é o mesmo da frase: «8.ª mais baixa» e não «301.º»
    usar(m.id, { destaque: alto ? ord(lugar) : lugar > 1 ? `${lugar}.${m.f ? "ª" : "º"} ${mais}` : maiuscula(mais), texto: `${maiuscula(m.nome)} é ${art} **${lugar > 1 ? `${lugar}.${m.f ? "ª" : "º"} ` : ""}${mais}** entre ${entre(v.de)}: ${escreverValor(v, v.valor)} ${emPeriodo(v.periodo, v.frequencia)}.` });
  }

  // Longe do valor do país
  const longe = com.filter(({ m, v }) => !usados.has(m.id) && !m.sinal && !m.conta && v.total !== null && v.total > 0 && v.valor > 0)
    .map((x) => ({ ...x, r: x.v.valor / x.v.total! })).sort((a, b) => Math.abs(Math.log(b.r)) - Math.abs(Math.log(a.r)));
  for (const { m, v, r } of longe.filter((x) => Math.abs(Math.log(x.r)) > 0.12).slice(0, 2)) {
    const dif = v.valor - v.total!;
    const destaque = emPercentagem(v.unidade) ? `${dif > 0 ? "+" : "−"}${numero(Math.abs(dif), 1)} p.p.` : r >= 2 ? `${numero(r, 1)}×` : `${dif > 0 ? "+" : "−"}${numero(Math.abs(r - 1) * 100, 0)} %`;
    const como = emPercentagem(v.unidade) ? `está **${numero(Math.abs(dif), 1)} pontos percentuais ${dif > 0 ? "acima" : "abaixo"}** do valor ${pais(v)}` : r >= 2 ? `é **${numero(r, 1)} vezes** o valor ${pais(v)}` : `está **${numero(Math.abs(r - 1) * 100, 0)} % ${dif > 0 ? "acima" : "abaixo"}** do valor ${pais(v)}`;
    usar(m.id, { destaque, texto: `${maiuscula(m.nome)} ${como}: ${doisValores(v, v.valor, v.total!, ", em comparação com ")}.` });
  }

  // O que mais mudou em cinco anos
  const mudou = com.flatMap(({ m, v }) => {
    if (usados.has(m.id) || m.sinal) return [];
    const passos = 5 * POR_ANO[v.frequencia];
    const ult = v.evolucao[v.evolucao.length - 1];
    const antes = v.evolucao.find((e) => e[0] === ult[0] - passos);
    if (!antes || antes[2] <= 0 || (m.pandemia && /^202[01]/.test(antes[1]))) return [];
    return [{ m, v, antes: antes[2], c: emPercentagem(v.unidade) ? (v.valor - antes[2]) / 25 : v.valor / antes[2] - 1 }];
  }).sort((a, b) => Math.abs(b.c) - Math.abs(a.c));
  for (const { m, v, antes, c } of mudou.filter((x) => Math.abs(x.c) > 0.12).slice(0, 2)) {
    const sobe = c > 0;
    const q = emPercentagem(v.unidade) ? `${numero(Math.abs(v.valor - antes), 1)} pontos percentuais` : `${numero(Math.abs(v.valor / antes - 1) * 100, 0)} %`;
    usar(m.id, { destaque: emPercentagem(v.unidade) ? `${sobe ? "+" : "−"}${numero(Math.abs(v.valor - antes), 1)} p.p.` : `${sobe ? "+" : "−"}${numero(Math.abs(v.valor / antes - 1) * 100, 0)} %`, texto: `Em cinco anos, ${m.nome} **${sobe ? "subiu" : "desceu"} ${q}**, de ${doisValores(v, antes, v.valor, " para ")} (${periodoLongo(v.periodo, v.frequencia)}).` });
  }

  // Lugares ganhos ou perdidos
  const saltos = com.flatMap(({ m, v }) => {
    if (usados.has(m.id)) return [];
    const ult = v.evolucao[v.evolucao.length - 1];
    const alvo = ult[0] - Math.min(10 * POR_ANO[v.frequencia], ult[0]);
    const antes = v.evolucao.find((e) => e[0] >= alvo);
    if (!antes || ult[0] - antes[0] < 3 * POR_ANO[v.frequencia]) return [];
    const l = lugarEm(v.indicador.id, tipo, antes[1], codigo);
    if (!l || l.de < v.de * 0.9) return [];
    return [{ m, v, l, p: antes[1], s: l.posicao - v.posicao }];
  }).sort((a, b) => Math.abs(b.s) - Math.abs(a.s));
  const salto = saltos[0];
  if (salto && Math.abs(salto.s) >= Math.max(3, salto.v.de * 0.12)) {
    const { m, v, l, p, s } = salto;
    usar(m.id, { destaque: `${s > 0 ? "↑" : "↓"} ${Math.abs(s)}`, texto: `N${m.nome.startsWith("a ") ? "a" : "o"} ${m.nome.slice(2).replace(/,$/, "")}, **passou do ${ord(l.posicao)} para o ${ord(v.posicao)} lugar** entre ${entre(v.de)}, desde ${desde(p, v.frequencia)} (o 1.º é o valor mais alto).` });
  }

  // Recordes
  const recordes = com.flatMap(({ m, v }) => {
    if (usados.has(m.id) || v.evolucao.length < 8) return [];
    const antes = v.evolucao.slice(0, -1).map((e) => e[2]);
    const [max, min] = [Math.max(...antes), Math.min(...antes)];
    return v.valor > max || v.valor < min ? [{ m, v, alto: v.valor > max }] : [];
  });
  for (const { m, v, alto } of recordes.slice(0, 2)) {
    usar(m.id, { destaque: alto ? "Máximo" : "Mínimo", texto: `${maiuscula(m.nome)} está no **valor mais ${alto ? "alto" : "baixo"} desde ${desde(v.evolucao[0][1], v.frequencia)}**: ${escreverValor(v, v.valor)} ${emPeriodo(v.periodo, v.frequencia)}.` });
  }

  // As diferenças entre os concelhos do grupo
  if (concelhos.length > 3) {
    const nomes = new Map(concelhos.map((c) => [c.codigo, c.nome]));
    for (const m of MEDIDAS.filter((x) => ["pt.habitacao.vendas-m2", "pt.rendimentos.ganho-medio"].includes(x.id))) {
      const mapa = lerMapa(m.id);
      const p = mapa?.periodos[mapa.periodos.length - 1];
      if (!mapa || !p) continue;
      const vs = Object.entries(mapa.valores[p]).filter(([c]) => nomes.has(c)).sort((a, b) => a[1] - b[1]);
      if (vs.length < concelhos.length * 0.6) continue;
      const [a, b] = [vs[0], vs[vs.length - 1]];
      fora.push({ destaque: `${numero(b[1] / a[1], 1)}×`, texto: `${dentro}, ${m.nome} vai de ${escreverValor(mapa, a[1])} ${prepEm(nomes.get(a[0]) ?? "")} **${nomes.get(a[0])}** a ${escreverValor(mapa, b[1])} ${prepEm(nomes.get(b[0]) ?? "")} **${nomes.get(b[0])}** (${periodoLongo(p, mapa.frequencia)}).` });
    }
  }
  return fora;
}

/** O que o distrito pesa no país em cada coisa que se conta, ao lado do que pesa na população. */
export const CONTAGENS: { id: string; nome: string; na: string }[] = [
  { id: "ine.0009107", nome: "Estrangeiros residentes", na: "dos estrangeiros residentes" },
  { id: "ine.0008111", nome: "Camas dos hospitais públicos", na: "das camas dos hospitais públicos" },
  { id: "ine.0012773", nome: "Carros novos registados", na: "dos carros novos registados" },
  { id: "pt.habitacao.fogos-licenciados", nome: "Habitações novas licenciadas", na: "das casas novas licenciadas" },
  { id: "pt.economia.turismo", nome: "Dormidas de turistas", na: "das dormidas de turistas" },
  { id: "ine.0012841", nome: "Enfermeiros", na: "dos enfermeiros" },
  { id: "ine.0012838", nome: "Médicos", na: "dos médicos" },
  { id: "pt.populacao.nascimentos", nome: "Nascimentos", na: "dos nascimentos" },
  { id: "pt.populacao.obitos", nome: "Óbitos", na: "dos óbitos" },
  { id: "ine.0009218", nome: "Praias vigiadas", na: "das praias vigiadas" },
  { id: "pt.desporto.praticantes-federados", nome: "Praticantes federados", na: "dos praticantes federados" },
  { id: "pt.agricultura.producao-vinho", nome: "Produção de vinho", na: "da produção de vinho" },
  { id: "pt.protecao-social.rsi", nome: "Beneficiários do RSI", na: "dos beneficiários do RSI" },
  { id: "pt.educacao.inscritos-superior", nome: "Alunos do ensino superior", na: "dos alunos do ensino superior" },
  { id: "pt.justica.violencia-domestica", nome: "Crimes de violência doméstica", na: "dos crimes de violência doméstica" },
];
export interface PesoPais { id: string; nome: string; na: string; peso: number; periodo: string; href: string }
export function pesosDoDistrito(valores: ValorTerritorio[]): { populacao: number; itens: PesoPais[] } | null {
  const por = new Map(valores.map((v) => [v.indicador.id, v]));
  const pop = por.get("pt.populacao.residente");
  if (!pop?.total) return null;
  return {
    populacao: (pop.valor / pop.total) * 100,
    itens: CONTAGENS.flatMap((c) => { const v = por.get(c.id); return v?.total && !v.continente ? [{ ...c, peso: (v.valor / v.total) * 100, periodo: v.periodo, href: v.indicador.href }] : []; }),
  };
}
export function analisePesos(valores: ValorTerritorio[]): Achado[] {
  const p = pesosDoDistrito(valores);
  if (!p) return [];
  const ordem = [...p.itens].sort((a, b) => b.peso - a.peso);
  const [mais, menos] = [ordem[0], ordem[ordem.length - 1]];
  const f = (x: number) => `${numero(x, x < 10 ? 1 : 0)}\u00a0%`;
  const fora: Achado[] = [];
  if (mais && mais.peso > p.populacao * 1.25) fora.push({ destaque: f(mais.peso), texto: `Tem ${f(p.populacao)} da população do país e **${f(mais.peso)} ${mais.na}** (${mais.periodo.slice(0, 4)}).` });
  if (menos && menos.peso < p.populacao * 0.6) fora.push({ destaque: f(menos.peso), texto: `A menor percentagem do total do país é em ${menos.nome.replace(/^./, (c) => c.toLowerCase())}: tem **${f(menos.peso)} ${menos.na}**, menos do que os ${f(p.populacao)} da população.` });
  return fora;
}

/** Eleições: quem ganhou mais vezes as legislativas neste conjunto de concelhos e quantas câmaras tem cada partido. */
export function analiseEleicoes(codigos: string[], distrito: string | null, onde: string): Achado[] {
  const legs = nacionais("legislativas").eleicoes;
  const fora: Achado[] = [];
  const venc = legs.flatMap((e) => {
    const r = distrito ? e.distritos?.[distrito] : somar("", codigos.map((c) => e.concelhos?.[c]).filter((x) => !!x));
    const v = r && Object.keys(r.votos ?? {}).length ? porPartido(r)[0] : null;
    return v ? [{ ano: e.id, id: v.id }] : [];
  });
  if (venc.length > 5) {
    const conta = new Map<string, number>();
    for (const v of venc) conta.set(v.id, (conta.get(v.id) ?? 0) + 1);
    const [id, q] = [...conta.entries()].sort((a, b) => b[1] - a[1])[0];
    fora.push({ destaque: `${q} em ${venc.length}`, texto: q === venc.length ? `**${partido(id).sigla}** foi sempre o partido mais votado nas legislativas ${onde}, nas ${q} eleições desde ${venc[0].ano}, sozinho ou a liderar uma coligação.` : `**${partido(id).sigla}** foi o mais votado ${onde} em ${q} das ${venc.length} eleições legislativas desde ${venc[0].ano}, sozinho ou a liderar uma coligação.` });
  }
  const aut = autarquicas().eleicoes;
  const ult = aut[aut.length - 1];
  const rs = codigos.map((c) => ult.orgaos.CM.concelhos[c]).filter((x) => !!x);
  const g = ganhos(rs);
  if (g.length && rs.length > 3) {
    const nomes = g.map((x) => `${x.id === "gce" ? "grupos de cidadãos" : partido(x.id).sigla} ${x.total}`);
    fora.push({ destaque: `${g[0].total} de ${rs.length}`, texto: `Nas autárquicas de ${ult.id.slice(0, 4)}, as ${rs.length} câmaras tiveram os seguintes resultados: **${nomes.join(", ")}** (as coligações são atribuídas ao partido que as lidera).` });
  }
  return fora;
}
