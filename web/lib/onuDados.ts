/** Os dados da página da ONU, lidos na compilação (data/organizacoes/onu.json), com os países em português. */
import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

import { ASSUNTOS, GRUPOS_PAZ, OUTRAS_PAZ } from "./onu";
import { nomePais, PAISES } from "./paisesMundo";

export interface DadosOnu {
  atualizado: string;
  conselho: { anos: number[]; mesas: Record<string, [string, boolean][]>; presidencias: string[]; proximas: [string, string][] };
  /** Dia, resolução ou projeto, assunto, resultado (U, M, V ou F), voto de Portugal, contra, abstenções. */
  votos: [string, string, string, "U" | "M" | "V" | "F", "Y" | "N" | "A", string[], string[]][];
  vetos: { total: number; ultimo: string; por: Record<string, number> };
  quota: [number, number][]; pago: { dolares: number; dia: string } | null;
  paz: { meses: string[]; series: Record<string, number[]>; mortes: number };
}
export const dadosOnu = (): DadosOnu => JSON.parse(readFileSync(path.join(process.cwd(), "..", "data", "organizacoes", "onu.json"), "utf-8"));

const limpa = (n: string) => n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, "and").replace(/^the /, "");
const OUTROS: Record<string, string> = { "russian federation": "RU", "democratic republic of the congo": "CD", "republic of korea": "KR", "saint vincent and the grenadines": "VC", "viet nam": "VN", "cote d'ivoire": "CI", turkey: "TR", congo: "CG", "czech republic": "CZ", "syrian arab republic": "SY", "iran (islamic republic of)": "IR", "united republic of tanzania": "TZ", "republic of moldova": "MD", "bolivia (plurinational state of)": "BO", "venezuela (bolivarian republic of)": "VE", "lao people's democratic republic": "LA", "brunei darussalam": "BN", "cabo verde": "CV" };
let mapa: Map<string, string> | null = null;
/** O código ISO de um país pelo nome em inglês que a ONU usa. */
export function isoDaOnu(nome: string): string {
  if (!mapa) { mapa = new Map(Object.entries(OUTROS)); const en = new Intl.DisplayNames(["en"], { type: "region" }); for (const c of Object.keys(PAISES)) { const n = en.of(c); if (n && !mapa.has(limpa(n))) mapa.set(limpa(n), c); } }
  const c = mapa.get(limpa(nome)); if (!c) throw new Error(`ONU: país por reconhecer: ${nome}`);
  return c;
}
/** Os nomes mais curtos, para caberem à volta da mesa. */
const CURTOS: Record<string, string> = { CD: "R. D. Congo", TT: "Trindade e Tobago", CF: "R. Centro‑Africana", VC: "São Vicente e Granadinas" };
export const emPortugues = (nome: string) => { const c = isoDaOnu(nome); return CURTOS[c] ?? nomePais(c); };

export interface Lugar { iso: string; nome: string; permanente: boolean }
export interface MesaDoAno { ano: number; /** Pela ordem alfabética em inglês, como se sentam. */ lugares: Lugar[]; /** Quem preside em cada mês, de janeiro a dezembro (índice em `lugares`). */ meses: number[] }
/** A mesa do Conselho de Segurança com a presidência de cada mês: a ordem alfabética em inglês, a partir de um mês que se conheça. */
export function mesaDoConselho(d: DadosOnu, hoje: string): MesaDoAno | null {
  const a = +hoje.slice(0, 4), ano = hoje.slice(5, 7) === "12" && d.conselho.mesas[a + 1] ? a + 1 : a, mesa = d.conselho.mesas[ano]; if (!mesa) return null;
  const ordem = [...mesa].sort((x, y) => (x[0] < y[0] ? -1 : 1)), nomes = ordem.map((x) => x[0]), certos = d.conselho.proximas.filter(([m]) => m.startsWith(`${ano}-`)); if (!certos.length) return null;
  const [m0, p0] = certos[0], base = nomes.indexOf(p0) - (+m0.slice(5) - 1), meses = Array.from({ length: 12 }, (_, i) => { const c = certos.find(([m]) => +m.slice(5) === i + 1); return c ? nomes.indexOf(c[1]) : (((base + i) % 15) + 15) % 15; });
  return { ano, lugares: ordem.map(([n, p]) => ({ iso: isoDaOnu(n), nome: emPortugues(n), permanente: p })), meses };
}

export interface Votacao { dia: string; /** «1160» ou «S/2012/77». */ codigo: string; url: string; assunto: string; ingles: boolean; resultado: "U" | "M" | "V" | "F"; voto: "Y" | "N" | "A"; contra: string[]; abstencoes: string[] }
export function votacoesDaOnu(d: DadosOnu): { nome: string; votos: Votacao[] }[] {
  const mandatos: number[][] = []; for (const a of d.conselho.anos) { const u = mandatos[mandatos.length - 1]; if (u && u[u.length - 1] === a - 1) u.push(a); else mandatos.push([a]); }
  return mandatos.map((anos) => ({
    nome: `${anos[0]}–${String(anos[0] + 1).slice(2)}`,
    votos: d.votos.filter((v) => +v[0].slice(0, 4) >= anos[0] && +v[0].slice(0, 4) <= anos[0] + 1).map(([dia, codigo, assunto, resultado, voto, contra, abstencoes]) => ({
      dia, codigo, url: `https://docs.un.org/${codigo.startsWith("S/") ? codigo : `S/RES/${codigo}(${dia.slice(0, 4)})`}`, assunto: ASSUNTOS[assunto] ?? assunto, ingles: !ASSUNTOS[assunto], resultado, voto, contra: contra.map(emPortugues), abstencoes: abstencoes.map(emPortugues),
    })),
  }));
}

export interface PazDados { meses: string[]; grupos: { nome: string; em: string; cor: string; valores: number[] }[] }
export function pazPorPais(d: DadosOnu): PazDados {
  const { meses, series } = d.paz, usadas = new Set(GRUPOS_PAZ.flatMap((g) => g.missoes)), soma = (ms: string[]) => meses.map((_, i) => ms.reduce((s, m) => s + (series[m]?.[i] ?? 0), 0));
  return { meses, grupos: [...GRUPOS_PAZ.map((g) => ({ nome: g.nome, em: g.em, cor: g.cor, valores: soma(g.missoes) })), { ...OUTRAS_PAZ, valores: soma(Object.keys(series).filter((m) => !usadas.has(m))) }] };
}
