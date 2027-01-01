"use client";

/** Os números dos gráficos por partido (/dados/contratos/partidos.json), pedidos uma só vez e só quando um deles está perto do ecrã. */
import { useEffect, useRef, useState } from "react";

import type { DadosPartidos } from "@/lib/mandatosTipos";
import { pedirJson } from "@/lib/pedirJson";

let pedido: Promise<DadosPartidos> | null = null;
export function usePartidos<T extends HTMLElement>(): [React.RefObject<T | null>, DadosPartidos | null, boolean] {
  const ref = useRef<T>(null), [d, setD] = useState<DadosPartidos | null>(null), [erro, setErro] = useState(false);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    let vivo = true;
    const io = new IntersectionObserver(([x]) => {
      if (!x.isIntersecting) return;
      io.disconnect();
      pedido ??= pedirJson<DadosPartidos>("/dados/contratos/partidos.json");
      pedido.then((x2) => { if (vivo) setD(x2); }).catch(() => { pedido = null; if (vivo) setErro(true); });
    }, { rootMargin: "900px 0px" });
    io.observe(c);
    return () => { vivo = false; io.disconnect(); };
  }, []);
  return [ref, d, erro];
}
export const mediana = (v: number[]) => { const o = [...v].sort((a, b) => a - b), k = o.length / 2; return !o.length ? 0 : o.length % 2 ? o[Math.floor(k)] : (o[k - 1] + o[k]) / 2; };
