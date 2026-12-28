/** Lê data/temas/donos-media.json, com os nomes legíveis, e escreve as frases da página da comunicação social. Só no servidor. */
import "server-only";

import type { Achado } from "@/components/Analise";

import { type DadosMedia, euros, num, pct } from "./comunicacaoSocial";
import { lerDados } from "./estradasDados";
import { nomeEntidade } from "./nomeEntidade";

let guardados: DadosMedia | null | undefined;
const ESTADO = /^Dire[cç][cç]?[aã]o[- ]Geral do Tesouro e Finan[cç]as$/i;

export function dadosMedia(): DadosMedia | null {
  if (guardados !== undefined) return guardados;
  const d = lerDados<DadosMedia>("temas/donos-media.json");
  guardados = d ? { ...d, empresas: d.empresas.map((e) => ({ ...e, n: ESTADO.test(e.n) ? "Estado português (Direção‑Geral do Tesouro e Finanças)" : nomeEntidade(e.n) })) } : null;
  return guardados;
}

/** Os meios que encomendam sondagens têm às vezes outro nome no registo. */
const NO_REGISTO: Record<string, string> = { "Jornal de Negócios": "Negócios", RTP: "RTP 1", "Antena 1": "RTP Antena 1", Sol: "Nascer do Sol" };

/** O proprietário de um órgão, segundo o registo da ERC. Com dois registos do mesmo nome, conta o de âmbito nacional. */
export function donoDe(nome: string): string | null {
  const d = dadosMedia(), n = (NO_REGISTO[nome] ?? nome).toLowerCase(), l = d?.orgaos.filter((o) => o.n.toLowerCase() === n && o.o >= 0) ?? [];
  const o = l.find((x) => x.a === "Nacional") ?? l[0];
  return o ? d!.empresas[o.o].n : null;
}

/** Os grupos: quem está no topo (participações de 50 % ou mais) e os órgãos que têm por baixo. */
export function grupos(d: DadosMedia): { g: number; t: number[]; total: number }[] {
  const m = new Map<number, number[]>();
  for (const o of d.orgaos) { if (o.o < 0) continue; const g = d.empresas[o.o].g ?? o.o, t = m.get(g) ?? [0, 0, 0, 0, 0]; t[o.t]++; m.set(g, t); }
  return [...m].map(([g, t]) => ({ g, t, total: t.reduce((s, x) => s + x, 0) })).sort((a, b) => b.total - a.total || d.empresas[a.g].n.localeCompare(d.empresas[b.g].n, "pt"));
}

export function analiseMedia(d: DadosMedia, nomes: Record<string, string>): Achado[] {
  const n = [0, 1, 2, 3, 4].map((t) => d.orgaos.filter((o) => o.t === t).length), g = grupos(d), dez = g.slice(0, 10).reduce((s, x) => s + x.total, 0), com = new Set(d.orgaos.flatMap((o) => (o.c && o.t !== 2 ? [o.c] : [])));
  const sem = Object.keys(nomes).filter((c) => !com.has(c)), geral = new Set(d.orgaos.flatMap((o) => (o.c && (o.t === 1 || (o.t === 0 && o.k === "Informação Geral")) ? [o.c] : []))), semGeral = Object.keys(nomes).filter((c) => !geral.has(c)).length;
  const pessoas = d.orgaos.filter((o) => o.o < 0).length, papel = d.orgaos.filter((o) => o.t === 0 && o.s === "Papel").length, online = d.orgaos.filter((o) => o.t === 0 && o.s === "Online").length;
  const ano = anoDasContas(d), m = d.empresas.flatMap((e) => { const c = e.c?.[ano]; return e.m && c && c[0] !== "c" ? [{ n: e.n, c: c as number[] }] : []; }), mal = m.filter((x) => x.c[1] < 0).length, r = [...m].sort((a, b) => b.c[0] - a.c[0]);
  return [
    { destaque: num(d.orgaos.length), texto: `Órgãos de comunicação social com registo ativo: **${num(n[0])} publicações periódicas**, ${num(n[1])} rádios, ${num(n[2])} canais de televisão, ${num(n[3])} rádios e televisões só na internet e ${n[4] === 1 ? "uma agência" : `${num(n[4])} agências`} de notícias.` },
    { destaque: d.empresas[g[0].g].n.split(",")[0], texto: `Grupo com mais registos: **${num(g[0].total)}**, ${g[0].t[1] + g[0].t[3] === g[0].total ? "todos de rádio" : `dos quais ${num(g[0].t[1] + g[0].t[3])} de rádio`}. Os dez maiores grupos têm ${num(dez)} registos, ${pct((dez / d.orgaos.length) * 100)} do total.` },
    { destaque: num(sem.length), texto: `Concelhos onde não há sede de redação, rádio licenciada nem rádio na internet com registo ativo. Em **${num(semGeral)} concelhos** não há publicação de informação geral nem rádio licenciada.` },
    { destaque: num(online), texto: `Publicações periódicas só na internet. As que só existem em papel são **${num(papel)}** e as que têm as duas versões são ${num(n[0] - online - papel)}.` },
    { destaque: num(pessoas), texto: `Órgãos cujo proprietário é uma pessoa singular, **${pct((pessoas / d.orgaos.length) * 100)}** do total. Os outros são de empresas, associações, cooperativas, paróquias, autarquias e outras entidades.` },
    { destaque: pct((mal / m.length) * 100), texto: `Das ${num(m.length)} entidades que têm a comunicação social como atividade principal e entregaram as contas de ${ano}, **${num(mal)}** tiveram prejuízo. A que teve mais rendimentos foi ${r[0].n}, com ${euros(r[0].c[0])}.` },
  ];
}

/** O último ano com contas de, pelo menos, metade das entidades do ano mais completo (as contas entregam‑se até ao fim de junho). */
export function anoDasContas(d: DadosMedia): string {
  const n: Record<string, number> = {}; for (const e of d.empresas) for (const [a, c] of Object.entries(e.c ?? {})) if (e.m && c[0] !== "c") n[a] = (n[a] ?? 0) + 1;
  const max = Math.max(...Object.values(n)); return Object.keys(n).sort().filter((a) => n[a] >= max / 2).at(-1)!;
}
