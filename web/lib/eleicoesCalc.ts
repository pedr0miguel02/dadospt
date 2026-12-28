/**
 * Contas sobre os resultados eleitorais (servem no servidor e no navegador).
 *
 * Percentagens como nos sítios de resultados do MAI: sobre o total de votantes (os votos em branco e
 * os nulos também contam: listas + brancos + nulos = 100 %), menos nas presidenciais de 2026, cujo
 * sítio as mostra sobre os votos válidos (sem brancos nem nulos). Participação = votantes / inscritos.
 * A maioria absoluta sem mandatos (presidenciais, um concelho...) conta sobre os votos válidos.
 */
import { candidato, corVar, identidade, nomeCandidatura, ordemEspetro, partido, type Partido } from "./partidos";

export interface Resultado {
  nome?: string;
  inscritos?: number;
  votantes?: number;
  brancos?: number;
  nulos?: number;
  votos: Record<string, number>;
  mandatos?: Record<string, number>;
  /** As candidaturas que são coligações ou grupos de cidadãos (autárquicas). */
  tipos?: Record<string, "coligacao" | "gce">;
  /** Não houve votação (ex.: Murça nas europeias de 2014). */
  sem_votacao?: boolean;
}

export interface Candidatura {
  sigla: string;
  votos: number;
  /** Percentagem dos votantes (a dos resultados do MAI). */
  pct: number;
  /** Percentagem dos votos válidos (sem brancos nem nulos). */
  pctValidos: number;
  mandatos: number;
  /** O partido que conta nas contas por partido (o líder de uma coligação; "gce"). */
  id: string;
  /** Os partidos (o líder primeiro). */
  partidos: Partido[];
  coligacao: boolean;
  gce: boolean;
  /** Cor (variável CSS) e as cores de todos os partidos de uma coligação. */
  cor: string;
  cores: string[];
  /** Nome por extenso (partido, "Coligação PS e L", ou o apoio de um candidato presidencial). */
  nome: string;
}

export function vve(r: Resultado): number {
  let s = 0;
  for (const v of Object.values(r.votos ?? {})) s += v;
  return s;
}

/** O sítio do MAI das presidenciais de 2026 mostra as percentagens sobre os votos válidos. */
export function sobreValidos(pr?: string): boolean {
  return !!pr && pr >= "2026";
}

/** O denominador das percentagens: os votantes (ou, sem eles, a soma dos votos nas listas). */
export function baseVotos(r: Resultado): number {
  return r.votantes && r.votantes > 0 ? r.votantes : vve(r);
}

export function participacao(r: Resultado): number | null {
  return r.inscritos && r.votantes ? (100 * r.votantes) / r.inscritos : null;
}

/** No ficheiro oficial de 1975, a coluna dos nulos está a zero e a dos brancos é a diferença entre os votantes e os votos nas listas: são os dois somados. */
export const brancosComNulos = (tipo: string, id: string) => tipo === "legislativas" && id === "1975";

export function pctBrancos(r: Resultado): number | null {
  return r.votantes && r.brancos !== undefined ? (100 * r.brancos) / r.votantes : null;
}

export function pctNulos(r: Resultado): number | null {
  // Zero num território com milhares de votantes é falta de dado (o ficheiro oficial de 1975), e não ausência de nulos
  if (r.nulos === 0 && (r.votantes ?? 0) > 20_000) return null;
  return r.votantes && r.nulos !== undefined ? (100 * r.nulos) / r.votantes : null;
}

export function totalMandatos(r: Resultado): number {
  let s = 0;
  for (const v of Object.values(r.mandatos ?? {})) s += v;
  return s;
}

/** Uma candidatura: o partido, a coligação ou, nas presidenciais (pr = id da eleição), o candidato. */
export function candidaturaDe(sigla: string, votos: number, total: number, mandatos: number, tipo?: string, pr?: string, validos?: number): Candidatura {
  const pct = total ? (100 * votos) / total : 0;
  const pctValidos = validos ? (100 * votos) / validos : pct;
  if (pr) {
    const c = candidato(sigla, pr);
    const p = partido(c.cor);
    return { sigla, votos, pct, pctValidos, mandatos, id: c.cor, partidos: [p], coligacao: false, gce: false, cor: corVar(c.cor), cores: [corVar(c.cor)], nome: c.apoio };
  }
  const idt = identidade(sigla, tipo);
  const cores = idt.partidos.map((p) => corVar(p.id));
  return { sigla, votos, pct, pctValidos, mandatos, id: idt.id, partidos: idt.partidos, coligacao: idt.coligacao, gce: idt.gce, cor: cores[0], cores, nome: nomeCandidatura(sigla, tipo) };
}

/** As candidaturas, da mais votada para a menos votada. Nas presidenciais, pr = id da eleição. */
export function candidaturas(r: Resultado, pr?: string): Candidatura[] {
  const total = sobreValidos(pr) ? vve(r) : baseVotos(r);
  const validos = vve(r);
  return Object.entries(r.votos ?? {})
    .map(([sigla, votos]) => candidaturaDe(sigla, votos, total, r.mandatos?.[sigla] ?? 0, r.tipos?.[sigla], pr, validos))
    .sort((a, b) => b.votos - a.votos || b.mandatos - a.mandatos);
}

export function vencedor(r: Resultado, pr?: string): Candidatura | undefined {
  return candidaturas(r, pr)[0];
}

