/** Lê data/parlamento/europeu.json e europeu-votos.json (pipeline/pipeline/parlamento_europeu.py). Só no servidor. */
import "server-only";

import { existsSync } from "node:fs";
import path from "node:path";

import type { Achado } from "@/components/Analise";

import { lerDados } from "./estradasDados";
import { chaveTexto, dec, type DadosEuropeu, type Eurodeputado, maioria, num, par, parComissao, partidoPE, PARTIDOS_PE, type Passo, pct, pct0, slugMep, type PontoVotado, type SiglaPT, type TextoVotado, type TipoTexto } from "./europeu";
import { dadosParlamento } from "./parlamento";
import { votosDesenho } from "./votosParlamento";

type LinhaVoto = [sessao: number, texto: number, ref: string, autor: string, f: number, c: number, a: number, ok: 0 | 1, absoluta: 0 | 1, pos: string, leal: string, grupos: [number, number, number][] | null, passo: Passo | ""];
type Pergunta = [id: string, data: string, titulo: string, quem: number[], respondida: 0 | 1];
type Relatorio = [doc: string, data: string, titulo: string, quem: number[], comissao: string];
interface Votos { tipos: Record<string, string>; relatorios: { comissao: Record<string, string>; minhas: Relatorio[] }; perguntas: { minhas: Pergunta[] }; sessoes: [data: string, local: "E" | "B", n: number, pos: string][]; textos: [titulo: string, doc: string | null, proc: string | null][]; votos: LinhaVoto[] }

const TIPO: Record<string, TipoTexto> = { COD: "lei", CNS: "lei", APP: "lei", NLE: "conselho", BUD: "orcamento", BUI: "orcamento", DEC: "contas", INI: "resolucao", INL: "resolucao", RSP: "resolucao", DEA: "delegado", RPS: "delegado" };
const votos = () => lerDados<Votos>("parlamento/europeu-votos.json");
const PASTA_FOTOS = path.join(process.cwd(), "..", "data", "parlamento", "fotos");
let dados: DadosEuropeu | null = null;
/** Os dados da página, com a fotografia (data/parlamento/fotos/pe-<número>.webp) de quem a tem; os outros ficam com as iniciais. */
export function dadosEuropeu(): DadosEuropeu | null {
  if (dados) return dados;
  const d = votos() ? lerDados<DadosEuropeu>("parlamento/europeu.json") : null; if (!d) return null;
  return (dados = { ...d, meps: d.meps.map((m) => (existsSync(path.join(PASTA_FOTOS, `pe-${m.id}.webp`)) ? { ...m, foto: `/parlamento/fotos/pe-${m.id}.webp` } : m)) });
}

let textos: TextoVotado[] | null = null;
/** As votações que se veem uma a uma, da mais recente para a mais antiga: as de um texto inteiro e os passos à parte (abrir negociações, rejeitar, urgência…).
 *  Uma rejeição ou um adiamento que não passaram, num dia em que o texto inteiro também foi a votos, ficam só na lista das votações desse texto. */
export function textosVotados(): TextoVotado[] {
  if (textos) return textos;
  const v = votos(); if (!v) return [];
  const k = (l: LinhaVoto) => chaveTexto(v.textos[l[1]][0], v.textos[l[1]][1]), inteiros = new Set(v.votos.flatMap((l) => (l[12] === "T" ? [`${l[0]}|${k(l)}`] : []))), quantas = new Map<string, number>();
  for (const l of v.votos) quantas.set(k(l), (quantas.get(k(l)) ?? 0) + 1);
  // Dois passos iguais no mesmo dia (rejeitar o texto no princípio e no fim): a 1.ª e a 2.ª votação
  const passos = new Map<string, number>(), mesmos = new Map<string, number>(), kp = (l: LinhaVoto) => `${l[0]}|${k(l)}|${l[12]}`;
  for (const l of v.votos) if (l[12]) mesmos.set(kp(l), (mesmos.get(kp(l)) ?? 0) + 1);
  return (textos = v.votos.flatMap((l): TextoVotado[] => {
    if (!l[11] || !l[12] || ((l[12] === "R" || l[12] === "D") && !l[7] && inteiros.has(`${l[0]}|${k(l)}`))) return [];
    const n = (passos.get(kp(l)) ?? 0) + 1; passos.set(kp(l), n);
    const [titulo, doc, proc] = v.textos[l[1]], censura = l[12] === "T" && /moção de censura/i.test(titulo);
    // Os documentos C são os que chegam da Comissão ou do Conselho; nas urgências ainda não trazem o processo
    return [[v.sessoes[l[0]][0], titulo, doc, censura ? "censura" : TIPO[v.tipos[proc ?? ""]] ?? (doc?.startsWith("C10") ? "lei" : "outro"), l[4], l[5], l[6], l[7], l[9], l[11], l[12], l[12] === "P" ? l[2] : l[12] !== "T" && mesmos.get(kp(l))! > 1 ? `${n}.ª` : "", l[8], quantas.get(k(l))!]];
  }).reverse());
}
/** Todas as votações de cada texto que teve mais do que uma, pela ordem em que se fizeram. */
export function pontosVotados(): Record<string, PontoVotado[]> {
  const v = votos(), r: Record<string, PontoVotado[]> = {}; if (!v) return r;
  for (const l of v.votos) (r[chaveTexto(v.textos[l[1]][0], v.textos[l[1]][1])] ??= []).push([v.sessoes[l[0]][0], l[2], l[3], l[4], l[5], l[6], l[7], l[9]]);
  return Object.fromEntries(Object.entries(r).filter(([, x]) => x.length > 1));
}

