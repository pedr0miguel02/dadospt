/** As redes de transportes guardadas pelo pipeline (data/transportes), lidas na compilação. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { pastaDados } from "./dados";
import type {
  LinhaCarris, LugarConhecido, MapaBase, MapaCarris, MunicipioCarris, Percurso, RedeGtfsMapa, RedeInfo, Regiao, ResumoCarris, ResumoRegiao, TracadosCarris,
} from "./transportesTipos";

export interface RedeCarris {
  fonte: string;
  pagina: string;
  dados: string;
  licenca: string;
  versao: string;
  dia_referencia: string | null;
  caixa: [number, number, number, number];
  passo: number;
  paragens: { ids: string[]; xy: number[]; m: number[]; nomes: string[]; linhas: number[] };
  municipios: MunicipioCarris[];
  linhas: LinhaCarris[];
  atualizado: string;
  verificado: string;
}

interface RedeGtfs {
  rede: string;
  nome: string;
  operador: string;
  regiao: Regiao;
  modo: "metro" | "autocarro";
  versao: string;
  dia_referencia: string | null;
  valido_de: string | null;
  valido_ate: string | null;
  caixa: [number, number, number, number];
  passo: number;
  paragens: { ids: string[]; xy: number[]; nomes: string[]; linhas: number[] };
  linhas: LinhaCarris[];
  tracados: Record<string, { t: string[]; p: number[] }>;
  pagina: string;
  dados: string;
  gtfs: string;
  licenca: string;
  licenca_url: string;
  atualizado: string;
  verificado: string;
}

/** As redes de cada região: a de autocarros (a das listas) e a de metro. */
export const REDES_REGIAO: Record<Regiao, { nome: string; autocarros: string; metro: string }> = {
  lisboa: { nome: "Lisboa", autocarros: "carris-metropolitana", metro: "metro-lisboa" },
  porto: { nome: "Porto", autocarros: "stcp", metro: "metro-porto" },
};

const ler = <T,>(nome: string): T | null => {
  const f = path.join(pastaDados(), "transportes", nome);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as T) : null;
};

let cache: RedeCarris | null | undefined;

export function redeCarris(): RedeCarris | null {
  if (cache === undefined) cache = ler<RedeCarris>("carris-metropolitana.json");
  return cache;
}

export function mapaCarris(): MapaCarris | null {
  const r = redeCarris();
  if (!r) return null;
  return { caixa: r.caixa, passo: r.passo, xy: r.paragens.xy, m: r.paragens.m, nLinhas: r.paragens.linhas, municipios: r.municipios, linhas: r.linhas };
}

export function tracadosCarris(): TracadosCarris {
  return { linhas: ler<TracadosCarris>("carris-metropolitana-tracados.json")?.linhas ?? {} };
}

export function nomesParagensCarris(): string[] {
  return redeCarris()?.paragens.nomes ?? [];
}

const cacheGtfs = new Map<string, RedeGtfs | null>();
function redeGtfs(chave: string): RedeGtfs | null {
  if (!cacheGtfs.has(chave)) cacheGtfs.set(chave, ler<RedeGtfs>(`${chave}.json`));
  return cacheGtfs.get(chave) ?? null;
}

/** Uma rede pequena para o mapa (paragens, nomes, linhas e traçados num só pedido). */
export function redeGtfsMapa(chave: string): RedeGtfsMapa | null {
  const r = redeGtfs(chave);
  if (!r) return null;
  return { caixa: r.caixa, passo: r.passo, xy: r.paragens.xy, nomes: r.paragens.nomes, nLinhas: r.paragens.linhas, linhas: r.linhas, tracados: r.tracados };
}

export function mapaBase(regiao: Regiao): MapaBase | null {
  const m = ler<MapaBase & Record<string, unknown>>(`mapa-${regiao}.json`);
  if (!m) return null;
  return { caixa: m.caixa, passo: m.passo, terra: m.terra, limites: m.limites, municipios: m.municipios, freguesias: m.freguesias };
}

/** Os lugares conhecidos de uma região (estádios, museus, hospitais, estações…), do Wikidata. */
export function lugaresConhecidos(regiao: Regiao): { lugares: LugarConhecido[] } {
  return { lugares: ler<{ lugares: LugarConhecido[] }>(`lugares-${regiao}.json`)?.lugares ?? [] };
}

export function percursosRede(chave: string): { percursos: Percurso[] } {
  return { percursos: ler<{ percursos: Percurso[] }>(`${chave}-percursos.json`)?.percursos ?? [] };
}

const pt = (a: string, b: string) => a.localeCompare(b, "pt-PT", { numeric: true });

