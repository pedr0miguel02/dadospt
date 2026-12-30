/** As escalas nos portos de Lisboa e da Madeira (/fonte/portos.json) e a ligação de cada uma à embarcação do mapa. */
import { chave } from "@/lib/nomes";

export type Familia = "cruzeiro" | "contentores" | "tanque" | "graneleiro" | "roro" | "vela" | "militar" | "rebocador" | "passageiros" | "pesca" | "carga" | "apoio";
export interface Escala {
  nome: string; sitio: string; de: string | null; para: string | null; chega: string | null; parte: string | null;
  /** Só no porto de Lisboa: a hora a que entrou e o registo do navio. */
  chegou?: string | null; imo?: string | null; familia?: Familia; tipo?: string | null; comprimento?: number | null; bandeira?: string | null; motivo?: string | null;
}
export type Porto = "lisboa" | "funchal" | "canical" | "portosanto";
export interface Movimento { porto: Escala[]; chegadas: Escala[] }
export type Portos = { t: number } & Record<Porto, Movimento | null>;
export const PORTOS: Record<Porto, { nome: string; em: string; de: string }> = {
  lisboa: { nome: "Lisboa", em: "em Lisboa", de: "Porto de Lisboa" }, funchal: { nome: "Funchal", em: "no Funchal", de: "Portos da Madeira" },
  canical: { nome: "Caniçal", em: "no Caniçal", de: "Portos da Madeira" }, portosanto: { nome: "Porto Santo", em: "no Porto Santo", de: "Portos da Madeira" },
};
const NB = "\u00a0";
/** Quem está no porto há mais de dois meses não está de passagem: embarcações do porto, em reparação ou encostadas. */
export const DEMORA = 60;
export const chaveNome = (s: string) => chave(s).replace(/[^a-z0-9]/g, "");
export const horaDe = (ms: number) => new Date(ms).toLocaleString("sv-SE", { timeZone: "Europe/Lisbon" }).slice(0, 16).replace(" ", "T");
const dias = (a: string, b: string) => Math.round((Date.parse(`${b.slice(0, 10)}T12:00Z`) - Date.parse(`${a.slice(0, 10)}T12:00Z`)) / 86_400_000);
/** Dias desde a entrada. */
export const haDias = (e: Escala, agora: string) => dias(e.chegou ?? e.chega ?? agora, agora);
export const demorada = (e: Escala, agora: string) => haDias(e, agora) > DEMORA;

/** «hoje às 07:00», «amanhã às 14:00», «5 de janeiro às 17:00»; com ano quando não é o de agora nem o seguinte próximo. */
export function quando(q: string, agora: string): string {
  const d = dias(agora, q), h = `às${NB}${q.slice(11, 16)}`;
  return d === 0 ? `hoje ${h}` : d === 1 ? `amanhã ${h}` : d === -1 ? `ontem ${h}` : `${diaDe(q, agora)} ${h}`;
}
export const diaDe = (q: string, agora: string) => new Date(`${q.slice(0, 10)}T12:00Z`).toLocaleDateString("pt-PT", { day: "numeric", month: "long", timeZone: "UTC", ...(Math.abs(dias(agora, q)) > 200 ? { year: "numeric" } : {}) });
export function cabecaDia(q: string, agora: string): string {
  const d = dias(agora, q), s = new Date(`${q.slice(0, 10)}T12:00Z`).toLocaleDateString("pt-PT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return d === 0 ? `Hoje, ${s}` : d === 1 ? `Amanhã, ${s}` : s[0].toUpperCase() + s.slice(1);
}

/** A escala de uma embarcação do mapa: a que está a decorrer ou, se não houver, a próxima. Primeiro os portos da zona onde ela está. */
export function escalaDe(n: { nome: string; imo: string | null; lat: number }, p: Portos | null): { e: Escala; porto: Porto; aqui: boolean } | null {
  if (!p) return null;
  const k = chaveNome(n.nome), igual = (e: Escala) => (n.imo && e.imo ? n.imo === e.imo : k.length > 2 && chaveNome(e.nome) === k), L: Porto[] = n.lat < 34 ? ["funchal", "canical", "portosanto", "lisboa"] : ["lisboa", "funchal", "canical", "portosanto"];
  for (const aqui of [true, false]) {
    const v = L.flatMap((porto) => (p[porto]?.[aqui ? "porto" : "chegadas"] ?? []).filter(igual).map((e) => ({ e, porto, aqui })));
    if (v.length) return aqui ? v[0] : v.sort((a, b) => ((a.e.chega ?? "") < (b.e.chega ?? "") ? -1 : 1))[0];
  }
  return null;
}
