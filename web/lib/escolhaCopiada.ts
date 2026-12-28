"use client";

import { useEffect, useRef } from "react";

/** O nome do evento com que a vista ampliada (lib/vistaLarga.ts) passa a escolha de uma página para a outra. */
export const EVENTO_ESCOLHER = "lusometro:escolher";

/**
 * Numa caixa onde se escreve, o valor escolhido não é o texto que está no campo: a caixa mostra-o em «data-valor»
 * e aceita um novo por este evento.
 */
export function useEscolhaCopiada(campo: React.RefObject<HTMLInputElement | null>, escolher: (valor: string) => void) {
  const agora = useRef(escolher);
  useEffect(() => { agora.current = escolher; });
  useEffect(() => {
    const c = campo.current;
    if (!c) return;
    const ouvir = (e: Event) => agora.current((e as CustomEvent<string>).detail);
    c.addEventListener(EVENTO_ESCOLHER, ouvir);
    return () => c.removeEventListener(EVENTO_ESCOLHER, ouvir);
  }, [campo]);
}