/** Os dias com votações nominais, do mais antigo para o mais recente: `b` quando foi em Bruxelas. */
export const sessoesEuropeias = () => (votos()?.sessoes ?? []).map(([data, l, n]) => ({ data, b: l === "B", n }));
/** As vezes em que uma lei (processo legislativo ordinário) foi a votos por inteiro, quantas foram em Estrasburgo e quantas passaram. */
export function votacoesDeLeis() {
  const v = votos(), l = (v?.votos ?? []).filter((x) => x[12] === "T" && v!.tipos[v!.textos[x[1]][2] ?? ""] === "COD");
  return { total: l.length, estrasburgo: l.filter((x) => v!.sessoes[x[0]][1] === "E").length, aprovadas: l.filter((x) => x[7]).length };
}

export interface Decidida { data: string; titulo: string; ref: string; autor: string; f: number; c: number; pf: number; pc: number; /** Precisava de 361 votos a favor. */ absoluta: boolean }
/** As votações cujo resultado seria outro sem os votos dos portugueses (a mesma regra de `decidiram`, na recolha). */
export function decididas(): Decidida[] {
  const v = votos(); if (!v) return [];
  const conta = (s: string, l: string) => s.split(l).length - 1, regras = [(f: number, c: number) => f > c && f >= 361, (f: number, c: number) => f > c];
  return v.votos.flatMap((l) => {
    const pf = conta(l[9], "F"), pc = conta(l[9], "C"), k = [0, 1].find((i) => (i || l[8]) && regras[i](l[4], l[5]) === !!l[7]);
    return k === undefined || regras[k](l[4] - pf, l[5] - pc) === !!l[7] ? [] : [{ data: v.sessoes[l[0]][0], titulo: v.textos[l[1]][0], ref: l[2], autor: l[3], f: l[4], c: l[5], pf, pc, absoluta: k === 0 }];
  }).reverse();
}

export interface RelatorioPT { doc: string; data: string; titulo: string; quem: Eurodeputado[]; comissao: string }
/** O título com que foi a votos, que é mais curto; antes disso, o do relatório, sem o que é igual em todos. */
const semFormula = (t: string) => { const x = t.replace(/^PARA SEGUNDA LEITURA\s+/i, "").replace(/^(sobre|referente|relativ[oa])\s+(ao?|à|o|as|os)?\s*/i, "").replace(/^[«"](.*)[»"]$/, "$1"); return x.charAt(0).toUpperCase() + x.slice(1); };
export function relatoriosPT(d: DadosEuropeu): RelatorioPT[] {
  const v = votos(), curtos = new Map((v?.textos ?? []).flatMap(([t, doc]) => (doc ? [[doc, t] as const] : [])));
  return (v?.relatorios.minhas ?? []).map(([doc, data, titulo, quem, c]) => ({ doc, data, titulo: curtos.get(doc) ?? semFormula(titulo), quem: quem.map((i) => d.meps[i]), comissao: d.comissoesNomes[c] ?? c }));
}

/** O que só interessa à página de um eurodeputado. */
export function detalheMep(d: DadosEuropeu, m: Eurodeputado) {
  const v = votos()!, i = d.meps.indexOf(m);
  const diferente = v.votos.flatMap((l) => (l[12] === "T" && l[11] && l[10][i] === "0" ? [{ data: v.sessoes[l[0]][0], titulo: v.textos[l[1]][0], doc: v.textos[l[1]][1], voto: l[9][i] as "F" | "C" | "A", ok: l[7], grupo: grupoVotou(l[11]![d.grupos.indexOf(m.grupo)]) }] : [])).reverse();
  return {
    sessoes: v.sessoes.filter((s) => s[3][i] !== "-").map((s) => ({ data: s[0], local: s[1], v: s[3][i] })),
    diferente,
    perguntas: v.perguntas.minhas.filter((p) => p[3].includes(i)).map((p) => ({ id: p[0], data: p[1], titulo: p[2], outros: p[3].length - 1, respondida: !!p[4] })),
    relatorios: relatoriosPT(d).filter((r) => r.quem.includes(m)),
    colegas: d.meps.filter((o) => o !== m && o.partido === m.partido).map((o) => { const j = d.meps.indexOf(o); let a = 0, b = 0; for (const l of v.votos) if (l[9][i] !== "-" && l[9][j] !== "-") { b++; if (l[9][i] === l[9][j]) a++; } return { nome: o.nome, a, b }; }),
  };
}
const grupoVotou = ([f, c, a]: [number, number, number]) => maioria([..."F".repeat(f), ..."C".repeat(c), ..."A".repeat(a)]) as "F" | "C" | "A" | null;
export const mepsComPagina = () => dadosEuropeu()?.meps.map((m) => ({ slug: slugMep(m.nome), m })) ?? [];

