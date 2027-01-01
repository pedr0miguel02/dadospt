/**
 * Todos os contratos de cada câmara municipal (pipeline/contratos_camaras.py), para a página do concelho. Só na compilação.
 *
 * data/contratos/camara-<NIF>.json tem os três últimos anos e camara-<NIF>-antes.json os anteriores, que só se pedem quando são precisos;
 * camaras-novos.json tem os publicados depois dos ficheiros anuais do IMPIC. Enquanto não se lerem os ficheiros de todos os anos, a lista
 * diz desde quando está completa.
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { arrumarNome, encontrarConcelho } from "./contratos";
import { codigoDaCamara, indiceDosConcelhos } from "./locaisBase";
import { fichasEmpresas } from "./lupa";
import { frase } from "./recentes";
import type { ContratoRecente, NomeRecente, PacoteContratos } from "./recentesTipos";
import { concelhos } from "./territorio";

const PASTA = path.join(process.cwd(), "..", "data", "contratos");
const ler = <T,>(nome: string): T | null => { const f = path.join(PASTA, nome); return existsSync(f) ? (JSON.parse(readFileSync(f, "utf-8")) as T) : null; };

/** [número no BASE, publicação, assinatura, empresa (lugar em «nomes», ou -1, -2, -3), valor, procedimento, objeto, CPV] */
type Linha = [string, string, string, number, number, string, string, string];
interface Ficheiro { contratos: Linha[]; nomes: [string | null, string][] }
interface Novos { desde: string; ate: string; camaras: Record<string, Ficheiro & { nome: string }> }
interface Indice { anos: Record<string, { ate: string; n: number }>; camaras: Record<string, string> }

let indice: Indice | null | undefined, novos: Novos | null | undefined, nifs: Map<string, string> | undefined;
const lerIndice = () => (indice === undefined ? (indice = ler<Indice>("camaras.json")) : indice);
const lerNovos = () => (novos === undefined ? (novos = ler<Novos>("camaras-novos.json")) : novos);

/** Código do concelho → NIF do município. */
async function nifsDasCamaras(): Promise<Map<string, string>> {
  if (nifs) return nifs;
  const lista = await concelhos(), chaves = indiceDosConcelhos(lista), m = new Map<string, string>();
  for (const [k, n] of [...Object.entries(lerIndice()?.camaras ?? {}), ...Object.entries(lerNovos()?.camaras ?? {}).map(([k, v]) => [k, v.nome] as const)]) { const c = codigoDaCamara(k, n, chaves); if (c && !m.has(c)) m.set(c, k); }
  // Os municípios sem contratos nos últimos dias vêm das contas do ano
  const contas = ler<{ anos: Record<string, { municipios: Record<string, [string, string, ...number[]]> }> }>("totais-ficheiro.json");
  for (const a of Object.values(contas?.anos ?? {})) for (const [k, [nome, nuts]] of Object.entries(a.municipios)) { const c = encontrarConcelho({ nome, nuts }, lista); if (c && !m.has(c.codigo)) m.set(c.codigo, k); }
  return (nifs = m);
}
export const nifDaCamara = async (codigo: string): Promise<string | null> => (await nifsDasCamaras()).get(codigo) ?? null;
/** NIF do município → endereço da lista dos contratos da câmara, na página do concelho. */
export async function listasDasCamaras(): Promise<Map<string, string>> {
  const slug = new Map((await concelhos()).map((c) => [c.codigo, c.slug]));
  return new Map([...(await nifsDasCamaras())].map(([c, k]) => [k, `/concelhos/${slug.get(c)}#${ANCORA_CAMARA}`]));
}
/** A parte da página do concelho com os contratos da câmara. */
export const ANCORA_CAMARA = "contratos-da-camara";

/** O primeiro ano a partir do qual não falta nenhum (os ficheiros leem-se do mais recente para o mais antigo). */
export function primeiroAno(): number | null {
  const anos = Object.keys(lerIndice()?.anos ?? {}).map(Number).sort((a, b) => b - a);
  let p: number | null = null;
  for (const a of anos) { if (p !== null && a !== p - 1) break; p = a; }
  return p;
}
/** O primeiro ano que vem na primeira parte; os anteriores estão na segunda. */
export const primeiroRecente = (): number => Math.max(...Object.keys(lerIndice()?.anos ?? {}).map(Number), 0) - 2;

function juntar(partes: (Ficheiro | null)[], camara: NomeRecente, lugarDaCamara?: string): PacoteContratos {
  const fm = fichasEmpresas(), nomes: NomeRecente[] = [camara], lugar = new Map<string, number>(), contratos = new Map<string, ContratoRecente>();
  for (const f of partes) {
    for (const [id, pub, cel, m, v, g, o, cpv] of f?.contratos ?? []) {
      if (contratos.has(id)) continue;
      let k = m;
      if (m >= 0) {
        const [nif, nome] = f!.nomes[m], chave = nif ?? nome;
        if (!lugar.has(chave)) { lugar.set(chave, nomes.length); nomes.push([nif, arrumarNome(nome), nif && fm[nif] ? 2 : 0]); }
        k = lugar.get(chave)!;
      }
      contratos.set(id, [id, pub, cel, 0, k, v, g, frase(o, lugarDaCamara), [], cpv]);
    }
  }
  return { nomes, contratos: [...contratos.values()].sort((a, b) => b[1].localeCompare(a[1]) || Number(b[0]) - Number(a[0])) };
}

export interface ContratosDaCamara {
  nif: string;
  /** Desde quando a lista está completa: um ano de assinatura ou, sem os ficheiros anuais, um dia de publicação. */
  ano: number | null; dia: string | null;
  ate: string;
  pacote: PacoteContratos;
}
/** Os contratos da câmara: os dos três últimos anos e os mais recentes. */
export async function contratosDaCamara(codigo: string): Promise<ContratosDaCamara | null> {
  const nif = await nifDaCamara(codigo), n = lerNovos(), ano = primeiroAno();
  if (!nif || (!n && ano === null)) return null;
  const nome = (await concelhos()).find((c) => c.codigo === codigo)!.nome;
  const ates = [n?.ate ?? "", ...Object.values(lerIndice()?.anos ?? {}).map((a) => a.ate)];
  return { nif, ano, dia: ano === null ? n!.desde : null, ate: ates.sort().at(-1)!, pacote: juntar([n?.camaras[nif] ?? null, ler<Ficheiro>(`camara-${nif}.json`)], [nif, `Câmara Municipal de ${nome}`, 0, codigo], nome) };
}
/** Os contratos dos anos anteriores aos três últimos. */
export async function contratosAntigosDaCamara(codigo: string): Promise<PacoteContratos> {
  const nif = await nifDaCamara(codigo);
  return juntar([nif ? ler<Ficheiro>(`camara-${nif}-antes.json`) : null], [nif, "", 0, codigo], (await concelhos()).find((c) => c.codigo === codigo)?.nome);
}
