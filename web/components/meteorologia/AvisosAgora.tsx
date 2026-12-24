"use client";

/**
 * Os avisos do IPMA numa frase, por cima do mapa do tempo: os que estão em vigor e, à parte, os que ainda estão para vir, com o dia em
 * que começam. A hora é a do aparelho, para a frase não envelhecer com a página.
 */
import { useEffect, useState } from "react";

import Link from "@/components/Ligacao";
import type { Aviso } from "@/lib/meteoClasses";

const NIVEIS = ["vermelho", "laranja", "amarelo"] as const;
const DIA = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" });
const SEMANA = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", weekday: "long" });

/** «hoje», «amanhã» ou o dia da semana em que um aviso começa. */
function comeca(t: number, agora: number): string {
  const d = DIA.format(t);
  return d === DIA.format(agora) ? "ainda hoje" : d === DIA.format(agora + 86400000) ? "a partir de amanhã" : `a partir de ${SEMANA.format(t).replace("-feira", "")}`;
}

export function AvisosAgora({ avisos, lido }: { avisos: Aviso[]; lido: string }) {
  const [agora, setAgora] = useState(() => Date.parse(lido));
  useEffect(() => { setAgora(Date.now()); }, []);
  const linhas = NIVEIS.flatMap((n) => {
    const deste = avisos.filter((a) => a.nivel === n && Date.parse(a.fim) > agora);
    const ativos = deste.filter((a) => Date.parse(a.inicio) <= agora), futuros = deste.filter((a) => Date.parse(a.inicio) > agora);
    const grupo = (l: Aviso[], quando: string) => {
      const areas = [...new Set(l.map((a) => a.nome))];
      return areas.length ? [{ n, areas, quando }] : [];
    };
    const primeiro = Math.min(...futuros.map((a) => Date.parse(a.inicio)));
    return [...grupo(ativos, "em vigor"), ...grupo(futuros, futuros.length ? comeca(primeiro, agora) : "")];
  });
  if (!linhas.length) return null;
  return (
    <Link href="/meteorologia/avisos" className="ceu-avisos">
      <b>Avisos do IPMA</b>
      {linhas.map((x) => (
        <span key={`${x.n}-${x.quando}`}><i data-n={x.n} />{x.n} {x.areas.length <= 2 ? `(${x.areas.join(" e ")})` : `em ${x.areas.length} áreas`}, {x.quando}</span>
      ))}
    </Link>
  );
}
