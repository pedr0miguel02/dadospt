/** Os exames nacionais (data/temas/exames.json e exames-escolas.json, ver pipeline/exames.py). Sem módulos do servidor. */
export type NivelExame = "s" | "b";
/** [ano, provas, média, negativas]: valores de 0 a 20 no secundário, pontos de 0 a 100 no 9.º ano. */
export type PontoExame = [number, number, number | null, number | null];
/** [ano, provas, média] de um concelho ou de uma escola. */
export type PontoLocal = [number, number, number];
export interface ProvaAno { n: number; media: number; neg?: number | null; hist?: number[]; antes: [number, number] | null }
/** Em cada ano, nota da escola e nota do exame dos mesmos alunos, e quantos desceram, mantiveram e subiram. */
export interface EscolaExame { ano: number; n: number; escola: number; exame: number; partes: [number, number, number] }
export interface Nivel {
  ano: number; anoBase: number; nomes: Record<string, string>; provas: Record<string, ProvaAno>; serie: Record<string, PontoExame[]>;
  interna: Record<string, EscolaExame[]>; sexo: Record<string, [number, number, number, number]>; escolas: number;
  /** As disciplinas com mapa: médias publicadas em 60 concelhos ou mais. */
  mapas: string[];
}
export interface Exames { atualizado: string; minimo: number; urls: { bases: string; resumos: string }; s: Nivel; b: Nivel }
export interface EscolaExames { id: string; n: string; c: string; t: "pub" | "pri" | null; s?: Record<string, PontoLocal[]>; b?: Record<string, PontoLocal[]> }
/** Uma escola na procura: id, nome, concelho e os níveis de ensino com dados («s», «b» ou «sb»). */
export type LinhaEscola = [string, string, string, string];
export type LocaisExame = Record<string, PontoLocal[]>;

export const NIVEL = {
  s: { nome: "Secundário", maximo: 20, positiva: 9.5, passo: 1, unidade: "valores", um: "valor", prova: "exame", provas: "exames", principal: "635" },
  b: { nome: "9.º ano", maximo: 100, positiva: 50, passo: 5, unidade: "pontos", um: "ponto", prova: "prova final", provas: "provas finais", principal: "92" },
} as const;

/** Nomes mais curtos, para os gráficos. */
const CURTOS: Record<string, string> = { "835": "Mat. Aplicada às Ciências Sociais", "724": "História da Cultura e Artes", "93": "Português não materno (A2)", "94": "Português não materno (B1)", "839": "Português Língua Não Materna" };
export const curto = (d: Nivel, c: string) => CURTOS[c] ?? d.nomes[c] ?? c;

export const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" });
export const n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** Uma média como a fonte a publica: com uma casa decimal no secundário e sem casas decimais no 9.º ano. */
export const nota = (v: number, n: NivelExame) => (n === "s" ? n1(v) : n0(v));
/** O valor já arredondado, para as diferenças baterem certo com os números à vista. */
export const redondo = (v: number, n: NivelExame) => (n === "s" ? Math.round(v * 10 + 1e-9) / 10 : Math.round(v + 1e-9));
export const sinal = (v: number, n: NivelExame) => { const t = nota(Math.abs(v), n); return /[1-9]/.test(t) ? `${v > 0 ? "+" : "−"}${t}` : "0"; };
/** A diferença para a média do país, já com os dois valores arredondados. */
export const diferenca = (a: number, b: number, n: NivelExame) => redondo(a, n) - redondo(b, n);
export const noAno = <T extends readonly number[] | PontoExame>(l: readonly T[] | undefined, ano: number): T | undefined => l?.find((x) => x[0] === ano);

/** Reparte 100 pelas partes, sem perder nem ganhar nenhuma nos arredondamentos. */
export function emCem(partes: readonly number[]): number[] {
  const t = partes.reduce((a, b) => a + b, 0), q = partes.map((p) => (p / t) * 100), r = q.map(Math.floor);
  const falta = 100 - r.reduce((a, b) => a + b, 0);
  q.map((v, i) => [v - r[i], i] as const).sort((a, b) => b[0] - a[0]).slice(0, falta).forEach(([, i]) => { r[i] += 1; });
  return r;
}
