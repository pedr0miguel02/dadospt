/** Os contratos das câmaras por mandato e por partido (pipeline/contratos_mandatos.py), sem ficheiros: serve no navegador. */
import type { ContaEleicao, EleicoesCamara, Tipo } from "./voltaCamara";

/** O que a ficha de uma câmara pede à parte. */
export interface MaisCamara { m: MandatoCamara[]; el?: EleicoesCamara }
/** [id, sigla, nome, cor no tema claro, cor no tema escuro] */
export type PartidoCurto = [id: string, sigla: string, nome: string, clara: string, escura: string];
/** As câmaras que contrataram uma empresa: só o que está nos contratos, sem comparar com o que seria de esperar. */
export interface CamarasDaEmpresa {
  /** Os partidos que aparecem, e em que as outras listas apontam. */
  p: PartidoCurto[];
  /** [código do concelho, ano da eleição, contratos, valor, partido] */
  l: [string, number, number, number, number][];
  /** Quantas câmaras diferentes. */
  q: number;
  /** [partido, câmaras, contratos, valor], do que tem mais câmaras para o que tem menos. Uma câmara que mudou de partido conta nos dois. */
  c: [number, number, number, number][];
}
/** Uma câmara num mandato, na ficha: [eleição, partido, contratos, valor, empresas com mais valor]. */
export interface MandatoCamara {
  ano: number; data: string; p: PartidoCurto; n: number; v: number;
  /** Nesta eleição, o partido mudou (1), manteve-se (0) ou não se sabe (um grupo de cidadãos depois de outro). */
  mudou: 0 | 1 | null;
  e: [string | null, string, number, number][];
  /** No ano depois da posse, sem concurso: [contratos, valor, empresas novas, valor delas, valor delas a meio do mandato anterior em %, as maiores]. */
  m?: { n: number; v: number; novas: number; nv: number; meio: number | null; e: [string | null, string, number, number][] };
}
/** A mesma câmara nos gráficos do país: percentagens do mandato. */
export interface PontoCamara {
  /** O concelho, a população e, em cada mandato, o partido e as percentagens: sem concurso, fora do prazo, maior empresa, empresas novas, as mesmas a meio do mandato anterior e se o partido mudou. */
  c: string; n: string; h: number;
  m: [ano: number, partido: number, contratos: number, sem: number | null, tarde: number | null, maior: number | null, novas: number | null, meio: number | null, mudou: 0 | 1 | null][];
}
export interface Calendario { datas: Record<string, string>; eleicoes: Record<string, Volta>; outros: Record<string, Volta> }
export interface Volta { n: (number | null)[]; v: (number | null)[]; contratos: (number | null)[] }
export interface DadosPartidos {
  /** As câmaras com mais contratos do que o habitual no mês antes de cada eleição (lib/voltaCamara.ts). */
  eleicoes: Record<Tipo, ContaEleicao[]>;
  ate: string; p: PartidoCurto[]; camaras: PontoCamara[]; calendario: Calendario;
  /** Empresas com dez ou mais câmaras, quantas têm muito mais de um partido do que a região e o tipo de compra explicam, e quantas teriam só por coincidência. Sem nomes. */
  contas: { empresas: number; assinaladas: number; acaso: number };
  /** A maior parte da variação entre câmaras que o partido explica, em qualquer mandato e em qualquer das quatro medidas (0 a 1). */
  peso: number;
}
export const MINIMO_CONTRATOS = 30;
