"use client";

/** A página da comunicação social: o quiosque, os grupos e a cadeia de propriedade partilham os registos, que se pedem depois de a página abrir. */
import { useEffect, useMemo, useState } from "react";

import type { Orgao } from "@/lib/comunicacaoSocial";

import { Donos, type EmpresaMin, type GrupoMin, type Vista } from "./Donos";
import { type Contagem, Quiosque } from "./Quiosque";

export interface Inicial { orgaos: Orgao[]; empresas: Record<number, EmpresaMin>; nacionais: Orgao[]; sel: number }

export function ComunicacaoSocial({ nomes, contagem, grupos, inicial }: { nomes: [string, string][]; contagem: Contagem; grupos: GrupoMin[]; inicial: Inicial }) {
  const [d, setD] = useState<{ orgaos: Orgao[]; empresas: EmpresaMin[] } | null>(null), [vistas, setVistas] = useState<Vista[]>([{ i: inicial.sel, sobe: false }]), sel = vistas[vistas.length - 1].i;
  useEffect(() => { void fetch("/dados/donos-media.json").then((r) => (r.ok ? r.json() : Promise.reject())).then((x: { orgaos: Orgao[]; empresas: EmpresaMin[] }) => setD({ ...x, orgaos: x.orgaos.filter((o) => o.n) })).catch(() => undefined); }, []);
  // Até os registos chegarem, só há as empresas da cadeia que a página mostra ao abrir
  const E = useMemo(() => { if (d) return d.empresas; const l: EmpresaMin[] = []; for (const [k, e] of Object.entries(inicial.empresas)) l[Number(k)] = e; return l; }, [d, inicial]);
  // Cada empresa aberta fica guardada: tocar na faixa de baixo volta à anterior. Subir na cadeia junta um passo ao caminho
  const abrirEmpresa = (i: number, sobe = false) => setVistas((v) => (v[v.length - 1].i === i ? v : [...v, { i, sobe }].slice(-40))), voltar = (quantos = 1) => setVistas((v) => v.slice(0, Math.max(1, v.length - quantos)));
  const lugares = useMemo(() => Object.fromEntries(nomes), [nomes]);
  const dono = (o: Orgao) => (o.o < 0 ? "uma pessoa singular" : E[o.o]?.n ?? "");
  const abrir = (o: Orgao) => { if (o.o < 0 || !E[o.o]) return; abrirEmpresa(o.o); document.getElementById("cso-cadeia")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }); };
  return (
    <>
      <Quiosque nomes={nomes} contagem={contagem} orgaos={d?.orgaos ?? null} nacionais={inicial.nacionais} dono={dono} aoEscolher={abrir} />
      <Donos E={E} orgaos={d?.orgaos ?? inicial.orgaos} grupos={grupos} vistas={vistas} abrir={abrirEmpresa} voltar={voltar} lugares={lugares} pronto={Boolean(d)} />
    </>
  );
}
