/**
 * Uma chave para cada indicador do site, para os favoritos e para comparar indicadores:
 *
 *   inflacao                  página própria (o endereço do indicador)
 *   ine-0008074               indicador do INE sem página própria
 *   eu-sdg_08_10              indicador do Eurostat
 *   bp-12504581               série do Banco de Portugal
 *   fonte-bce.cambio.gbp      indicador de outra fonte (BCE, Comissão Europeia, SNS, OCDE, Banco Mundial)
 *
 * Os endereços das páginas próprias não começam por estes prefixos.
 */
import { CONFIG, carregarCatalogoBP, lerCopiaBP, nomeNaListaBP, serieBP } from "./bportugal";
import { carregarCatalogoEU, escolhasPorOmissao, lerCopiaEU, nomeNaLista, serieEU, urlIndicadorEU } from "./eurostat";
import { comPeriodosAntes, frequenciaDe, lerGuardado, serieDoSite, tituloCurto, urlIndicador } from "./ine";
import type { SerieCliente } from "./tipos";

export type TipoIndicador = "site" | "ine" | "eurostat" | "bportugal" | "fontes";

const PREFIXOS: [TipoIndicador, string][] = [["ine", "ine-"], ["eurostat", "eu-"], ["bportugal", "bp-"], ["fontes", "fonte-"]];

export function chaveDe(tipo: TipoIndicador, codigo: string): string {
  if (tipo === "site") return codigo;
  return `${PREFIXOS.find(([t]) => t === tipo)![1]}${codigo}`;
}

export function lerChave(chave: string): { tipo: TipoIndicador; codigo: string } {
  for (const [tipo, p] of PREFIXOS) if (chave.startsWith(p)) return { tipo, codigo: chave.slice(p.length) };
  return { tipo: "site", codigo: chave };
}

/** Chaves aceites (favoritos e endereços de comparação). */
export const RE_CHAVE = /^[a-z0-9][a-z0-9._-]{0,99}$/i;

export function urlDaChave(chave: string): string {
  const { tipo, codigo } = lerChave(chave);
  if (tipo === "ine") return urlIndicador(codigo);
  if (tipo === "eurostat") return urlIndicadorEU(codigo);
  if (tipo === "bportugal" || tipo === "fontes") return CONFIG[tipo].pagina(codigo);
  return `/indicadores/${codigo}`;
}

/**
 * A série de Portugal de um indicador sem página própria, a partir da cópia guardada no site (a
 * escolha por omissão, todos os períodos). Para comparar indicadores.
 */
export async function serieDaChave(chave: string): Promise<{ nome: string; serie: SerieCliente } | null> {
  const { tipo, codigo } = lerChave(chave);
  if (tipo === "ine") {
    const g = await lerGuardado(codigo);
    const freq = g ? frequenciaDe(g.meta) : null;
    if (!g || !freq) return null;
    const nome = tituloCurto(g.meta.titulo);
    return { nome, serie: serieDoSite(comPeriodosAntes(g.meta, g.antes), [...(g.antes?.linhas ?? []), ...g.linhas], `ine.${codigo}`, nome, freq) };
  }
  if (tipo === "eurostat") {
    const cat = await carregarCatalogoEU();
    const ind = cat.indicadores[codigo];
    const t = ind ? await lerCopiaEU(codigo, cat) : null;
    if (!ind || !t) return null;
    const nome = nomeNaLista(cat, ind);
    return { nome, serie: serieEU(t, escolhasPorOmissao(t, ind), "PT", codigo, ind, nome, "Portugal") };
  }
  if (tipo === "bportugal" || tipo === "fontes") {
    const cat = await carregarCatalogoBP(tipo);
    const ind = cat.indicadores[codigo];
    const c = ind ? await lerCopiaBP(codigo, tipo) : null;
    if (!ind || !c || !c.pontos.length) return null;
    const nome = nomeNaListaBP(cat, ind);
    return { nome, serie: serieBP(c, ind, cat, nome, nome, tipo) };
  }
  return null;
}
