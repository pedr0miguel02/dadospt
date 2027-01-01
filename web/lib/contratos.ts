/**
 * Contratos públicos (Portal BASE do IMPIC, em dados.gov.pt): data/contratos/contratos.json, com os
 * totais de cada ano feitos pelo pipeline (pipeline/contratos.py).
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { semQuebraNoHifen } from "./texto";

export interface Soma { n: number; valor: number }
export interface EntidadeContratos extends Soma { nif: string | null; nome: string; ajuste_n?: number; ajuste_valor?: number }
export interface Contrato {
  id: string;
  objeto: string;
  entidade: string;
  adjudicatarios: string[];
  /** Pessoas singulares, sem nome. */
  outros_adjudicatarios?: number;
  /** Fornecedores de outro país sem forma jurídica no nome registado. */
  de_outro_pais?: number;
  valor: number;
  procedimento: string;
  data: string | null;
}
export interface AnoContratos extends Soma {
  ano: number;
  ajuste_n: number;
  ajuste_valor: number;
  procedimentos: ({ nome: string } & Soma)[];
  tipos: ({ nome: string } & Soma)[];
  entidades: EntidadeContratos[];
  empresas: EntidadeContratos[];
  outros_adjudicatarios: Soma;
  de_outro_pais?: Soma;
  municipios: (Soma & { nome: string; nuts: string; ajuste_n: number; ajuste_valor: number })[];
  maiores: Contrato[];
  /** Divisão do CPV → contratos e valor (só nos anos lidos desde dezembro de 2026; os outros estão em lupa.json). */
  cpv?: Record<string, [number, number]>;
  /** O último dia de publicação incluído, nos anos que se completam com o Portal BASE (pipeline/contratos_totais.py). */
  ate?: string;
  /** Quando as listas das entidades e das empresas são de um dia anterior a `ate`. */
  topo_ate?: string;
}
export interface DadosContratos { fonte: string; url: string; anos: AnoContratos[]; recursos: Record<string, string | null>; atualizado: string }

export const urlContrato = (id: string) => `https://www.base.gov.pt/Base4/pt/detalhe/?type=contratos&id=${encodeURIComponent(id)}`;

let cache: DadosContratos | null | undefined;
export function dadosContratos(): DadosContratos | null {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "contratos", "contratos.json");
    const d = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosContratos) : null;
    cache = d && d.anos.length
      ? {
          ...d,
          anos: d.anos.map((a) => ({
            ...a,
            entidades: a.entidades.map((e) => ({ ...e, nome: semQuebraNoHifen(arrumarNome(e.nome)) })),
            empresas: a.empresas.map((e) => ({ ...e, nome: semQuebraNoHifen(arrumarNome(e.nome)) })),
            maiores: a.maiores.map((m) => ({ ...m, objeto: semQuebraNoHifen(m.objeto), entidade: arrumarNome(m.entidade), adjudicatarios: m.adjudicatarios.map(arrumarNome) })),
          })),
        }
      : null;
  }
  return cache;
}

