"use client";

/** Os canais registados que não têm ecrã na parede: só texto, por empresa, e fechados até se pedir. */
import { useMemo, useState } from "react";

import { canalPrincipal, chaveOrgao, type EmpresaMin, num, type Orgao, semEmissao } from "@/lib/comunicacaoSocial";

export function MaisCanais({ quantos, orgaos, E, sel, aqui, escolher, ficha }: { quantos: number; orgaos: Orgao[] | null; E: EmpresaMin[]; sel: Orgao | null; aqui: number | null; escolher: (o: Orgao, empresa: number) => void; ficha: React.ReactNode }) {
  const [aberta, setAberta] = useState(false);
  const donos = useMemo(() => {
    const m = new Map<number, Orgao[]>();
    for (const o of orgaos ?? []) if (o.t === 2 && !canalPrincipal(o)) m.set(o.o, [...(m.get(o.o) ?? []), o]);
    return [...m].map(([i, l]) => ({ i, n: i < 0 ? "Pessoa singular" : E[i].n, l: l.sort((a, b) => a.n.localeCompare(b.n, "pt", { numeric: true })) })).sort((a, b) => a.n.localeCompare(b.n, "pt"));
  }, [orgaos, E]);
  return (
    <div className="mds-outros" data-sem-imagem="">
      <button type="button" className="mds-abrir" aria-expanded={aberta} aria-controls="mds-outros-canais" onClick={() => setAberta(!aberta)}>Mais canais de televisão<span>{num(quantos)}</span></button>
      {aberta && <div id="mds-outros-canais">
        {!orgaos && <p>A carregar os registos.</p>}
        <ul>{donos.map((d, k) => (
            <li key={d.i} style={{ "--k": Math.min(k, 14) } as React.CSSProperties}>
              <h4>{d.n}{d.l.every(semEmissao) && <small>Sem emissão desde 1 de novembro de 2026</small>}</h4>
              <ul className="mds-irmaos">{d.l.map((o) => <li key={chaveOrgao(o)}><button type="button" aria-pressed={sel === o} onClick={() => escolher(o, d.i)}>{o.n}</button></li>)}</ul>
              {aqui === d.i && <div className="mds-dentro">{ficha}</div>}
            </li>
        ))}</ul>
        {donos.length > 0 && <button type="button" className="mds-recolher" onClick={(e) => { const b = e.currentTarget.closest(".mds-outros")?.querySelector<HTMLElement>(".mds-abrir"); setAberta(false); b?.focus({ preventScroll: true }); requestAnimationFrame(() => requestAnimationFrame(() => b?.scrollIntoView({ block: "center", behavior: "instant" }))); }}>Fechar a lista</button>}
      </div>}
    </div>
  );
}
