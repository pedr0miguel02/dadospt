/** Contagens das votações em plenário para os desenhos do Parlamento e as páginas dos partidos. Só conta registos da AR. */
import "server-only";

import type { Achado } from "@/components/Analise";

import { nacionais } from "./eleicoes";
import { porPartido } from "./eleicoesCalc";
import { apoio, daEsquerdaParaADireita, dadosEscrutinio, dadosPerfil, gruposComVotos, sentidoDe, ultimoResultado, type DadosParlamento, type IniciativaAR } from "./parlamento";
import { dataLonga } from "./periodos";
import { semJuntor } from "./texto";

export type Trio = [favor: number, abstencao: number, contra: number];
export interface PartidoAR { sigla: string; nome: string; lugares: number; slug: string }

/** O endereço da página de cada partido. */
export const SLUG_GP: Record<string, string> = { PSD: "psd", CH: "chega", PS: "ps", IL: "iniciativa-liberal", L: "livre", PCP: "pcp", "CDS-PP": "cds-pp", BE: "bloco-de-esquerda", JPP: "jpp", PAN: "pan" };
const DO_ARTIGO: Record<string, [string, string]> = { CH: ["do Chega", "o Chega"], L: ["do Livre", "o Livre"], IL: ["da Iniciativa Liberal", "a Iniciativa Liberal"] };
export const doPartido = (s: string) => DO_ARTIGO[s]?.[0] ?? `do ${s}`;
/** «do PAN e do Governo», «da Iniciativa Liberal», «de Cidadãos». */
export const deAutores = (as: string[]) => { const x = as.map((a) => (a === "Governo" ? "do Governo" : a === "PAR" ? "do Presidente da Assembleia" : SLUG_GP[a] ? doPartido(a) : /^(Comiss|Assembleia)/.test(a) ? `da ${a}`.replace("da Comissões", "das comissões") : `de ${a}`)); return x.length < 2 ? x.join("") : x.length > 3 ? `${x.slice(0, 2).join(", ")} e de mais ${x.length - 2}` : `${x.slice(0, -1).join(", ")} e ${x[x.length - 1]}`; };
export const oPartido = (s: string) => DO_ARTIGO[s]?.[1] ?? `o ${s}`;

export function partidosAR(d: DadosParlamento): PartidoAR[] {
  const com = gruposComVotos(d);
  return daEsquerdaParaADireita(d.grupos.filter((g) => com.has(g.sigla) && SLUG_GP[g.sigla])).map((g) => ({ sigla: g.sigla, nome: semJuntor(g.nome), lugares: g.lugares, slug: SLUG_GP[g.sigla] }));
}

export interface VotosDesenho {
  /** Por autor das propostas («todos», um partido ou «Governo»): como votou cada partido. */
  por: Record<string, Record<string, Trio>>;
  /** Por par de partidos: votações em que votaram igual e votações em que os dois votaram (sem as unânimes). */
  iguais: Record<string, Record<string, [number, number]>>;
}
let cache: VotosDesenho | null = null;
export function votosDesenho(d: DadosParlamento): VotosDesenho {
  if (cache) return cache;
  const ps = partidosAR(d).map((p) => p.sigla);
  const autores = ["todos", ...ps, "Governo"];
  const por: VotosDesenho["por"] = Object.fromEntries(autores.map((a) => [a, Object.fromEntries(ps.map((p) => [p, [0, 0, 0] as Trio]))]));
  const iguais: VotosDesenho["iguais"] = Object.fromEntries(ps.map((a) => [a, Object.fromEntries(ps.map((b) => [b, [0, 0] as [number, number]]))]));
  const POS = { favor: 0, abstencao: 1, contra: 2 } as const;
  for (const i of d.iniciativas) for (const v of i.votos ?? []) {
    const s = ps.map((p) => sentidoDe(v, p) ?? (v.unanime && v.resultado === "Aprovado" && !v.ausentes?.includes(p) ? "favor" : null));
    const alvos = ["todos", ...autores.slice(1).filter((a) => i.autores.includes(a))];
    ps.forEach((p, k) => { const x = s[k]; if (x) for (const a of alvos) por[a][p][POS[x]]++; });
    if (v.unanime) continue;
    for (let a = 0; a < ps.length; a++) for (let b = a + 1; b < ps.length; b++) if (s[a] && s[b]) {
      const ig = s[a] === s[b] ? 1 : 0;
      for (const [x, y] of [[ps[a], ps[b]], [ps[b], ps[a]]]) { iguais[x][y][0] += ig; iguais[x][y][1]++; }
    }
  }
  return (cache = { por, iguais });
}

