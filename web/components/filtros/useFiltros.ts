"use client";

/**
 * O estado dos filtros de uma lista, guardado também no endereço (?tipo=o&ordem=preco), para se poder partilhar a lista tal como
 * está. Um filtro com o valor inicial não aparece no endereço.
 */
import { useCallback, useEffect, useMemo, useState } from "react";

export function useFiltros<T extends Record<string, string>>(inicio: T): {
  f: T; mudar: (novo: Partial<T>) => void; limpar: () => void; ativos: (keyof T)[];
} {
  const [f, setF] = useState<T>(inicio);
  const [lido, setLido] = useState(false);
  const chaves = useMemo(() => Object.keys(inicio) as (keyof T & string)[], [inicio]);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const do_endereco = Object.fromEntries(chaves.flatMap((k) => (p.get(k) ? [[k, p.get(k)!.slice(0, 120)]] : []))) as Partial<T>;
    if (Object.keys(do_endereco).length) setF((x) => ({ ...x, ...do_endereco }));
    setLido(true);
  }, [chaves]);
  useEffect(() => {
    if (!lido) return;
    const u = new URL(window.location.href);
    for (const k of chaves) if (f[k] && f[k] !== inicio[k]) u.searchParams.set(k, f[k]); else u.searchParams.delete(k);
    if (u.href !== window.location.href) window.history.replaceState(null, "", u);
  }, [f, lido, chaves, inicio]);
  const mudar = useCallback((novo: Partial<T>) => setF((x) => ({ ...x, ...novo })), []);
  const limpar = useCallback(() => setF(inicio), [inicio]);
  return { f, mudar, limpar, ativos: chaves.filter((k) => f[k] !== inicio[k]) };
}

/** Sem acentos nem maiúsculas, para procurar. */
export const limparTexto = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** Todas as palavras escritas têm de aparecer, por qualquer ordem. */
export function procurador(texto: string): (alvo: string) => boolean {
  const partes = limparTexto(texto.trim()).split(/\s+/).filter(Boolean);
  return (alvo) => partes.every((p) => alvo.includes(p));
}
