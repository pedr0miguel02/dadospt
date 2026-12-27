"use client";

/** Procura em todos os registos, pelo nome do órgão ou pelo da empresa. A ficha abre logo por baixo. */
import { useMemo, useState } from "react";

import { chaveOrgao, num, type Orgao, posicaoNome, type Registos, semAcentos, TIPOS } from "@/lib/comunicacaoSocial";

import { Ficha } from "./Ficha";

export function Procura({ orgaos, E, lugares, total }: Registos & { total: number }) {
  const [q, setQ] = useState(""), [sel, setSel] = useState<Orgao | null>(null), [todos, setTodos] = useState(false);
  const achados = useMemo(() => { const s = semAcentos(q.trim()); if (s.length < 2 || !orgaos) return []; return orgaos.flatMap((o) => { const p = Math.min(posicaoNome(o.n, s) * 2 + (o.a === "Nacional" ? 0 : 1), o.o >= 0 ? posicaoNome(E[o.o].n, s) * 2 + 9 : 99); return p < 18 ? [{ o, p }] : []; }).sort((a, b) => a.p - b.p || a.o.n.length - b.o.n.length || a.o.n.localeCompare(b.o.n, "pt")).map((x) => x.o); }, [q, orgaos, E]);
  return (
    <section aria-labelledby="procurar-um-registo" data-sem-imagem="">
    <h2 id="procurar-um-registo" className="titulo-seccao">Procurar um jornal, uma rádio ou uma empresa</h2>
    <p className="mds-frase">A pesquisa abrange os {num(total)} registos ativos, de âmbito nacional, regional e local.</p>
    <div className="mds-procura">
      <div><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6.500" /><path d="m15.500 15.500 5 5" /></svg><input type="search" value={q} onChange={(e) => { setQ(e.target.value); setSel(null); setTodos(false); }} placeholder="Jornal, rádio ou empresa" aria-label={`Procurar nos ${num(total)} registos`} disabled={!orgaos} /></div>
      {achados.length > 0 && !sel && <ul>{achados.slice(0, todos ? 60 : 9).map((o) => <li key={chaveOrgao(o)}><button type="button" onClick={() => setSel(o)}><b>{o.n}</b><span>{[TIPOS[o.t].um, o.c ? lugares[o.c] : "", o.o >= 0 ? E[o.o].n : "pessoa singular"].filter(Boolean).join(", ")}</span></button></li>)}{achados.length > 9 && <li>{!todos ? <button type="button" className="mds-ver-mais" onClick={() => setTodos(true)}>{achados.length > 60 ? "Ver mais resultados" : `Ver os ${num(achados.length)} resultados`}</button> : achados.length > 60 && <p>Há {num(achados.length)} resultados. Escreva mais letras do nome para os reduzir.</p>}</li>}</ul>}
      {q.trim().length > 2 && orgaos && !achados.length && <p className="mds-nota">Não há nenhum registo ativo com esse nome.</p>}
      {sel && <Ficha key={chaveOrgao(sel)} o={sel} E={E} orgaos={orgaos} lugares={lugares} aoEscolher={setSel} fechar={() => setSel(null)} />}
    </div>
    </section>
  );
}