function hojeEmLisboa(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function infoRede(chave: string): RedeInfo | null {
  if (chave === "carris-metropolitana") {
    const r = redeCarris();
    if (!r) return null;
    return {
      chave, nome: "Carris Metropolitana", operador: "Carris Metropolitana (TML, Transportes Metropolitanos de Lisboa)", modo: "autocarro",
      pagina: r.pagina, dados: r.dados, licenca: r.licenca, licencaUrl: "https://creativecommons.org/licenses/by/4.0/deed.pt",
      linhas: r.linhas.length, paragens: r.paragens.ids.length, viagens: r.linhas.reduce((s, l) => s + l[4], 0),
      diaReferencia: r.dia_referencia, validoAte: null, caducado: !!r.dia_referencia && r.dia_referencia < hojeEmLisboa(),
      verificado: r.verificado, versao: r.versao,
    };
  }
  const r = redeGtfs(chave);
  if (!r) return null;
  return {
    chave, nome: r.nome, operador: r.operador, modo: r.modo, pagina: r.pagina, dados: r.dados, licenca: r.licenca, licencaUrl: r.licenca_url,
    linhas: r.linhas.length, paragens: r.paragens.ids.length, viagens: r.linhas.reduce((s, l) => s + l[4], 0),
    diaReferencia: r.dia_referencia, validoAte: r.valido_ate, caducado: !!r.dia_referencia && r.dia_referencia < hojeEmLisboa(),
    verificado: r.verificado, versao: r.versao,
  };
}

/** Os números e as listas de uma região (contagens e ordenações do que os planos publicam). */
export function resumoRegiao(regiao: Regiao): ResumoRegiao | null {
  const { nome, autocarros, metro } = REDES_REGIAO[regiao];
  const redes = [infoRede(autocarros), infoRede(metro)].filter((r): r is RedeInfo => !!r);
  if (!redes.length) return null;
  let linhas: LinhaCarris[] = [], nomes: string[] = [], nLinhas: number[] = [], onde: (i: number) => string = () => "";
  let porMunicipio: ResumoRegiao["porMunicipio"] = [];
  if (autocarros === "carris-metropolitana") {
    const r = redeCarris();
    if (r) {
      linhas = r.linhas; nomes = r.paragens.nomes; nLinhas = r.paragens.linhas;
      onde = (i) => r.municipios[r.paragens.m[i]]?.[1] ?? "";
      porMunicipio = r.municipios
        .map(([codigo, nomeM, paragens, l], i) => ({ codigo, nome: nomeM, paragens, linhas: l, i }))
        .filter((m) => m.paragens >= 50)
        .sort((a, b) => b.paragens - a.paragens || pt(a.nome, b.nome));
    }
  } else {
    const r = redeGtfs(autocarros);
    if (r) { linhas = r.linhas; nomes = r.paragens.nomes; nLinhas = r.paragens.linhas; }
  }
  const ordemParagens = [...nomes.keys()].filter((i) => nomes[i]).sort((a, b) => nLinhas[b] - nLinhas[a] || pt(nomes[a], nomes[b]));
  // Uma paragem por nome (as dos dois lados da rua têm o mesmo)
  const vistas = new Set<string>();
  const paragensMaisLinhas: ResumoRegiao["paragensMaisLinhas"] = [];
  for (const i of ordemParagens) {
    if (vistas.has(nomes[i])) continue;
    vistas.add(nomes[i]);
    paragensMaisLinhas.push({ nome: nomes[i], onde: onde(i), linhas: nLinhas[i], i });
    if (paragensMaisLinhas.length === 10) break;
  }
  return {
    regiao, nome, redes, autocarros,
    maisParagens: [...linhas].sort((a, b) => b[5] - a[5] || pt(a[0], b[0])).slice(0, 10),
    maisCompridas: [...linhas].sort((a, b) => b[3] - a[3] || pt(a[0], b[0])).slice(0, 10),
    paragensMaisLinhas,
    porMunicipio,
    metro: redeGtfs(metro)?.linhas ?? [],
  };
}

/** O resumo da Carris Metropolitana (mantido para a página antiga e para quem o use). */
export function resumoCarris(): ResumoCarris | null {
  const r = redeCarris();
  if (!r) return null;
  const n = r.paragens.ids.length;
  const ordemParagens = [...Array(n).keys()].sort((a, b) => r.paragens.linhas[b] - r.paragens.linhas[a] || pt(r.paragens.nomes[a], r.paragens.nomes[b]));
  return {
    linhas: r.linhas.length,
    paragens: n,
    municipios: r.municipios.filter(([, , paragens]) => paragens >= 50).length,
    viagens: r.linhas.reduce((s, l) => s + l[4], 0),
    diaReferencia: r.dia_referencia,
    maisViagens: [...r.linhas].sort((a, b) => b[4] - a[4] || pt(a[0], b[0])).slice(0, 10),
    maisCompridas: [...r.linhas].sort((a, b) => b[3] - a[3] || pt(a[0], b[0])).slice(0, 10),
    paragensMaisLinhas: ordemParagens.slice(0, 10).map((i) => ({ nome: r.paragens.nomes[i], municipio: r.municipios[r.paragens.m[i]]?.[1] ?? "", linhas: r.paragens.linhas[i], i })),
    porMunicipio: r.municipios
      .map(([codigo, nome, paragens, linhas], i) => ({ codigo, nome, paragens, linhas, i }))
      .filter((m) => m.paragens >= 50)
      .sort((a, b) => b.paragens - a.paragens || pt(a.nome, b.nome)),
  };
}
