"use client";

/**
 * "Os meus indicadores": a lista fica guardada só no navegador (localStorage), como a escolha
 * do modo claro ou escuro. Não há contas e nada é enviado para o servidor. Cada indicador fica
 * pela sua chave (ver lib/chaves.ts): o endereço da página própria ou o código noutras fontes.
 */
import { useSyncExternalStore } from "react";

import { RE_CHAVE } from "./chaves";

const CHAVE = "lusometro-favoritos";
const EVENTO = "lusometro-favoritos";
const VAZIA: string[] = [];

let cache: { bruto: string | null; lista: string[] } = { bruto: null, lista: VAZIA };

function ler(): string[] {
  let bruto: string | null = null;
  try { bruto = localStorage.getItem(CHAVE); } catch { return VAZIA; }
  if (bruto === cache.bruto) return cache.lista;
  let lista: string[] = VAZIA;
  try {
    const v = JSON.parse(bruto ?? "[]");
    if (Array.isArray(v)) lista = v.filter((x): x is string => typeof x === "string" && RE_CHAVE.test(x)).slice(0, 60);
  } catch { /* lista estragada: começa vazia */ }
  cache = { bruto, lista };
  return lista;
}

function gravar(lista: string[]) {
  try { localStorage.setItem(CHAVE, JSON.stringify(lista)); } catch { /* navegador sem armazenamento */ }
  window.dispatchEvent(new Event(EVENTO));
}

function subscrever(avisar: () => void) {
  const naOutraJanela = (e: StorageEvent) => { if (e.key === CHAVE) avisar(); };
  window.addEventListener(EVENTO, avisar);
  window.addEventListener("storage", naOutraJanela);
  return () => {
    window.removeEventListener(EVENTO, avisar);
    window.removeEventListener("storage", naOutraJanela);
  };
}

export function useFavoritos(): string[] {
  return useSyncExternalStore(subscrever, ler, () => VAZIA);
}

export function alternarFavorito(slug: string) {
  const lista = ler();
  gravar(lista.includes(slug) ? lista.filter((s) => s !== slug) : [...lista, slug]);
}

export function retirarFavorito(slug: string) {
  gravar(ler().filter((s) => s !== slug));
}
