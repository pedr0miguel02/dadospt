/**
 * Fundos europeus: o PRR e o Portugal 2030, em totais (data/fundos/fundos.json, ver
 * pipeline/fundos.py). Nenhum beneficiário aparece pelo nome.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export interface ValorPrr { projetos: number; aprovado: number; pago: number }
export interface ValorPt2030 { operacoes: number; aprovado: number; executado: number; pago: number }

export interface DadosPrr extends ValorPrr {
  data: string;
  concluidos: number;
  contratualizado: { contratos: number; montante: number; subvencoes: number; emprestimos: number; transferido: number };
  componentes: (ValorPrr & { codigo: string; nome: string })[];
  investimentos: (ValorPrr & { codigo: string; nome: string; componente: string })[];
  concelhos: Record<string, ValorPrr>;
  sem_concelho: ValorPrr;
}

export interface DadosPt2030 extends ValorPt2030 {
  data: string;
  estados: Record<string, number>;
  programas: (ValorPt2030 & { nome: string })[];
  fundos: (ValorPt2030 & { sigla: string; nome: string })[];
  areas: (ValorPt2030 & { nome: string })[];
  concelhos: Record<string, ValorPt2030>;
}

export interface DadosFundos {
  prr: DadosPrr;
  pt2030: DadosPt2030;
  fontes: { prr: { nome: string; url: string }; pt2030: { nome: string; url: string } };
  atualizado: string;
}

let cache: DadosFundos | null | undefined;
export function dadosFundos(): DadosFundos | null {
  if (cache === undefined) {
    const f = path.join(process.cwd(), "..", "data", "fundos", "fundos.json");
    cache = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as DadosFundos) : null;
  }
  return cache;
}

/** Os fundos de um concelho, pelo código do município (DICO). */
export function fundosDoConcelho(codigo: string): { prr: ValorPrr | null; pt2030: ValorPt2030 | null } | null {
  const d = dadosFundos();
  if (!d) return null;
  const prr = d.prr.concelhos[codigo] ?? null;
  const pt2030 = d.pt2030.concelhos[codigo] ?? null;
  return prr || pt2030 ? { prr, pt2030 } : null;
}

/** O nome do Portugal 2030 sem o prefixo «Programa» (ex.: «Regional do Norte»). */
export function nomePrograma(nome: string): string {
  return nome.replace(/^Programa\s+/i, "").replace(/^./, (l) => l.toUpperCase());
}

const NOMES_FUNDOS: Record<string, string> = {
  FEDER: "Fundo Europeu de Desenvolvimento Regional",
  "FSE+": "Fundo Social Europeu Mais",
  FC: "Fundo de Coesão",
  FTJ: "Fundo para uma Transição Justa",
  FEAMPA: "Fundo Europeu dos Assuntos Marítimos, das Pescas e da Aquicultura",
};
export function nomeFundo(sigla: string, nome: string): string {
  return NOMES_FUNDOS[sigla] ?? nome;
}
