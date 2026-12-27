"use client";

/** Procura em todos os registos, pelo nome do órgão ou pelo da empresa. A ficha abre logo por baixo. */
import { useMemo, useState } from "react";

import { chaveOrgao, num, type Orgao, posicaoNome, type Registos, semAcentos, TIPOS } from "@/lib/comunicacaoSocial";

import { Ficha } from "./Ficha";

export function Procura({ orgaos, E, lugares, total }: Registos & { total: number }) {
  const [q, setQ] = useState(""), [sel, setSel] = useState<Orgao | null>(null);
  const achados = useMemo(() => { const s = semAcentos(q.trim()); if (s.length < 2 || !orgaos) return []; return orgaos.flatMap((o) => { const p = Math.min(posicaoNome(o.n, s) * 2 + (o.a === "Nacional" ? 0 : 1), o.o >= 0 ? posicaoNome(E[o.o].n, s) * 2 + 9 : 99); return p < 18 ? [{ o, p }] : []; }).sort((a, b) => a.p - b.p || a.o.n.length - b.o.n.length || a.o.n.localeCompare(b.o.n, "pt")).slice(0, 9).map((x) => x.o); }, [q, orgaos, E]);
  return (
    <div className="mds-procura" data-sem-imagem="">
      <div><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6.500" /><path d="m15.500 15.500 5 5" /></svg><input type="search" value={q} onChange={(e) => { setQ(e.target.value); setSel(null); }} placeholder="Nome do jornal, rádio, canal ou empresa" aria-label={`Procurar nos ${num(total)} registos`} disabled={!orgaos} /></div>
      {achados.length > 0 && !sel && <ul>{achados.map((o) => <li key={chaveOrgao(o)}><button type="button" onClick={() => setSel(o)}><b>{o.n}</b><span>{[TIPOS[o.t].um, o.c ? lugares[o.c] : "", o.o >= 0 ? E[o.o].n : "pessoa singular"].filter(Boolean).join(", ")}</span></button></li>)}</ul>}
      {q.trim().length > 2 && orgaos && !achados.length && <p className="mds-nota">Não há nenhum registo ativo com esse nome.</p>}
      {sel && <Ficha key={chaveOrgao(sel)} o={sel} E={E} orgaos={orgaos} lugares={lugares} aoEscolher={setSel} fechar={() => setSel(null)} />}
    </div>
  );
}
