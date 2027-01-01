"use client";

/** O que uma ficha só pede depois de abrir: os mandatos de uma câmara, ou as câmaras e as concorrentes de uma empresa. */
import { useEffect, useState } from "react";

import { FATIAS, fatiaDe, type Concorrente } from "@/lib/lupaTipos";
import type { CamarasDaEmpresa, MaisCamara } from "@/lib/mandatosTipos";

import { pedirParte } from "./Provas";

export interface MaisEmpresa { cam?: CamarasDaEmpresa; par?: Concorrente[] }
const pedidos = new Map<string, Promise<Record<string, unknown>>>();

export function useMais<T extends MaisCamara | MaisEmpresa>(lado: "e" | "m", chave: string): T | null {
  const [d, setD] = useState<T | null>(null);
  useEffect(() => {
    let vivo = true;
    pedirParte(`mais-${lado}-${fatiaDe(chave, FATIAS[lado])}`, pedidos).then((x) => { if (vivo) setD((x[chave] as T) ?? null); }).catch(() => {});
    return () => { vivo = false; };
  }, [lado, chave]);
  return d;
}
