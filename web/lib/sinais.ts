/** Os sinais de alerta das entidades públicas (data/contratos/sinais.json) e quem presidia a cada câmara. Só na compilação. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { contratosDoConcelho } from "./contratos";
import { historicoCamara } from "./eleicoes";
import { candidaturas } from "./eleicoesCalc";
import { codigoDaCamara, indiceDosConcelhos } from "./locaisBase";
import { fichasEntidades } from "./lupa";
import type { Governo } from "./lupaTipos";
import { frase } from "./recentes";
import type { Grupos, LinhaSinais, SinaisFicha } from "./sinaisTipos";
import { concelhos } from "./territorio";

interface Ficheiro { de: string; ate: string; grupos: Grupos; e: Record<string, SinaisFicha> }
let cache: Ficheiro | null | undefined;
export function dadosSinais(): Ficheiro | null {
  if (cache !== undefined) return cache;
  const f = path.join(process.cwd(), "..", "data", "contratos", "sinais.json");
  const d = existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as Ficheiro) : null;
  for (const x of Object.values(d?.e ?? {})) x.a = x.a?.map(([id, dia, de, para, objeto, motivo]) => [id, dia, de, para, frase(objeto), motivo]);
  return (cache = d);
}

/** «Onde aparece cada sinal»: todas as entidades com algum sinal calculado. */
export function linhasSinais(): LinhaSinais[] {
  const nomes = fichasEntidades();
  return Object.entries(dadosSinais()?.e ?? {}).filter(([k, x]) => nomes[k] && Object.values(x.s).some((v) => v[0] > 0)).map(([k, x]) => [k, nomes[k].n, x.g, x.s]);
}
/** Quantas ficam assinaladas em cada sinal. */
export function assinaladas(): Record<string, number> {
  const r: Record<string, number> = {};
  for (const x of Object.values(dadosSinais()?.e ?? {})) for (const [s, v] of Object.entries(x.s)) r[s] = (r[s] ?? 0) + v[4];
  return r;
}

const PRIMEIRO_ANO = 2012;
let governos: Map<string, Governo> | undefined;
/**
 * NIF do município → os contratos de cada ano desde 2012 e a lista que venceu cada eleição para a câmara. O presidente é o primeiro
 * candidato da lista mais votada (Lei n.º 169/99, artigo 57.º). Não inclui eleições intercalares.
 */
export async function governoDasCamaras(): Promise<Map<string, Governo>> {
  if (governos) return governos;
  const lista = await concelhos(), chaves = indiceDosConcelhos(lista), m = new Map<string, Governo>();
  for (const [k, f] of Object.entries(fichasEntidades())) {
    const codigo = codigoDaCamara(k, f.n, chaves), c = codigo && lista.find((x) => x.codigo === codigo);
    if (!c) continue;
    const eleicoes = historicoCamara(c.codigo).sort((a, b) => (a.data < b.data ? -1 : 1));
    const primeira = eleicoes.findLastIndex((e) => e.data < `${PRIMEIRO_ANO}-01-01`);
    const contratos = contratosDoConcelho(c).filter((x) => x.ano >= PRIMEIRO_ANO);
    m.set(k, {
      ate: contratos.at(-1)?.ate,
      a: contratos.map((x) => [x.ano, x.n, Math.round(x.valor), Math.round(x.ajuste_valor)]),
      p: eleicoes.slice(Math.max(primeira, 0)).map((e) => { const v = candidaturas(e.resultado)[0]; return [e.data, v.sigla, v.nome, v.partidos[0].claro, v.partidos[0].escuro]; }),
    });
  }
  return (governos = m);
}
