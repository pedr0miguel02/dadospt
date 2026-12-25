/** Os dados da página da ONU, lidos na compilação (data/organizacoes/onu.json), com os países em português. */
import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

import { arrumar } from "./bolhas";
import { GRUPOS_PAZ, OUTRAS_PAZ } from "./onu";
import { nomePais, PAISES } from "./paisesMundo";

export interface DadosOnu {
  atualizado: string;
  conselho: { anos: number[]; mesas: Record<string, [string, boolean][]>; presidencias: string[]; proximas: [string, string][] };
  vetos: { total: number; ultimo: string; por: Record<string, number> };
  quota: [number, number][]; /** A parte de cada país num ano, da maior para a menor. */ quotas: { ano: number; paises: [string, number][] }; pago: { dolares: number; dia: string } | null;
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

/** Os dois anos do mandato a que pertence `ano`, se Portugal lá estiver: «2027 e 2028». */
export function mandatoDePortugal(d: DadosOnu, ano: number): string | null {
  const a = d.conselho.anos; if (!a.includes(ano)) return null; let de = ano; while (a.includes(de - 1)) de--;
  return `${de} e ${de + 1}`;
}

/** Quem paga a ONU: cada país com o seu círculo, já arrumado, numa caixa com o centro no zero. */
export function quemPaga(d: DadosOnu): { paises: { c: string; nome: string; v: number; x: number; y: number; r: number }[]; raio: number } {
  const b = arrumar(d.quotas.paises.map(([, v]) => Math.max(1.6, 28 * Math.sqrt(v)))), um = (v: number) => Math.round(v * 10) / 10;
  return { paises: d.quotas.paises.map(([c, v], i) => ({ c, nome: CURTOS[c] ?? nomePais(c), v, x: um(b[i].x), y: um(b[i].y), r: um(b[i].r) })), raio: Math.ceil(Math.max(...b.map((x) => Math.hypot(x.x, x.y) + x.r))) + 3 };
}

export interface PazDados { meses: string[]; grupos: { nome: string; em: string; cor: string; valores: number[] }[] }
export function pazPorPais(d: DadosOnu): PazDados {
  const { meses, series } = d.paz, usadas = new Set(GRUPOS_PAZ.flatMap((g) => g.missoes)), soma = (ms: string[]) => meses.map((_, i) => ms.reduce((s, m) => s + (series[m]?.[i] ?? 0), 0));
  return { meses, grupos: [...GRUPOS_PAZ.map((g) => ({ nome: g.nome, em: g.em, cor: g.cor, valores: soma(g.missoes) })), { ...OUTRAS_PAZ, valores: soma(Object.keys(series).filter((m) => !usadas.has(m))) }] };
}
