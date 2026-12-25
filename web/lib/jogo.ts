/** O jogo online: os tipos de data/temas/jogo-online.json e as contas que o navegador também faz. */
export interface DadosJogo {
  atualizado: string; fonte: string; url: string; trimestres: string[]; receita: Record<"desporto" | "casino" | "total", number[]>; imposto: number[];
  /** Milhares, no fim do trimestre (as novas, durante o trimestre). */ contas: number[]; novas: number[]; autoexcluidos: number[];
  /** Milhões de euros apostados em cada trimestre do ano. */ apostado: { ano: number; desporto: number[]; casino: number[] };
  modalidades: { trimestre: string; partes: [string, number][] }; jogos: { trimestre: string; partes: [string, number][] };
  idades: { trimestre: string; grupos: string[]; novas: number[]; todas: number[] }; relatorios: string[];
}
export const num = (v: number, c = 0) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: c, maximumFractionDigits: c }).replace(/\u00a0| /g, "\u202f");
export const pct = (v: number, c = 0) => `${num(v, c)}\u00a0%`;
export const eur = (v: number, c = 0) => `${num(v, c)}\u00a0€`;
/** «2.º trimestre de 2026»; curto: «2.º T 26». */
export const nomeT = (t: string) => `${t.slice(6)}.º trimestre de ${t.slice(0, 4)}`;
const soma = (l: number[]) => l.reduce((a, b) => a + b, 0);

export interface AnoJogo { id: "tudo" | "desporto" | "casino"; nome: string; apostado: number; receita: number; premios: number; /** Euros que ficam de cada 100 apostados. */ fica: number }
/** O dinheiro de um ano inteiro: quanto se apostou, quanto voltou em prémios e quanto ficou, no total e em cada categoria. */
export function anoDoJogo(d: DadosJogo): { ano: number; imposto: number; partes: AnoJogo[] } {
  const a = d.apostado, k = d.trimestres.indexOf(`${a.ano}-T1`), r = (c: "desporto" | "casino" | "total") => soma(d.receita[c].slice(k, k + 4));
  const linha = (id: AnoJogo["id"], nome: string, apostado: number, receita: number): AnoJogo => ({ id, nome, apostado, receita, premios: apostado - receita, fica: (receita / apostado) * 100 });
  return { ano: a.ano, imposto: soma(d.imposto.slice(k, k + 4)), partes: [linha("tudo", "Tudo", soma(a.desporto) + soma(a.casino), r("total")), linha("desporto", "Apostas desportivas", soma(a.desporto), r("desporto")), linha("casino", "Casino", soma(a.casino), r("casino"))] };
}
