/** A rede da Carris Metropolitana guardada pelo pipeline (data/transportes), lida na compilação. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { pastaDados } from "./dados";
import type { LinhaCarris, MapaCarris, MunicipioCarris, ResumoCarris, TracadosCarris } from "./transportesTipos";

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

let cache: RedeCarris | null | undefined;

export function redeCarris(): RedeCarris | null {
  if (cache === undefined) {
    const f = path.join(pastaDados(), "transportes", "carris-metropolitana.json");
    cache = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as RedeCarris) : null;
  }
  return cache;
}

export function mapaCarris(): MapaCarris | null {
  const r = redeCarris();
  if (!r) return null;
  return { caixa: r.caixa, passo: r.passo, xy: r.paragens.xy, m: r.paragens.m, nLinhas: r.paragens.linhas, municipios: r.municipios, linhas: r.linhas };
}

export function tracadosCarris(): TracadosCarris {
  const f = path.join(pastaDados(), "transportes", "carris-metropolitana-tracados.json");
  return existsSync(f) ? { linhas: (JSON.parse(readFileSync(f, "utf-8")) as TracadosCarris).linhas } : { linhas: {} };
}

const pt = (a: string, b: string) => a.localeCompare(b, "pt-PT", { numeric: true });

/** Os números e as listas da página (contagens e ordenações do que o GTFS publica). */
export function resumoCarris(): ResumoCarris | null {
  const r = redeCarris();
  if (!r) return null;
  const n = r.paragens.ids.length;
  const ordemParagens = [...Array(n).keys()].sort((a, b) => r.paragens.linhas[b] - r.paragens.linhas[a] || pt(r.paragens.nomes[a], r.paragens.nomes[b]));
  const naAml = r.municipios.filter(([, , paragens]) => paragens >= 50).length;
  return {
    linhas: r.linhas.length,
    paragens: n,
    municipios: naAml,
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

export function nomesParagensCarris(): string[] {
  return redeCarris()?.paragens.nomes ?? [];
}
