/** Os concursos públicos (data/contratos/concursos.json, pipeline/contratos_anuncios.py), sem ficheiros: serve no navegador. */
export interface Concurso {
  /** N.º do anúncio no Diário da República. */
  n: string;
  /** Publicação e último dia para entregar propostas. */
  p: string; l: string;
  /** [NIF, nome, 1 se tem ficha em «Contratos à lupa»] */
  e: [string, string, number];
  /** Nas câmaras municipais, a lista de todos os contratos delas, na página do concelho. */
  h?: string;
  /** A sub-região da entidade. */
  r?: string;
  o: string;
  /** o: obras, b: bens, s: serviços, c: concessão, x: sem indicação. */
  t: string;
  v: number | null;
  c: [string, string][];
  m: string;
  /** O que conta para escolher: [fator, peso]. */
  k: [string, number | null][];
  nl: number;
  /** O anúncio no Diário da República e as peças na plataforma. */
  d: string | null; s: string | null;
  u?: 1; q?: 1;
  /** Lido no Portal BASE, antes de chegar ao ficheiro do IMPIC: sem os critérios nem os lotes. */
  b?: 1;
  /** O anúncio que este altera: [número, data]. */
  a?: [string, string];
}
export type Lote = [string, string, number | null];
export interface AnoAnuncios { ano: number; n: number; alteracoes: number; tipos: Record<string, number>; urgentes: number; prazo: number | null }
export interface Desfecho { curvas: Record<string, { n: number; pontos: [number, number, number][] }>; concorrentes: [number, number, number, number, number][] }

export const TIPOS: { chave: string; nome: string; plural: string; cor: number }[] = [
  { chave: "o", nome: "Obras", plural: "obras", cor: 3 },
  { chave: "b", nome: "Bens", plural: "bens", cor: 1 },
  { chave: "s", nome: "Serviços", plural: "serviços", cor: 2 },
  { chave: "c", nome: "Concessões", plural: "concessões", cor: 5 },
  { chave: "x", nome: "Outros", plural: "outros", cor: 0 },
];
export const tipoDe = (t: string) => TIPOS.find((x) => x.chave === t) ?? TIPOS[4];
export const diasAte = (hoje: string, d: string) => Math.round((Date.parse(`${d}T12:00:00Z`) - Date.parse(`${hoje}T12:00:00Z`)) / 86_400_000);
export const faltam = (n: number) => (n === 0 ? "Termina hoje" : n === 1 ? "Termina amanhã" : `Faltam ${n.toLocaleString("pt-PT", { useGrouping: "always" })} dias`);
/** O dia de hoje em Portugal continental, «2026-12-22». */
export const hojeLisboa = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