/** Cada dia de votações: quantas aprovadas e quantas rejeitadas. */
export function diasDeVotacao(d: DadosParlamento): { data: string; a: number; r: number }[] {
  const m = new Map<string, { data: string; a: number; r: number }>();
  for (const i of d.iniciativas) for (const v of i.votos ?? []) {
    const x = m.get(v.data) ?? { data: v.data, a: 0, r: 0 };
    if (v.resultado === "Aprovado") x.a++; else x.r++;
    m.set(v.data, x);
  }
  return [...m.values()].sort((a, b) => (a.data < b.data ? -1 : 1));
}

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const pc = (a: number, b: number) => `${Math.round((a / Math.max(b, 1)) * 100)} %`;
const e = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} e ${xs[xs.length - 1]}`);

/** O que as votações da legislatura dizem. */
export function analiseParlamento(d: DadosParlamento): Achado[] {
  const r: Achado[] = [];
  const ps = partidosAR(d);
  const v = votosDesenho(d);
  const pares = ps.flatMap((a, i) => ps.slice(i + 1).map((b) => ({ a: a.sigla, b: b.sigla, x: v.iguais[a.sigla][b.sigla] }))).filter((p) => p.x[1] >= 100).sort((p, q) => q.x[0] / q.x[1] - p.x[0] / p.x[1]);
  if (pares.length > 3) {
    const [m, u] = [pares[0], pares[pares.length - 1]];
    r.push({ destaque: pc(m.x[0], m.x[1]), texto: `**${m.a} e ${m.b}** são os partidos com maior coincidência de voto: votaram da mesma forma em ${pc(m.x[0], m.x[1])} das ${n(m.x[1])} votações sem unanimidade em que os dois votaram.` });
    r.push({ destaque: pc(u.x[0], u.x[1]), texto: `**${u.a} e ${u.b}** são os partidos com menor coincidência: votaram da mesma forma em ${pc(u.x[0], u.x[1])} das ${n(u.x[1])} votações.` });
  }
  const gov = d.iniciativas.filter((i) => i.autores.includes("Governo"));
  const votadas = gov.filter((i) => ultimoResultado(i));
  const aprovadas = votadas.filter((i) => ultimoResultado(i) === "Aprovado");
  if (votadas.length > 10) {
    const o = ps.map((p) => ({ s: p.sigla, t: v.por.Governo[p.sigla] })).filter((x) => !["PSD", "CDS-PP"].includes(x.s) && x.t[0] + x.t[1] + x.t[2] >= 20).sort((x, y) => y.t[0] / (y.t[0] + y.t[1] + y.t[2]) - x.t[0] / (x.t[0] + x.t[1] + x.t[2]));
    r.push({ destaque: `${aprovadas.length} em ${votadas.length}`, texto: `Foram aprovadas **${aprovadas.length} das ${votadas.length} iniciativas** do Governo votadas. Entre os partidos que não apoiam o Governo, o que mais votou a favor foi ${oPartido(o[0].s)}, em ${pc(o[0].t[0], o[0].t[0] + o[0].t[1] + o[0].t[2])} dessas votações.` });
  }
  const fora = d.iniciativas.filter((i) => i.autores.length && i.autores.every((a) => ps.some((p) => p.sigla === a) && !["PSD", "CDS-PP"].includes(a)));
  const fv = fora.filter((i) => ultimoResultado(i));
  const fa = fv.filter((i) => ultimoResultado(i) === "Aprovado");
  if (fv.length > 50) r.push({ destaque: pc(fa.length, fv.length), texto: `Das ${n(fv.length)} iniciativas votadas com autores apenas da oposição, **${n(fa.length)} foram aprovadas** na última votação.` });
  const dias = diasDeVotacao(d);
  const maior = [...dias].sort((a, b) => b.a + b.r - (a.a + a.r))[0];
  r.push({ destaque: n(maior.a + maior.r), texto: `Número de votações em ${dataLonga(maior.data)}, o dia com mais votações: ${n(maior.a)} aprovações e ${n(maior.r)} rejeições. O plenário votou em ${n(dias.length)} dias desde o início da legislatura.` });
  const esc = dadosEscrutinio();
  if (esc) {
    const venc = esc.perguntas.areas.filter((a) => a.recebidas - a.a_correr >= 30).map((a) => ({ ...a, p: a.no_prazo / (a.recebidas - a.a_correr) })).sort((a, b) => a.p - b.p);
    if (venc.length > 4) r.push({ destaque: pc(venc[0].p * 100, 100), texto: `Das áreas do Governo com mais de 30 perguntas, **${semJuntor(venc[0].area)}** é a que tem a percentagem mais baixa de respostas no prazo: ${pc(venc[0].p * 100, 100)}. A percentagem mais alta é a de ${semJuntor(venc[venc.length - 1].area)}: ${pc(venc[venc.length - 1].p * 100, 100)}.` });
  }
  return r;
}

/* ---------- a página de um partido ---------- */

export type Destino = "publicada" | "aprovada" | "rejeitada" | "por-votar";
export const DESTINOS: { chave: Destino; nome: string }[] = [
  { chave: "publicada", nome: "publicadas em Diário da República" }, { chave: "aprovada", nome: "aprovadas na última votação" }, { chave: "rejeitada", nome: "rejeitadas" }, { chave: "por-votar", nome: "ainda sem votação" },
];
export const destinoDe = (i: IniciativaAR): Destino => (i.publicada ? "publicada" : ultimoResultado(i) === "Aprovado" ? "aprovada" : ultimoResultado(i) ? "rejeitada" : "por-votar");

/** O partido do Tribunal Constitucional de cada grupo, para a história eleitoral (o PCP concorre na CDU). */
const NAS_ELEICOES: Record<string, string> = { PSD: "psd", CH: "ch", PS: "ps", IL: "il", L: "livre", PCP: "cdu", "CDS-PP": "cds", BE: "be", JPP: "jpp", PAN: "pan" };
export interface PontoEleitoral { ano: string; data: string; pct: number | null; mandatos: number }
export function percursoEleitoral(sigla: string): PontoEleitoral[] {
  const id = NAS_ELEICOES[sigla];
  const todas = nacionais("legislativas").eleicoes.map((x) => { const p = porPartido(x.total).find((y) => y.id === id); return { ano: x.id.slice(0, 4), data: x.data, pct: p ? p.pct : null, mandatos: p?.mandatos ?? 0 }; }).sort((a, b) => (a.data < b.data ? -1 : 1));
  const i = todas.findIndex((x) => x.pct !== null);
  return i < 0 ? [] : todas.slice(i);
}

export function analisePartido(d: DadosParlamento, sigla: string): Achado[] {
  const r: Achado[] = [];
  const ps = partidosAR(d).filter((p) => p.sigla !== sigla);
  const v = votosDesenho(d);
  const o = oPartido(sigla), O = o.replace(/^./, (c) => c.toUpperCase());
  const total = d.grupos.reduce((t, g) => t + g.lugares, 0);
  const g = d.grupos.find((x) => x.sigla === sigla)!;
  const pares = ps.map((p) => ({ s: p.sigla, x: v.iguais[sigla][p.sigla] })).filter((p) => p.x[1] >= 50).sort((a, b) => b.x[0] / b.x[1] - a.x[0] / a.x[1]);
  if (pares.length > 2) {
    const [m, u] = [pares[0], pares[pares.length - 1]];
    r.push({ destaque: m.s, texto: `Partido com maior coincidência de voto com ${o}: **${pc(m.x[0], m.x[1])}** das votações sem unanimidade. A menor coincidência é com ${oPartido(u.s)}: ${pc(u.x[0], u.x[1])}.` });
  }
  const suas = d.iniciativas.filter((i) => i.autores.includes(sigla));
  const votadas = suas.filter((i) => ultimoResultado(i));
  const apr = votadas.filter((i) => ultimoResultado(i) === "Aprovado");
  if (votadas.length > 4) r.push({ destaque: `${apr.length} em ${votadas.length}`, texto: `${O} é autor de ${n(suas.length)} iniciativas, sozinho ou com outros. Das ${n(votadas.length)} já votadas, ${apr.length === 0 ? "**nenhuma foi aprovada**" : `**${n(apr.length)} ${apr.length === 1 ? "foi aprovada" : "foram aprovadas"}** (${pc(apr.length, votadas.length)})`}.`.replace("A Iniciativa Liberal é autor", "A Iniciativa Liberal é autora").replace("sozinho ou", sigla === "IL" ? "sozinha ou" : "sozinho ou") });
  const seus = apoio(d, ps.map((p) => p.sigla), [sigla]);
  const quem = ps.map((p, i) => ({ s: p.sigla, p: seus.pct[i][0], n: seus.n[i][0] })).filter((x) => x.p !== null && x.n >= 10).sort((a, b) => b.p! - a.p!);
  if (quem.length > 2) r.push({ destaque: `${Math.round(quem[0].p!)} %`, texto: `O partido que mais vota a favor das propostas ${doPartido(sigla)} é **${oPartido(quem[0].s)}** (${Math.round(quem[0].p!)} %). O que menos vota a favor é ${oPartido(quem[quem.length - 1].s)} (${Math.round(quem[quem.length - 1].p!)} %).` });
  const gv = v.por.Governo[sigla], tg = gv[0] + gv[1] + gv[2];
  if (tg >= 20) r.push({ destaque: pc(gv[0], tg), texto: `Nas ${n(tg)} votações de propostas do Governo, ${o} votou a favor em **${pc(gv[0], tg)}**, absteve-se em ${pc(gv[1], tg)} e votou contra em ${pc(gv[2], tg)}.` });
  const el = percursoEleitoral(sigla);
  const com = el.filter((x) => x.pct !== null);
  if (com.length > 1) {
    const max = com.reduce((a, b) => (b.pct! > a.pct! ? b : a)), u = com[com.length - 1];
    r.push({ destaque: `${u.pct!.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })} %`, texto: `Percentagem de votos nas legislativas de ${u.ano}${sigla === "PSD" ? ", com o CDS-PP na AD" : sigla === "PCP" ? ", na CDU" : ""}. O melhor resultado ${doPartido(sigla)} foi em **${max.ano}**: ${max.pct!.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })} %.` });
  }
  const esc = dadosEscrutinio();
  const q = esc?.perguntas.grupos[sigla];
  const perf = dadosPerfil()?.grupos[sigla];
  if (q) r.push({ destaque: n(q), texto: `Perguntas escritas que ${o} fez ao Governo, ${pc(q, esc!.perguntas.total)} do total. Tem ${n(g.lugares)} dos ${n(total)} deputados${g.lugares >= 5 ? ` (${pc(g.lugares, total)})` : ""}${perf && g.lugares > 1 ? `, dos quais ${n(perf.F)} ${perf.F === 1 ? "é mulher" : "são mulheres"}` : ""}.` });
  return r;
}