export interface ParCidades { a: SiglaPT; b: SiglaPT; pe: [number, number]; ar: [number, number] }
/** Cada par de partidos no Parlamento Europeu e na Assembleia da República, no mesmo período e com a mesma regra (sem as votações em que todos votaram igual). */
export function paresCidades(d: DadosEuropeu): ParCidades[] {
  const p = dadosParlamento(), ar = p ? votosDesenho(p).iguais : null, ss = PARTIDOS_PE.filter((x) => d.meps.some((m) => m.partido === x.sigla));
  return ss.flatMap((x, i) => ss.slice(i + 1).map((y): ParCidades => { const q = par(d.resumo, x.sigla, y.sigla), z = ar?.[x.gp]?.[y.gp] ?? [0, 0]; return { a: x.sigla, b: y.sigla, pe: [q[4], q[5]], ar: z as [number, number] }; }));
}

export function analiseEuropeu(d: DadosEuropeu): Achado[] {
  const r = d.resumo, out: Achado[] = [], cs = paresCidades(d).filter((c) => c.pe[1] > 200 && c.ar[1] > 100).map((c) => ({ ...c, x: pct(...c.pe), y: pct(...c.ar) }));
  const fosso = [...cs].sort((p, q) => q.x - q.y - (p.x - p.y))[0], contra = [...cs].sort((p, q) => p.x - p.y - (q.x - q.y))[0];
  if (fosso) out.push({ destaque: `${Math.round(fosso.x - fosso.y)} pontos`, texto: `Diferença entre **${partidoPE(fosso.a).nome} e ${partidoPE(fosso.b).nome}** em Bruxelas e em Lisboa: votam da mesma forma em ${Math.round(fosso.x)} % das votações europeias e em ${Math.round(fosso.y)} % das da Assembleia da República.` });
  if (contra && contra.x < contra.y) out.push({ destaque: `${Math.round(contra.y - contra.x)} pontos`, texto: `**${partidoPE(contra.a).nome} e ${partidoPE(contra.b).nome}** têm a situação inversa: coincidem em ${Math.round(contra.y)} % das votações em Lisboa e em ${Math.round(contra.x)} % no Parlamento Europeu.` });
  const l = Object.entries(r.leal).map(([p, [a, b]]) => ({ p, v: pct(a, b) })).sort((a, b) => b.v - a.v);
  out.push({ destaque: `${dec(l[0].v)} %`, texto: `Dos votos ${partidoPE(l[0].p).do} são iguais aos da maioria do seu grupo europeu. No extremo oposto está ${partidoPE(l[l.length - 1].p).o}, com ${dec(l[l.length - 1].v)} %.` });
  const g = Object.entries(r.venceu).map(([p, [a, b]]) => ({ p, v: pct(a, b) })).sort((a, b) => b.v - a.v);
  out.push({ destaque: `${Math.round(g[0].v)} %`, texto: `Das votações finais tiveram um resultado igual ao voto ${partidoPE(g[0].p).o.replace(/^(o|a) /, "d$1 ")}. É o partido português com a percentagem mais alta; ${partidoPE(g[g.length - 1].p).o} tem a mais baixa, com ${Math.round(g[g.length - 1].v)} %.` });
  out.push({ destaque: pct0(...r.juntos).replace("\u00a0", " "), texto: `Das votações em que participaram pelo menos quinze portugueses tiveram o mesmo voto de todos: ${num(r.juntos[0])} em ${num(r.juntos[1])}.` });
  const com = Object.keys(r.comissoes).map((c) => ({ c, x: parComissao(r, c, "PS", "PSD") })).filter((z) => z.x[1] >= 100).map((z) => ({ ...z, v: pct(...z.x) })).sort((a, b) => b.v - a.v);
  if (com.length > 4) out.push({ destaque: `${Math.round(com[com.length - 1].v)} %`, texto: `Menor coincidência entre PS e PSD por assunto, nos textos da comissão de ${d.comissoesNomes[com[com.length - 1].c]}. A maior, com ${Math.round(com[0].v)} %, ocorre nos textos da comissão de ${d.comissoesNomes[com[0].c]}.` });
  out.push({ destaque: num(r.decidiram), texto: `Votações, em ${num(r.nominais)}, teriam tido outro resultado sem os votos dos portugueses. Quase todas são de alterações e de pontos isolados dos textos.` });
  return out;
}
