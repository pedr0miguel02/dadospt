/**
 * Ajudas para preparar, no servidor, as imagens para partilhar das páginas (lib/cartaoPartilha.ts).
 */
import "server-only";

import type { ItemNumero } from "../cartaoPartilha";
import { paginas, resumo, type Resumo } from "../dados";
import { numero, partesDoValor } from "../formato";
import { variacaoCurta } from "../ladrilho";
import { periodoLongo } from "../periodos";

export const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const n0 = (v: number) => numero(v, 0);

/** Um indicador com página como número em destaque: valor, período, variação e a linha dos últimos anos. */
export function itemDeResumo(r: Resumo, rotulo?: string): ItemNumero {
  const p = partesDoValor(r.ultimo[1] as number, r.unidade, r.casas);
  const v = r.variacao;
  const comVariacao = v && !(v.quebra && v.juizo === null);
  return {
    rotulo: rotulo ?? r.nome,
    valor: p.numero,
    sufixo: p.sufixo || undefined,
    detalhe: maiuscula(periodoLongo(r.ultimo[0], r.freq)),
    variacao: comVariacao
      ? {
          texto: variacaoCurta({ variacao: v, unidade: r.unidade }),
          sentido: v.direcao === "sobe" ? "sobe" : v.direcao === "desce" ? "desce" : "igual",
          juizo: v.juizo === "melhorou" ? "melhorou" : v.juizo === "piorou" ? "piorou" : "neutro",
        }
      : null,
    serie: r.serie.pontos.filter((x) => x[1] !== null).slice(-40).map((x) => x[1] as number),
  };
}

let porSlug: Map<string, ReturnType<typeof paginas>[number]> | null = null;
/** O resumo de um indicador pela página (null se não existir ou não tiver valores). */
export function resumoDe(slug: string, anos = 10): Resumo | null {
  if (!porSlug) porSlug = new Map(paginas().map((p) => [p.slug, p]));
  const p = porSlug.get(slug);
  if (!p) return null;
  try {
    return resumo(p, anos);
  } catch {
    return null;
  }
}

/** Os indicadores pedidos que existem, como números em destaque. */
export function itensDe(slugs: string[], rotulos: Record<string, string> = {}): { itens: ItemNumero[]; fontes: string[] } {
  const itens: ItemNumero[] = [];
  const fontes: string[] = [];
  for (const s of slugs) {
    const r = resumoDe(s);
    if (!r) continue;
    itens.push(itemDeResumo(r, rotulos[s]));
    for (const f of r.fonte.split(/\s*\/\s*/)) if (!fontes.includes(f)) fontes.push(f);
  }
  return { itens, fontes };
}

/** "INE, Eurostat e Banco de Portugal". */
export function lista(nomes: string[]): string {
  const u = [...new Set(nomes.filter(Boolean))];
  return u.length <= 1 ? (u[0] ?? "") : `${u.slice(0, -1).join(", ")} e ${u.at(-1)}`;
}

/** A região do mapa (continente, Açores ou Madeira) de um concelho, pelo código. */
export function regiaoDoConcelho(codigo: string): "continente" | "acores" | "madeira" {
  const d = codigo.slice(0, 2);
  return d === "31" || d === "32" ? "madeira" : d >= "41" && d <= "49" ? "acores" : "continente";
}
