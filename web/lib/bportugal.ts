/**
 * Indicadores do Banco de Portugal sem página própria no site (/indicadores/bportugal?c=<série>).
 *
 * A lista está em catalogo/bportugal-indicadores.json (servida em /dados/bportugal-catalogo.json);
 * as cópias dos valores, feitas pelo pipeline (python -m pipeline bportugal), em
 * /dados/bportugal/<série>.json, já com os períodos no formato do site. A página mostra a cópia
 * logo que abre; as séries levam o endereço da série no BPstat (fonte.urlValor), e o gráfico e o
 * destaque confirmam no BPstat se já há valores mais recentes (ver lib/vivo.ts, doBPstat).
 */
import type { Frequencia, Polaridade, Ponto, SerieCliente } from "./tipos";

export interface IndicadorBP {
  /** O que o indicador mede, em linguagem simples (subtítulo da página). */
  explicacao?: string;
  nome: string;
  tema: string;
  assunto: string;
  polaridade?: Polaridade;
  grupo?: string;
  rotulo_grupo?: string;
  unidade?: string;
  casas?: number;
}

export interface CatalogoBP {
  grupos: Record<string, { nome: string; escolha: string; membros: string[] }>;
  indicadores: Record<string, IndicadorBP>;
  unidades?: Record<string, string>;
}

export interface CopiaBP {
  serie: string;
  titulo: string;
  descricao: string;
  freq: Frequencia;
  unidade?: string;
  periodicidade?: string;
  metrica?: string;
  entidade?: string;
  /** Última atualização da série no BPstat (ISO). */
  atualizado: string;
  /** Quando a cópia foi feita (ISO). */
  lido?: string;
  /** Endereço público da série na fonte (outras fontes). */
  url?: string;
  /** [período, valor, sinais: "p" provisório, "b" quebra de série] */
  pontos: [string, number, string][];
}

export const urlIndicadorBP = (serie: string) => `/indicadores/bportugal?c=${encodeURIComponent(serie)}`;
export const urlNoBPstat = (serie: string) => `https://bpstat.bportugal.pt/serie/${serie}`;

/**
 * As fontes destas páginas: o Banco de Portugal (séries do BPstat, confirmadas no BPstat quando a
 * página abre) e as outras fontes (BCE, Comissão Europeia, SNS, OCDE, Banco Mundial; catálogo em
 * catalogo/fontes-indicadores.json, só com as cópias, atualizadas em cada recolha).
 */
export type FonteSeries = "bportugal" | "fontes";
export const CONFIG: Record<FonteSeries, {
  catalogo: string;
  pasta: string;
  pagina: (c: string) => string;
  /** Endereço da série na fonte. */
  naFonte: (c: string, copia?: CopiaBP | null) => string;
  /** Endereço para os valores em tempo real (ver lib/vivo.ts), ou null. */
  aoVivo: (c: string) => string | null;
  entidade: (copia?: CopiaBP | null) => string;
}> = {
  bportugal: {
    catalogo: "/dados/bportugal-catalogo.json", pasta: "/dados/bportugal", pagina: urlIndicadorBP,
    naFonte: urlNoBPstat, aoVivo: urlNoBPstat, entidade: () => "Banco de Portugal",
  },
  fontes: {
    catalogo: "/dados/fontes-catalogo.json", pasta: "/dados/fontes", pagina: (c) => `/indicadores/fonte?c=${encodeURIComponent(c)}`,
    naFonte: (_c, copia) => copia?.url ?? "", aoVivo: () => null, entidade: (copia) => copia?.entidade ?? "",
  },
};

const catalogos = new Map<FonteSeries, Promise<CatalogoBP>>();
export function carregarCatalogoBP(fonte: FonteSeries = "bportugal"): Promise<CatalogoBP> {
  let p = catalogos.get(fonte);
  if (!p) {
    p = fetch(CONFIG[fonte].catalogo).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<CatalogoBP>;
    });
    p.catch(() => catalogos.delete(fonte));
    catalogos.set(fonte, p);
  }
  return p;
}

