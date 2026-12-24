"use client";

/**
 * Listas guardadas só no navegador (localStorage), como a escolha do modo claro ou escuro: "Os meus
 * indicadores" e "Os meus concelhos". Não há contas e nada é enviado para o servidor. Cada
 * indicador fica pela sua chave (ver lib/chaves.ts): o endereço da página própria ou o código
 * noutras fontes; cada concelho, pelo endereço da sua página (ex.: "porto-de-mos").
 */
import { useSyncExternalStore } from "react";

import { RE_CHAVE } from "./chaves";

const VAZIA: string[] = [];

function criarLista(chave: string, maximo: number) {
  let cache: { bruto: string | null; lista: string[] } = { bruto: null, lista: VAZIA };
  const ler = (): string[] => {
    let bruto: string | null = null;
    try { bruto = localStorage.getItem(chave); } catch { return VAZIA; }
    if (bruto === cache.bruto) return cache.lista;
    let lista: string[] = VAZIA;
    try {
      const v = JSON.parse(bruto ?? "[]");
      if (Array.isArray(v)) lista = v.filter((x): x is string => typeof x === "string" && RE_CHAVE.test(x)).slice(0, maximo);
    } catch { /* lista estragada: começa vazia */ }
    cache = { bruto, lista };
    return lista;
  };
  const gravar = (lista: string[]) => {
    try { localStorage.setItem(chave, JSON.stringify(lista)); } catch { /* navegador sem armazenamento */ }
    window.dispatchEvent(new Event(chave));
  };
  const subscrever = (avisar: () => void) => {
    const naOutraJanela = (e: StorageEvent) => { if (e.key === chave) avisar(); };
    window.addEventListener(chave, avisar);
    window.addEventListener("storage", naOutraJanela);
    return () => {
      window.removeEventListener(chave, avisar);
      window.removeEventListener("storage", naOutraJanela);
    };
  };
  return {
    usar: () => useSyncExternalStore(subscrever, ler, () => VAZIA),
    alternar: (k: string) => { const l = ler(); gravar(l.includes(k) ? l.filter((s) => s !== k) : [...l, k]); },
    retirar: (k: string) => gravar(ler().filter((s) => s !== k)),
  };
}

const INDICADORES = criarLista("lusometro-favoritos", 60);
const CONCELHOS = criarLista("lusometro-concelhos", 40);

export function useFavoritos(): string[] { return INDICADORES.usar(); }
export const alternarFavorito = INDICADORES.alternar;
export const retirarFavorito = INDICADORES.retirar;

export function useConcelhosFavoritos(): string[] { return CONCELHOS.usar(); }
export const alternarConcelho = CONCELHOS.alternar;
export const retirarConcelho = CONCELHOS.retirar;
