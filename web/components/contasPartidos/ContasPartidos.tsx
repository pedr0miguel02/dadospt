"use client";

/** As contas dos partidos: o ano e o partido escolhidos são os mesmos em todas as secções. */
import { useState } from "react";

import { type DadosContasPartidos, TODOS } from "@/lib/contasPartidos";

import { Ativos } from "./Ativos";
import { Entregas } from "./Entregas";
import { Ficha } from "./Ficha";
import { Rendimentos } from "./Rendimentos";

export function ContasPartidos({ d, cores, frases }: { d: DadosContasPartidos; cores: Record<string, string>; frases: React.ReactNode }) {
  const [ano, setAno] = useState(d.anos.at(-1)!), [id, setId] = useState(TODOS);
  /** Ao escolher um partido sem contas no ano à vista, passa para o último ano em que as tem. */
  const escolher = (x: string, a = ano) => {
    const p = d.partidos.find((q) => q.id === x), tem = p ? Object.keys(p.contas).map(Number) : d.anos;
    setId(x); setAno(!tem.length || tem.includes(a) ? a : tem.reduce((m, y) => (Math.abs(y - a) < Math.abs(m - a) ? y : m)));
  };
  return (
    <>
      <Rendimentos d={d} ano={ano} setAno={setAno} abrir={(x) => { escolher(x); document.getElementById("contas-do-partido")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }} />
      <Ficha d={d} ano={ano} setAno={setAno} id={id} escolher={escolher} cores={cores} />
      <Ativos d={d} ano={ano} setAno={setAno} />
      {frases}
      <Entregas d={d} />
    </>
  );
}