/** A lista mais votada tem mais de metade dos mandatos (ou, sem mandatos, dos votos). */
export function maioriaAbsoluta(r: Resultado): boolean {
  const v = vencedor(r);
  if (!v) return false;
  const n = totalMandatos(r);
  return n > 1 ? v.mandatos * 2 > n : v.pctValidos > 50;
}

/** Soma de vários resultados. */
export function somar(nome: string, rs: Resultado[]): Resultado {
  const out: Resultado = { nome, votos: {}, mandatos: {}, tipos: {} };
  const campos = ["inscritos", "votantes", "brancos", "nulos"] as const;
  for (const c of campos) {
    if (rs.every((r) => r[c] !== undefined)) out[c] = rs.reduce((s, r) => s + (r[c] ?? 0), 0);
  }
  for (const r of rs) {
    for (const [k, v] of Object.entries(r.votos ?? {})) out.votos[k] = (out.votos[k] ?? 0) + v;
    for (const [k, v] of Object.entries(r.mandatos ?? {})) out.mandatos![k] = (out.mandatos![k] ?? 0) + v;
    Object.assign(out.tipos!, r.tipos ?? {});
  }
  return out;
}

export interface TotalPartido {
  id: string;
  votos: number;
  pct: number;
  mandatos: number;
}

/** Votos e mandatos por partido (as coligações contam no partido que as lidera). */
export function porPartido(r: Resultado, pr?: string): TotalPartido[] {
  const total = sobreValidos(pr) ? vve(r) : baseVotos(r);
  const m = new Map<string, TotalPartido>();
  for (const c of candidaturas(r, pr)) {
    const k = pr ? c.sigla : c.id;
    const t = m.get(k) ?? { id: k, votos: 0, pct: 0, mandatos: 0 };
    t.votos += c.votos;
    t.mandatos += c.mandatos;
    m.set(k, t);
  }
  for (const t of m.values()) t.pct = total ? (100 * t.votos) / total : 0;
  return [...m.values()].sort((a, b) => b.votos - a.votos);
}

export function ordenarPartidos(ids: string[]): string[] {
  return [...new Set(ids)].sort((a, b) => ordemEspetro(a) - ordemEspetro(b) || a.localeCompare(b));
}

/**
 * Diferença (em pontos percentuais) de cada candidatura para a eleição anterior. Por partido: a
 * primeira lista de cada partido leva a diferença do total desse partido com as coligações que lidera
 * (as coligações mudam de sigla de uma eleição para a outra); as outras listas do mesmo partido não
 * levam diferença. Os grupos de cidadãos e os candidatos presidenciais comparam-se pelo nome.
 */
export function diferencas(agora: Candidatura[], antes: Resultado | undefined, pr?: string, prAntes?: string): Record<string, number | null> {
  if (!antes) return {};
  const ca = candidaturas(antes, prAntes);
  const porSigla = new Map(ca.map((c) => [c.sigla, c.pct]));
  const out: Record<string, number | null> = {};
  if (pr) {
    for (const c of agora) out[c.sigla] = porSigla.has(c.sigla) ? c.pct - porSigla.get(c.sigla)! : null;
    return out;
  }
  const soma = (cs: Candidatura[]) => {
    const m = new Map<string, number>();
    for (const c of cs) if (!c.gce) m.set(c.id, (m.get(c.id) ?? 0) + c.pct);
    return m;
  };
  const ta = soma(agora);
  const tb = soma(ca);
  const vistos = new Set<string>();
  for (const c of agora) {
    if (c.gce) { out[c.sigla] = porSigla.has(c.sigla) ? c.pct - porSigla.get(c.sigla)! : null; continue; }
    if (vistos.has(c.id)) { out[c.sigla] = null; continue; }
    vistos.add(c.id);
    out[c.sigla] = tb.has(c.id) ? ta.get(c.id)! - tb.get(c.id)! : null;
  }
  return out;
}

export interface GanhoPartido { id: string; total: number; maiorias: number; coligacao: number }

/** Quantas áreas (câmaras, distritos...) ganhou cada partido, sozinho ou à frente de uma coligação. */
export function ganhos(rs: Resultado[], pr?: string): GanhoPartido[] {
  const m = new Map<string, GanhoPartido>();
  for (const r of rs) {
    const v = vencedor(r, pr);
    if (!v) continue;
    const k = pr ? v.sigla : v.id;
    const t = m.get(k) ?? { id: k, total: 0, maiorias: 0, coligacao: 0 };
    t.total += 1;
    if (maioriaAbsoluta(r)) t.maiorias += 1;
    if (v.coligacao) t.coligacao += 1;
    m.set(k, t);
  }
  return [...m.values()].sort((a, b) => b.total - a.total);
}

/** "2025-05-18" -> "18 de maio de 2025" */
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export function dataPorExtenso(iso: string): string {
  const [a, m, d] = iso.split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}

/** Fundo de uma amostra de cor: uma cor, ou as cores de uma coligação em faixas. */
export function fundoCores(cores: string[]): string {
  if (cores.length <= 1) return cores[0] ?? "var(--p-outros)";
  const passo = 100 / cores.length;
  return `linear-gradient(135deg, ${cores.map((c, i) => `${c} ${i * passo}% ${(i + 1) * passo}%`).join(", ")})`;
}

/** "2026-1" -> "2026, 1.ª volta" */
export function rotuloEleicao(id: string): string {
  const m = id.match(/^(\d{4})-(\d)$/);
  return m ? `${m[1]}, ${m[2]}.ª volta` : id;
}
export function rotuloCurto(id: string): string {
  const m = id.match(/^(\d{4})-(\d)$/);
  return m ? `${m[1]} (${m[2]}.ª)` : id;
}
