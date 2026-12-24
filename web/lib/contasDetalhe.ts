/**
 * A classificação económica completa das contas das câmaras (DGAL, contas de gerência): para a árvore de
 * decomposição da receita e da despesa. data/autarquias/contas_receita.json e contas_despesa.json têm, por município, o valor de
 * cada rubrica em cada ano; daqui saem os ficheiros de cada câmara e o de todas juntas (a soma simples
 * das câmaras, rubrica a rubrica).
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { ContasDetalhe } from "./contasCamaras";

export type { ContasDetalhe };

type Valores = Record<string, (number | null)[]>;
interface Detalhe {
  anos: string[];
  nomes: { r: Record<string, string>; d: Record<string, string> };
  camaras: Record<string, { r: Valores; d: Valores }>;
  url: string;
}

interface Ficheiro { anos: string[]; nomes: Record<string, string>; camaras: Record<string, Valores>; url: string }

let cache: Detalhe | null | undefined;
function detalhe(): Detalhe | null {
  if (cache === undefined) {
    const ler = (nome: string): Ficheiro | null => {
      const f = path.join(process.cwd(), "..", "data", "autarquias", nome);
      return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as Ficheiro) : null;
    };
    const r = ler("contas_receita.json");
    const d = ler("contas_despesa.json");
    cache = r && d && r.anos.join() === d.anos.join()
      ? {
          anos: r.anos,
          nomes: { r: r.nomes, d: d.nomes },
          camaras: Object.fromEntries(Object.keys(r.camaras).filter((c) => d.camaras[c]).map((c) => [c, { r: r.camaras[c], d: d.camaras[c] }])),
          url: r.url,
        }
      : null;
  }
  return cache;
}

export function codigosComDetalhe(): string[] {
  return Object.keys(detalhe()?.camaras ?? {});
}

const nomesDe = (d: Detalhe, r: Valores, lado: "r" | "d") => Object.fromEntries(Object.keys(r).map((k) => [k, d.nomes[lado][k] ?? k]));

export function detalheDaCamara(codigo: string): ContasDetalhe | null {
  const d = detalhe();
  const c = d?.camaras[codigo];
  if (!d || !c) return null;
  return { anos: d.anos, r: c.r, d: c.d, nomes: { r: nomesDe(d, c.r, "r"), d: nomesDe(d, c.d, "d") } };
}

/** Todas as câmaras: em cada rubrica e em cada ano, a soma dos valores publicados. */
export function detalheDeTodas(): ContasDetalhe | null {
  const d = detalhe();
  if (!d) return null;
  const soma = (lado: "r" | "d"): Valores => {
    const res: Valores = {};
    for (const c of Object.values(d.camaras)) {
      for (const [k, vs] of Object.entries(c[lado])) {
        const alvo = (res[k] ??= d.anos.map(() => null));
        vs.forEach((v, i) => { if (v !== null) alvo[i] = (alvo[i] ?? 0) + v; });
      }
    }
    return Object.fromEntries(Object.entries(res).sort(([a], [b]) => a.localeCompare(b)));
  };
  const r = soma("r");
  const s = soma("d");
  const camaras = d.anos.map((_, i) => Object.values(d.camaras).filter((c) => Object.values(c.r).some((vs) => vs[i] !== null)).length);
  return { anos: d.anos, r, d: s, nomes: { r: nomesDe(d, r, "r"), d: nomesDe(d, s, "d") }, camaras };
}
