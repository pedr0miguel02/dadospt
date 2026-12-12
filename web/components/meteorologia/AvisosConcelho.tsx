"use client";

/** Página do concelho: os avisos meteorológicos ainda por terminar no seu distrito ou região. */
import { useEffect, useState } from "react";

import type { Aviso } from "@/lib/meteoClasses";

import { ListaAvisos } from "./Avisos";

export function AvisosConcelho({ avisos, lido, onde }: { avisos: Aviso[]; lido: string; onde: string }) {
  const [agora, setAgora] = useState(() => new Date(lido).getTime());
  useEffect(() => { setAgora(Date.now()); }, []);
  const vivos = avisos.filter((a) => new Date(a.fim).getTime() > agora);
  return vivos.length > 0
    ? <ListaAvisos avisos={vivos} />
    : <p className="ele-nota">Sem avisos meteorológicos {onde}.</p>;
}
