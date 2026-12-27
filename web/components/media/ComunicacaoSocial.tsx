"use client";

/** A página da comunicação social: as secções partilham os registos, que se pedem depois de a página abrir. */
import { useEffect, useMemo, useState } from "react";

import type { EmpresaMin, Orgao } from "@/lib/comunicacaoSocial";

import { Banca } from "./Banca";
import { BandaFM } from "./BandaFM";
import { Concelhos, type Contagem } from "./Concelhos";
import { type GrupoMin, Grupos } from "./Grupos";
import { Procura } from "./Procura";
import { Televisao } from "./Televisao";

export interface Inicial { canais: Orgao[]; parados: number; redes: Orgao[]; imprensa: Orgao[]; empresas: Record<number, EmpresaMin> }

export function ComunicacaoSocial({ nomes, contagem, grupos, inicial, ano, total, canais }: { nomes: [string, string][]; contagem: Contagem; grupos: GrupoMin[]; inicial: Inicial; ano: string; total: number; canais: number }) {
  const [d, setD] = useState<{ orgaos: Orgao[]; empresas: EmpresaMin[] } | null>(null);
  useEffect(() => { void fetch("/dados/donos-media.json").then((r) => (r.ok ? r.json() : Promise.reject())).then(setD).catch(() => undefined); }, []);
  // Até os registos chegarem, só há as empresas dos canais e das publicações com que a página abre
  const E = useMemo(() => { if (d) return d.empresas; const l: EmpresaMin[] = []; for (const [k, e] of Object.entries(inicial.empresas)) l[Number(k)] = e; return l; }, [d, inicial]);
  const lugares = useMemo(() => Object.fromEntries(nomes), [nomes]), comum = { orgaos: d?.orgaos ?? null, E, lugares };
  return (
    <>
      <Procura {...comum} total={total} />
      <Televisao {...comum} canais={inicial.canais} parados={inicial.parados} ano={ano} total={canais} />
      <BandaFM {...comum} redes={inicial.redes} />
      <Banca {...comum} inicial={inicial.imprensa} />
      <Concelhos {...comum} nomes={nomes} contagem={contagem} />
      <Grupos {...comum} grupos={grupos} />
    </>
  );
}
