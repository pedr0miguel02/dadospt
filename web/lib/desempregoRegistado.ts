/**
 * O desemprego registado no IEFP por concelho (data/autarquias/desemprego-registado.json, gravado por
 * pipeline/pipeline/desemprego_registado.py): o retrato do último mês de cada concelho do continente.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { pastaDados } from "./dados";
import type { DadosDesemprego, DetalheDesemprego, Parte } from "./desempregoRegistadoTipos";
import { concelhos as listaConcelhos, DISTRITOS } from "./territorio";

interface Bruto {
  fonte: string;
  pagina: string;
  rotulos: Record<Parte, string[]>;
  meses: string[];
  concelhos: Record<string, { t: (number | null)[]; n: (number | null)[] }>;
  pais: Record<string, { portugal: number; continente: number; acores: number; madeira: number }>;
  continente: Record<string, Record<Parte, number[]>>;
  mes_detalhe: string;
  detalhe: Record<string, Record<Parte, number[]>>;
}

const soma = (xs: number[]) => xs.reduce((s, x) => s + x, 0);

function detalhe(partes: Record<Parte, number[]>): DetalheDesemprego {
  return { total: soma(partes.sexo), novos: soma(partes.novos), colocacoes: partes.colocacoes[0] ?? 0, partes };
}

let cache: DadosDesemprego | null | undefined;
export async function dadosDesempregoRegistado(): Promise<DadosDesemprego | null> {
  if (cache !== undefined) return cache;
  const f = path.join(pastaDados(), "autarquias", "desemprego-registado.json");
  if (!existsSync(f)) return (cache = null);
  const b = JSON.parse(readFileSync(f, "utf-8")) as Bruto;
  const mes = b.mes_detalhe;
  const k = b.meses.indexOf(mes);
  const kAntes = b.meses.indexOf(`${Number(mes.slice(0, 4)) - 1}${mes.slice(4)}`);
  const todos = await listaConcelhos();
  const doContinente = todos.filter((c) => b.detalhe[c.codigo]);
  cache = {
    mes,
    rotulos: b.rotulos,
    continente: detalhe(b.continente[mes]),
    detalhe: Object.fromEntries(Object.entries(b.detalhe).map(([c, p]) => [c, detalhe(p)])),
    pais: b.pais[mes],
    serieContinente: b.meses.filter((m) => b.pais[m]).map((m) => [m, b.pais[m].continente]),
    variacoes: kAntes < 0 ? [] : Object.entries(b.concelhos)
      .filter(([, s]) => s.t[k] !== null && s.t[kAntes] !== null)
      .map(([codigo, s]) => ({ codigo, agora: s.t[k] as number, antes: s.t[kAntes] as number })),
    concelhos: doContinente.map((c) => ({ codigo: c.codigo, nome: c.nome, distrito: c.distrito })),
    distritos: DISTRITOS.filter((d) => doContinente.some((c) => c.distrito === d.codigo)).map((d) => ({ codigo: d.codigo, nome: d.nome })),
    fonte: b.fonte,
    url: b.pagina,
  };
  return cache;
}
