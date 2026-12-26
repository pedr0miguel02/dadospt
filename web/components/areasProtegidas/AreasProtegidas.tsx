"use client";

/** A página das áreas protegidas: a área escolhida é a mesma em todas as secções; escolher numa das de baixo leva à ficha, em cima. */
import { useCallback, useEffect, useRef, useState } from "react";

import { Aneis } from "@/components/areasProtegidas/Aneis";
import { Escala } from "@/components/areasProtegidas/Escala";
import { Especies } from "@/components/areasProtegidas/Especies";
import { Explorar, type IlhaForma, type Lugares } from "@/components/areasProtegidas/Explorar";
import { Fogos } from "@/components/areasProtegidas/Fogos";
import { Registo } from "@/components/areasProtegidas/Registo";
import { guardarEndereco } from "@/lib/endereco";
import type { DadosAreas } from "@/lib/areasProtegidasTipos";

export function AreasProtegidas({ d, ilhas, lugares, frases }: { d: DadosAreas; ilhas: IlhaForma[]; lugares: Lugares; frases: React.ReactNode }) {
  const [id, setId] = useState("peneda-geres"), topo = useRef<HTMLDivElement>(null);
  useEffect(() => { const h = decodeURIComponent(location.hash.slice(1)); if (d.areas.some((a) => a.id === h)) setId(h); }, [d]);
  const escolher = useCallback((x: string) => { setId(x); guardarEndereco(`#${x}`); }, []);
  const ver = useCallback((x: string) => { escolher(x); topo.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }, [escolher]);
  return (
    <>
      <div ref={topo} className="ap-topo"><Explorar d={d} ilhas={ilhas} id={id} onEscolher={escolher} lugares={lugares} /></div>
      <Escala areas={d.areas} id={id} onEscolher={ver} />
      <Aneis areas={d.areas} onEscolher={ver} />
      <Fogos areas={d.areas} anos={d.fogos} id={id} onEscolher={ver} />
      <Especies d={d} onEscolher={ver} />
      {frases}
      <Registo d={d} id={id} onEscolher={ver} lugares={lugares} />
    </>
  );
}