/** Os nomes como as entidades os escrevem, mas sem tudo em maiúsculas nem prefixos como "1 - ". */
export function arrumarNome(t: string): string {
  let s = t.replace(/^\d+\s*-\s*/u, "").replace(/\s+/g, " ").replace(/ ,/g, ",").trim();
  const letras = s.replace(/[^\p{L}]/gu, "");
  if (letras.length > 3 && letras === letras.toUpperCase()) {
    const pequenas = new Set(["de", "da", "do", "das", "dos", "e", "a", "o", "em"]);
    s = s.toLowerCase().replace(/[\p{L}][\p{L}'’]*/gu, (p, i: number) => (i > 0 && pequenas.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)));
    // O \b do JavaScript só conhece letras sem acento: «Saúde» ficaria «S.A.úde»
    s = s.replace(/(?<!\p{L})(Lda|Sa|Epe|Ip|Unipessoal)(?!\p{L})\.?/gu, (m) => ({ Lda: "Lda.", Sa: "S.A.", Epe: "E.P.E.", Ip: "I.P.", Unipessoal: "Unipessoal" } as Record<string, string>)[m.replace(".", "")] ?? m);
    s = s.replace(/\bS\.\s?a\b\.?/gu, "S.A.").replace(/\bE\.\s?p\.\s?e\b\.?/gu, "E.P.E.");
  }
  return s;
}

/** Os procedimentos agrupados pela concorrência que têm. */
export function grupoDoProcedimento(nome: string): "aberta" | "limitada" | "acordo" | "outros" {
  const t = nome.toLowerCase();
  if (t.includes("concurso")) return "aberta";
  // (o procedimento de negociação segue as regras do concurso limitado por prévia qualificação, com anúncio: fica em «Outros»)
  if (t.includes("ajuste direto") || t.includes("consulta prévia")) return "limitada";
  if (t.includes("acordo-quadro")) return "acordo";
  return "outros";
}
export const GRUPOS_PROCEDIMENTO = [
  { chave: "aberta", nome: "Concursos", nota: "concurso público ou limitado, abertos a concorrentes" },
  { chave: "limitada", nome: "Ajuste direto e consulta prévia", nota: "a entidade escolhe a quem pede propostas" },
  { chave: "acordo", nome: "Acordos-quadro", nota: "compras ao abrigo de acordos já concursados" },
  { chave: "outros", nome: "Outros", nota: "contratação excluída, setores especiais, negociação e outros" },
] as const;

/** Chave de comparação dos nomes dos concelhos (a mesma do pipeline). */
export const chaveConcelho = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/** O nome do município como chave: sem acentos, sem "(Açores)" nem " - São Jorge" (há dois Lagoa e dois
 *  Calheta: a região, pela NUTS II do município, desempata). */
export const chaveNome = (nome: string) => chaveConcelho(nome.replace(/^\s*-\s*/, "").replace(/\s*\(.*\)$/, "").replace(/\s+-\s+.*$/, ""));
const regiaoDe = (nuts: string) => (nuts === "PT20" ? "20" : nuts === "PT30" ? "30" : nuts.length >= 4 ? "continente" : "");
function compativel(c: { distrito: string }, nuts: string): boolean {
  const r = regiaoDe(nuts);
  if (!r) return true;
  return r === "continente" ? c.distrito !== "20" && c.distrito !== "30" : c.distrito === r;
}

/** As chaves possíveis de um município: "calheta - sao jorge" pode ser "Calheta de São Jorge" ou "Calheta". */
export function chavesDoMunicipio(nome: string): string[] {
  const limpo = nome.replace(/^\s*-\s*/, "").replace(/\s*\(.*\)$/, "");
  return [...new Set([chaveConcelho(limpo.replace(/\s+-\s+/, " de ")), chaveNome(limpo)])];
}

/** O concelho do site de um município dos contratos. */
export function encontrarConcelho<T extends { nome: string; distrito: string }>(m: { nome: string; nuts: string }, concelhos: T[]): T | undefined {
  for (const k of chavesDoMunicipio(m.nome)) {
    const c = concelhos.filter((x) => chaveNome(x.nome) === k).find((x) => compativel(x, m.nuts));
    if (c) return c;
  }
  return undefined;
}

/** Os contratos da câmara municipal de um concelho, ano a ano. */
export function contratosDoConcelho(c: { nome: string; distrito: string }): { ano: number; n: number; valor: number; ajuste_valor: number; ate?: string }[] {
  const d = dadosContratos();
  if (!d) return [];
  const k = chaveNome(c.nome);
  return d.anos.flatMap((a) => {
    const m = a.municipios.find((x) => compativel(c, x.nuts) && chavesDoMunicipio(x.nome)[0] === k)
      ?? a.municipios.find((x) => compativel(c, x.nuts) && chavesDoMunicipio(x.nome).includes(k));
    return m ? [{ ano: a.ano, n: m.n, valor: m.valor, ajuste_valor: m.ajuste_valor, ate: a.ate }] : [];
  });
}