const copias = new Map<string, Promise<CopiaBP | null>>();
export function lerCopiaBP(serie: string, fonte: FonteSeries = "bportugal"): Promise<CopiaBP | null> {
  const k = `${fonte}/${serie}`;
  let p = copias.get(k);
  if (!p) {
    p = fetch(`${CONFIG[fonte].pasta}/${encodeURIComponent(serie)}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<CopiaBP>) : null))
      .catch(() => null);
    copias.set(k, p);
  }
  return p;
}

/** Unidade no site: a do catálogo ou a do BPstat ("Milhões de euros" → "milhões de euros"). */
export function unidadeBP(c: CopiaBP, ind: IndicadorBP, cat: CatalogoBP): string {
  if (ind.unidade !== undefined) return ind.unidade;
  const u = c.unidade ?? "";
  return cat.unidades?.[u] ?? u.charAt(0).toLowerCase() + u.slice(1);
}

/** Série para os gráficos e as listas, com o endereço do BPstat para os valores em tempo real. */
export function serieBP(c: CopiaBP, ind: IndicadorBP, cat: CatalogoBP, nome = ind.nome, rotulo = ind.nome, fonte: FonteSeries = "bportugal"): SerieCliente {
  const unidade = unidadeBP(c, ind, cat);
  let casas = ind.casas;
  if (casas === undefined) {
    let max = 0;
    for (const [, v] of c.pontos) max = Math.max(max, (String(v).split(".")[1] ?? "").length);
    casas = Math.min(2, max);
    if (unidade === "%" && casas === 0) casas = 1;
  }
  const pontos: Ponto[] = c.pontos.map(([p, v, s]) => [p, v, s.includes("p") ? 1 : 0]);
  const acumulado = /acumulados desde o início do ano/i.test(c.metrica ?? "");
  return {
    id: `${fonte === "bportugal" ? "bp" : "fonte"}.${c.serie}`,
    nome,
    rotulo,
    rotuloCategoria: null,
    unidade,
    casas,
    // Percentagens comparam-se pela diferença (pontos); os outros valores, em %
    tipo: unidade.startsWith("%") ? "taxa" : /^índice/.test(unidade) ? "indice" : "nivel",
    freq: c.freq,
    agregacao: null,
    frequencias: {},
    ajustada: false,
    // Mensais e trimestrais (sem ajustamento sazonal) e acumulados no ano: face ao mesmo período do ano anterior
    comparacao: acumulado || ((c.freq === "mensal" || c.freq === "trimestral") && !unidade.startsWith("%")) ? "ano_anterior" : "periodo_anterior",
    polaridade: ind.polaridade ?? "neutra",
    alvo: null,
    referencia: null,
    fonte: fonte === "bportugal"
      ? { entidade: "Banco de Portugal", url: urlNoBPstat(c.serie), citacao: `Banco de Portugal, BPstat, ${c.titulo} (série ${c.serie})`, urlValor: urlNoBPstat(c.serie) }
      : { entidade: c.entidade ?? "", url: c.url ?? null, citacao: `${c.entidade}, ${c.titulo}`, urlValor: null },
    pontos,
    estimados: [],
    quebras: c.pontos.filter((p) => p[2].includes("b")).map((p) => p[0]),
    deTaxa: false,
    avaliarQuebra: false,
  };
}

/** Os indicadores de um grupo, pela ordem do catálogo. */
export function doGrupoBP(cat: CatalogoBP, grupo: string | undefined): [string, IndicadorBP][] {
  if (!grupo || !cat.grupos[grupo]) return [];
  return cat.grupos[grupo].membros.filter((s) => cat.indicadores[s]).map((s) => [s, cat.indicadores[s]]);
}

export function nomeNaListaBP(cat: CatalogoBP, ind: IndicadorBP): string {
  return ind.grupo ? cat.grupos[ind.grupo]?.nome ?? ind.nome : ind.nome;
}

/** Um por grupo (o primeiro dos membros) e os que não têm grupo. */
export function indicadoresNasListasBP(cat: CatalogoBP): [string, IndicadorBP][] {
  const vistos = new Set<string>();
  const r: [string, IndicadorBP][] = [];
  for (const [s, i] of Object.entries(cat.indicadores)) {
    if (i.grupo) {
      if (vistos.has(i.grupo)) continue;
      vistos.add(i.grupo);
      const primeiro = doGrupoBP(cat, i.grupo)[0];
      if (primeiro) r.push(primeiro);
    } else r.push([s, i]);
  }
  return r;
}

/** Entra no site: pelo menos 5 valores e o último recente (anuais: dos últimos 3 anos; os outros: do último ano). */
export function entraNoSiteBP(c: CopiaBP, hoje = new Date()): boolean {
  if (c.pontos.length < 5) return false;
  const ano = Number(c.pontos[c.pontos.length - 1][0].slice(0, 4));
  return ano >= hoje.getUTCFullYear() - (c.freq === "anual" ? 3 : 1);
}

/** Resumo para as listas: a série guardada (só a cópia). */
export async function resumoBP(serie: string, fonte: FonteSeries = "bportugal"): Promise<SerieCliente | null> {
  const cat = await carregarCatalogoBP(fonte);
  const ind = cat.indicadores[serie];
  if (!ind) return null;
  const c = await lerCopiaBP(serie, fonte);
  if (!c || !c.pontos.length) return null;
  return serieBP(c, ind, cat, nomeNaListaBP(cat, ind), nomeNaListaBP(cat, ind), fonte);
}
