"use client";

/** A página da comunicação social: o quiosque, os grupos e a cadeia de propriedade partilham os registos, que se pedem depois de a página abrir. */
import { useEffect, useMemo, useState } from "react";

import type { Orgao } from "@/lib/comunicacaoSocial";

import { Donos, type EmpresaMin, type GrupoMin } from "./Donos";
import { type Contagem, Quiosque } from "./Quiosque";

export interface Inicial { orgaos: Orgao[]; empresas: Record<number, EmpresaMin>; nacionais: Orgao[]; sel: number }

export function ComunicacaoSocial({ nomes, contagem, grupos, inicial }: { nomes: [string, string][]; contagem: Contagem; grupos: GrupoMin[]; inicial: Inicial }) {
  const [d, setD] = useState<{ orgaos: Orgao[]; empresas: EmpresaMin[] } | null>(null), [sel, setSel] = useState(inicial.sel);
  useEffect(() => { void fetch("/dados/donos-media.json").then((r) => (r.ok ? r.json() : Promise.reject())).then(setD).catch(() => undefined); }, []);
  // Até os registos chegarem, só há as empresas da cadeia que a página mostra ao abrir
  const E = useMemo(() => { if (d) return d.empresas; const l: EmpresaMin[] = []; for (const [k, e] of Object.entries(inicial.empresas)) l[Number(k)] = e; return l; }, [d, inicial]);
  const dono = (o: Orgao) => (o.o < 0 ? "uma pessoa singular" : E[o.o]?.n ?? "");
  const abrir = (o: Orgao) => { if (o.o < 0 || !E[o.o]) return; setSel(o.o); document.getElementById("cso-cadeia")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }); };
  return (
    <>
      <Quiosque nomes={nomes} contagem={contagem} orgaos={d?.orgaos ?? null} nacionais={inicial.nacionais} dono={dono} aoEscolher={abrir} />
      <Donos E={E} orgaos={d?.orgaos ?? inicial.orgaos} grupos={grupos} sel={sel} setSel={setSel} pronto={Boolean(d)} />
    </>
  );
}
