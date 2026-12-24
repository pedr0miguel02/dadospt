/** Apoios públicos (Inspeção-Geral de Finanças) e benefícios fiscais (Autoridade Tributária): data/temas/, ver pipeline/subvencoes.py e beneficios_fiscais.py. */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { AnoApoios, DadosBeneficios, LinhaLista, ListaDinheiro, ResumoAno } from "./dinheiroTipos";
import { nomeEntidade } from "./nomeEntidade";

const PASTA = path.join(process.cwd(), "..", "data", "temas");
const ler = <T,>(f: string): T | null => { const c = path.join(PASTA, f); return existsSync(c) ? (JSON.parse(readFileSync(c, "utf-8")) as T) : null; };

type Quem = [string, number][];
interface AnoBruto {
  url: string; total: number; n: number; garantias: [number, number];
  beneficiarios: Record<string, number>; natureza: Record<string, number>; tipos: Record<string, number>;
  dadores: [string, number, number, string, Quem][]; camaras: [string, number, number, Quem][];
  recebe: [string, number, number, Quem][]; maiores: [string, number, string, string, string][]; concentracao: number[];
}
interface Bruto { anos: Record<string, AnoBruto>; pagina: string; atualizado: string }

let apoios: Bruto | null | undefined;
const bruto = () => (apoios === undefined ? (apoios = ler<Bruto>("subvencoes.json")) : apoios);

export function anosApoios(): { anos: ResumoAno[]; pagina: string; atualizado: string } | null {
  const d = bruto();
  if (!d) return null;
  return {
    anos: Object.entries(d.anos).map(([ano, x]) => ({ ano, total: x.total, n: x.n, tipos: x.tipos, garantias: x.garantias[0], beneficiarios: Object.values(x.beneficiarios).reduce((s, v) => s + v, 0) })),
    pagina: d.pagina, atualizado: d.atualizado,
  };
}

export function apoiosDoAno(ano: string): AnoApoios | null {
  const x = bruto()?.anos[ano];
  if (!x) return null;
  const quem = (q: Quem) => q.map(([n, v]) => ({ nome: nomeEntidade(n), valor: v }));
  return {
    ano, total: x.total, n: x.n, coletivas: x.beneficiarios.c ?? 0, concentracao: x.concentracao, natureza: x.natureza,
    dadores: x.dadores.slice(0, 45).map(([n, v, q, t, r]) => ({ nome: nomeEntidade(n), valor: v, n: q, tipo: t, recebe: quem(r) })),
    recebe: x.recebe.slice(0, 60).map(([n, v, q, r]) => ({ nome: nomeEntidade(n), valor: v, n: q, de: quem(r) })),
    maiores: x.maiores.map(([n, v, d, t, f]) => ({ nome: nomeEntidade(n), valor: v, de: nomeEntidade(d), data: t, para: frase(f) })),
  };
}

/** A finalidade como a entidade a escreveu, sem as maiúsculas todas. */
function frase(t: string): string {
  const s = t.trim();
  if (!s) return "";
  const letras = s.replace(/[^\p{L}]/gu, ""), maius = letras.replace(/[^\p{Lu}]/gu, "").length;
  const r = letras.length > 6 && maius / letras.length > 0.7 ? s.toLocaleLowerCase("pt") : s;
  return r.charAt(0).toLocaleUpperCase("pt") + r.slice(1);
}

/** O que cada câmara deu no último ano, pelo nome do município, e a quem mais deu. */
export function apoiosDasCamaras(): { ano: string; linhas: { nome: string; valor: number; n: number; recebe: { nome: string; valor: number }[] }[] } | null {
  const d = bruto();
  const ano = d && Object.keys(d.anos).at(-1);
  if (!d || !ano) return null;
  return { ano, linhas: d.anos[ano].camaras.map(([n, v, q, r]) => ({ nome: n, valor: v, n: q, recebe: r.map(([x, y]) => ({ nome: nomeEntidade(x), valor: y })) })) };
}

interface BeneficiosBruto extends Omit<DadosBeneficios, "maiores"> { maiores: [string, number, Record<string, number>][] }
let benef: DadosBeneficios | null | undefined;
export function dadosBeneficios(): DadosBeneficios | null {
  if (benef !== undefined) return benef;
  const d = ler<BeneficiosBruto>("beneficios.json");
  return (benef = d && { ...d, maiores: d.maiores.map(([n, v]) => ({ nome: nomeEntidade(n), valor: v })) });
}

export const LISTAS = ["apoios-lista.json", "beneficios-lista.json"];
export function listaDinheiro(ficheiro: string): ListaDinheiro | null {
  if (ficheiro === "apoios-lista.json") {
    const d = ler<{ ano: string; minimo: number; linhas: [string, number, number, string][] }>("subvencoes-lista.json");
    // As entidades que mais dão repetem-se milhares de vezes: guardam-se uma vez
    if (!d) return null;
    const de = [...new Set(d.linhas.map((l) => l[3]))];
    const onde = new Map(de.map((x, i) => [x, i]));
    return { ano: d.ano, minimo: d.minimo, de: de.map(nomeEntidade), linhas: d.linhas.filter((l) => !/garantia m[uú]tua/i.test(l[0])).map((l): LinhaLista => [nomeEntidade(l[0]), l[1], l[2], onde.get(l[3])!]) };
  }
  if (ficheiro === "beneficios-lista.json") {
    const d = ler<{ ano: string; minimo: number; linhas: [string, number, Record<string, number>][] }>("beneficios-lista.json");
    if (!d) return null;
    const de = [...new Set(d.linhas.flatMap((l) => Object.keys(l[2])))];
    const onde = new Map(de.map((x, i) => [x, i]));
    return {
      ano: d.ano, minimo: d.minimo, de,
      linhas: d.linhas.map((l): LinhaLista => { const m = Object.entries(l[2]).sort((a, b) => b[1] - a[1]); return [nomeEntidade(l[0]), l[1], m.length, onde.get(m[0]?.[0] ?? "") ?? 0]; }),
    };
  }
  return null;
}
