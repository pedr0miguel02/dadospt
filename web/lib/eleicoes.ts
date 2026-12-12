/**
 * Resultados eleitorais (data/eleicoes, gerados por `python -m pipeline eleicoes`): uma só fonte, o
 * MAI, pela página de resultados eleitorais da sua Secretaria-Geral (os sítios de resultados desde 1999
 * e, antes, as folhas de cálculo e ficheiros da mesma página). São os resultados do escrutínio
 * provisório, desde 1975. Legislativas, presidenciais e europeias por distrito e por concelho;
 * autárquicas por concelho (Câmara e Assembleia Municipal); freguesias à parte.
 */
import "server-only";

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { ganhos, rotuloEleicao, type GanhoPartido, type Resultado } from "./eleicoesCalc";

const PASTA = path.join(process.cwd(), "..", "data", "eleicoes");

export interface Fonte { entidade: string; pagina: string }

export type TipoNacional = "legislativas" | "presidenciais" | "europeias";
export type TipoEleicao = TipoNacional | "autarquicas";
export const TIPOS: TipoEleicao[] = ["legislativas", "presidenciais", "europeias", "autarquicas"];

export interface EleicaoNacional {
  id: string;
  data: string;
  pagina: string;
  /** País (com o estrangeiro, quando o sítio o tem). */
  total: Resultado;
  territorio_nacional?: Resultado;
  estrangeiro?: Resultado;
  /** 01 a 18, 20 (Açores), 30 (Madeira). */
  distritos: Record<string, Resultado>;
  /** Legislativas: círculos da Europa (EU) e de Fora da Europa (FE). */
  circulos_fora?: Record<string, Resultado>;
  /** Estrangeiro por país (código ISO; XEU, XAF, XAM, XAS, XAA: os restantes países de um continente). */
  paises?: Record<string, Resultado>;
  concelhos: Record<string, Resultado>;
}

export type EleicaoNacionalLeve = Omit<EleicaoNacional, "concelhos">;

export interface EleicaoAutarquica {
  id: string;
  data: string;
  pagina: string;
  orgaos: { CM: { total?: Resultado; concelhos: Record<string, Resultado> }; AM: { total?: Resultado; concelhos: Record<string, Resultado> } };
}

function ler<T>(nome: string): T | null {
  const c = path.join(PASTA, `${nome}.json`);
  return existsSync(c) ? (JSON.parse(readFileSync(c, "utf-8")) as T) : null;
}

const FONTE: Fonte = { entidade: "Ministério da Administração Interna", pagina: "https://www.sg.mai.gov.pt/pt/AdministracaoEleitoral/Resultadoseleitorais/Pages/default.aspx" };
const cache = new Map<string, unknown>();

export function nacionais(tipo: TipoNacional): { fonte: Fonte; eleicoes: EleicaoNacional[] } {
  if (!cache.has(tipo)) {
    const f = ler<{ fonte: Fonte; eleicoes: EleicaoNacional[] }>(tipo);
    cache.set(tipo, { fonte: f?.fonte ?? FONTE, eleicoes: f?.eleicoes ?? [] });
  }
  return cache.get(tipo) as { fonte: Fonte; eleicoes: EleicaoNacional[] };
}

export function leve(e: EleicaoNacional): EleicaoNacionalLeve {
  const { concelhos: _c, ...resto } = e;
  return resto;
}

export function autarquicas(): { fonte: Fonte; eleicoes: EleicaoAutarquica[] } {
  if (!cache.has("autarquicas")) {
    const f = ler<{ fonte: Fonte; eleicoes: EleicaoAutarquica[] }>("autarquicas");
    cache.set("autarquicas", { fonte: f?.fonte ?? FONTE, eleicoes: f?.eleicoes ?? [] });
  }
  return cache.get("autarquicas") as { fonte: Fonte; eleicoes: EleicaoAutarquica[] };
}

export interface EleicaoRegional {
  id: string;
  regiao: "madeira" | "acores";
  data: string;
  pagina: string;
  total: Resultado;
  /** Açores: um círculo por ilha (41 a 49) e o de compensação (CP). */
  circulos?: Record<string, Resultado>;
  concelhos: Record<string, Resultado>;
}

export function regionais(): { fonte: Fonte; eleicoes: EleicaoRegional[] } {
  if (!cache.has("regionais")) {
    const f = ler<{ fonte: Fonte; eleicoes: EleicaoRegional[] }>("regionais");
    cache.set("regionais", { fonte: f?.fonte ?? FONTE, eleicoes: f?.eleicoes ?? [] });
  }
  return cache.get("regionais") as { fonte: Fonte; eleicoes: EleicaoRegional[] };
}

export { rotuloEleicao };

/** Resumo nacional de umas autárquicas (contas do Lusómetro sobre os resultados de cada concelho). */
export interface ResumoAutarquicas {
  id: string;
  camaras: GanhoPartido[];
}

export function resumoAutarquicas(e: EleicaoAutarquica): ResumoAutarquicas {
  return { id: e.id, camaras: ganhos(Object.values(e.orgaos.CM.concelhos)) };
}

/** A Câmara Municipal de um concelho em cada eleição, da mais antiga para a mais recente. */
export function historicoCamara(codigo: string): { id: string; data: string; pagina: string; resultado: Resultado }[] {
  return autarquicas().eleicoes
    .filter((e) => e.orgaos.CM.concelhos[codigo]?.votos)
    .map((e) => ({ id: e.id, data: e.data, pagina: e.pagina, resultado: e.orgaos.CM.concelhos[codigo] }));
}


// --- Freguesias: data/eleicoes/freguesias/<tipo>/<id>/<distrito>.json ----------------

const PASTA_FREG = path.join(PASTA, "freguesias");

/** As eleições com resultados por freguesia e os distritos de cada uma. */
export function freguesiasDisponiveis(): { tipo: string; id: string; distritos: string[] }[] {
  if (!existsSync(PASTA_FREG)) return [];
  const out: { tipo: string; id: string; distritos: string[] }[] = [];
  for (const tipo of readdirSync(PASTA_FREG)) {
    for (const id of readdirSync(path.join(PASTA_FREG, tipo))) {
      const distritos = readdirSync(path.join(PASTA_FREG, tipo, id)).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
      if (distritos.length) out.push({ tipo, id, distritos });
    }
  }
  return out;
}

export function idsComFreguesias(tipo: string): string[] {
  return freguesiasDisponiveis().filter((x) => x.tipo === tipo).map((x) => x.id);
}

export function freguesias(tipo: string, id: string, distrito: string): unknown | null {
  const c = path.join(PASTA_FREG, tipo, id, `${distrito}.json`);
  return /^[a-z]+$/.test(tipo) && /^[\w-]+$/.test(id) && /^\d\d$/.test(distrito) && existsSync(c) ? JSON.parse(readFileSync(c, "utf-8")) : null;
}
