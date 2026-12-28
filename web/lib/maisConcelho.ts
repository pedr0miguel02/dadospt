/** O que a página de cada concelho junta de outras páginas do site: ocupação do solo, escolas, creches e lares, e um valor de cada um dos outros temas. Só no servidor. */
import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

import { dadosAlojamento } from "./alojamentoLocal";
import { dadosAreas } from "./areasProtegidas";
import { dadosCombustiveis } from "./combustiveis";
import { TIPOS } from "./comunicacaoSocial";
import { dadosMedia } from "./comunicacaoSocialDados";
import { dadosCreches } from "./crechesDados";
import { dadosEscolas, escolasDoConcelho } from "./escolas";
import { NIVEIS_ESCOLA, type NivelEscola } from "./escolasTipos";
import { lerDados } from "./estradasDados";
import type { ConcelhoSolo, ConcelhosSolo, DadosSolo } from "./ocupacaoSolo";
import { dataLonga } from "./periodos";
import { dadosPraias } from "./praias";

let solo: ConcelhosSolo | undefined;
export interface SoloDoConcelho { c: ConcelhoSolo; anos: { s1: string[]; s2: string[] } }
export function soloDoConcelho(codigo: string): SoloDoConcelho | null {
  solo ??= JSON.parse(readFileSync(path.join(process.cwd(), "public", "solo", "concelhos.json"), "utf-8")) as ConcelhosSolo;
  const c = solo.concelhos.find((x) => x[0] === codigo), d = lerDados<DadosSolo>("ocupacao-solo.json");
  return c && d ? { c, anos: { s1: d.series.s1.anos, s2: d.series.s2.anos } } : null;
}

/** Uma escola: nome, alunos por nível no último ano (nulo: a fonte não publica), total de cada ano, centro e raio do círculo. */
export interface EscolaDesenho { id: string; nome: string; n: [NivelEscola, number | null][]; t: (number | null)[]; x: number; y: number; r: number }
export interface EscolasDoConcelho { lista: EscolaDesenho[]; anos: string[]; niveis: { id: NivelEscola; nome: string; curto: string; v: number[]; escolas: number }[]; caixa: [number, number, number, number]; edicao: string; url: string }
/** Arruma os círculos sem se tocarem, do maior para o mais pequeno, à volta do centro e mais largos do que altos. */
function arrumar(raios: number[]): [number, number][] {
  const p: [number, number, number][] = [], passos = 40000, fora = Math.sqrt(raios.reduce((a, r) => a + (r + 1.1) ** 2, 0)) * 1.9;
  for (const r of raios) {
    let posto = false;
    for (let t = 0; !posto && t <= passos; t++) {
      const a = t * 0.13, d = Math.sqrt(t / passos) * fora, x = Math.cos(a) * d * 1.28, y = Math.sin(a) * d * 0.82;
      if (p.every(([u, v, q]) => (u - x) ** 2 + (v - y) ** 2 >= (q + r + 1.1) ** 2)) { p.push([x, y, r]); posto = true; }
    }
    if (!posto) throw new Error("escolas: um círculo ficou sem lugar");
  }
  return p.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
}
export function escolasEm(codigo: string): EscolasDoConcelho | null {
  const d = dadosEscolas(), l = d ? escolasDoConcelho(d, codigo) : [];
  if (!d || !l.length) return null;
  const u = d.anos_alunos.length - 1, soma = (v: (number | null)[]) => (v.some((x) => x !== null) ? v.reduce<number>((a, b) => a + (b ?? 0), 0) : null);
  const base = l.map((e) => {
    const n = NIVEIS_ESCOLA.filter((q) => e.n[q.id]?.alunos).map((q) => [q.id, e.n[q.id]!.alunos![u] ?? null] as [NivelEscola, number | null]);
    return { id: e.id, nome: e.nome, n, t: d.anos_alunos.map((_, i) => soma(NIVEIS_ESCOLA.flatMap((q) => (e.n[q.id]?.alunos ? [e.n[q.id]!.alunos![i] ?? null] : [])))) };
  }).sort((a, b) => (b.t[u] ?? -1) - (a.t[u] ?? -1) || a.nome.localeCompare(b.nome, "pt"));
  const maior = Math.max(1, ...base.map((e) => e.t[u] ?? 0)), raio = (v: number | null) => Math.round(Math.max(1.5, Math.sqrt((v ?? 0) / maior) * 26) * 10) / 10, r = base.map((e) => raio(e.t[u])), p = arrumar(r);
  const x0 = Math.min(...p.map((q, i) => q[0] - r[i])), x1 = Math.max(...p.map((q, i) => q[0] + r[i])), y0 = Math.min(...p.map((q, i) => q[1] - r[i])), y1 = Math.max(...p.map((q, i) => q[1] + r[i]));
  return {
    lista: base.map((e, i) => ({ ...e, x: p[i][0], y: p[i][1], r: r[i] })), anos: d.anos_alunos, edicao: d.edicao, url: d.url, caixa: [x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2],
    niveis: NIVEIS_ESCOLA.map((q) => ({ id: q.id, nome: q.nome, curto: q.curto, v: d.anos_alunos.map((_, i) => l.reduce((a, e) => a + (e.n[q.id]?.alunos?.[i] ?? 0), 0)), escolas: l.filter((e) => e.n[q.id]?.alunos).length })).filter((q) => q.v[u] > 0),
  };
}

export function crechesDoConcelho(codigo: string) {
  const d = dadosCreches(), c = d?.concelhos[codigo];
  return d && c ? { ano: d.anos.at(-1)!, creche: c.creche.at(-1)!, lar: c.lar.at(-1)!, continente: d.continente } : null;
}

export interface Cartao { tema: string; nome: string; valor: string; unidade: string; texto: string; href: string; fonte: string }
const n0 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 0 }).replace(/\u00a0| /g, "\u202f"), lista = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l.at(-1)}`);
/** Um valor de cada tema que tem dados do concelho. Sem valor na fonte, o cartão não aparece. */
export function outrosDados(codigo: string): Cartao[] {
  const out: Cartao[] = [], al = dadosAlojamento(), a = al?.concelhos[codigo], comb = dadosCombustiveis(), areas = dadosAreas(), pr = dadosPraias(), m = dadosMedia();
  if (al && a) out.push({ tema: "alojamento", nome: "Alojamento local", valor: n0(a.n), unidade: a.n === 1 ? "registo ativo" : "registos ativos", texto: `Têm capacidade para ${n0(a.utentes)} hóspedes, segundo o registo nacional de ${dataLonga(al.lido.slice(0, 10))}.`, href: "/alojamento-local", fonte: "Turismo de Portugal" });
  if (comb) {
    // Só os preços comunicados nos últimos trinta dias, como na página dos combustíveis
    const desde = new Date(Date.parse(comb.atualizado) - 30 * 864e5).toISOString().slice(0, 10), postos = comb.postos.filter((p) => p.c === codigo), barato = (k: string) => postos.filter((p) => p.p[k] && p.p[k][1].slice(0, 10) >= desde).sort((x, y) => x.p[k][0] - y.p[k][0])[0];
    const g = barato("gasoleo"), q = barato("gasolina95"), e3 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 3, maximumFractionDigits: 3 });
    if (g && q) out.push({ tema: "combustiveis", nome: "Combustíveis", valor: `${e3(g.p.gasoleo[0])}\u00a0€`, unidade: "por litro, gasóleo simples mais barato", texto: `A gasolina simples 95 mais barata custa ${e3(q.p.gasolina95[0])}\u00a0€ por litro. ${postos.length === 1 ? "Há 1 posto" : `Há ${n0(postos.length)} postos`} no concelho. Preços lidos a ${dataLonga(comb.atualizado.slice(0, 10))}.`, href: "/combustiveis", fonte: "DGEG" });
  }
  const p = areas?.concelhos.find((x) => x[0] === codigo), nomes = areas?.areas.filter((x) => x.concelhos.includes(codigo)).sort((x, y) => (y.ha ?? 0) - (x.ha ?? 0)).map((x) => `${x.tipo.startsWith("Parque") || x.tipo.startsWith("Reserva") ? `${x.tipo} ` : ""}${x.nome}`) ?? [];
  if (p && nomes.length) out.push({ tema: "areas-protegidas", nome: "Áreas protegidas", valor: `${p[1].toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 })}\u00a0%`, unidade: "da área do concelho", texto: `${nomes.length > 4 ? `São ${nomes.length} áreas, entre elas ${lista(nomes.slice(0, 3))}` : lista(nomes)}.`, href: "/areas-protegidas", fonte: "ICNF" });
  const b = pr?.praias.filter((x) => x.concelho === codigo) ?? [];
  if (b.length) out.push({ tema: "praias", nome: "Praias com Bandeira Azul", valor: n0(b.length), unidade: b.length === 1 ? "praia" : "praias", texto: `${b.length > 5 ? `Entre elas ${lista(b.slice(0, 4).map((x) => x.nome))}` : lista(b.map((x) => x.nome))}.`, href: "/praias", fonte: "Turismo de Portugal" });
  const o = m?.orgaos.filter((x) => x.c === codigo) ?? [];
  if (m && o.length) { const t = TIPOS.map((x, i) => [x, o.filter((y) => y.t === i).length] as const).filter(([, q]) => q); out.push({ tema: "comunicacao-social", nome: "Comunicação social", valor: n0(o.length), unidade: o.length === 1 ? "órgão com sede no concelho" : "órgãos com sede no concelho", texto: `${lista(t.map(([x, q]) => `${n0(q)} ${q === 1 ? x.um : x.varios}`))}, no registo de ${dataLonga(m.ate)}.`, href: "/comunicacao-social", fonte: "ERC" }); }
  return out;
}
