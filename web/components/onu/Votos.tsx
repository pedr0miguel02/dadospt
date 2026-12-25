"use client";

/** Todas as votações de Portugal no Conselho de Segurança, um quadrado por votação, por mandato; e quem usou o veto. */
import { useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { Info } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import type { Votacao } from "@/lib/onuDados";

const RESULTADO = { U: "aprovada por unanimidade", M: "aprovada por maioria", V: "travada por um veto", F: "sem votos suficientes" } as const, VOTO = { Y: "a favor", N: "contra", A: "absteve‑se" } as const;
const lista = (x: string[]) => new Intl.ListFormat("pt-PT").format(x), porExtenso = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("pt-PT", { day: "numeric", month: "long", year: "numeric" });

export function Votos({ mandatos, vetos, total, fonte }: { mandatos: { nome: string; votos: Votacao[] }[]; vetos: [iso: string, nome: string, n: number][]; total: number; fonte: React.ReactNode }) {
  const todas = mandatos.flatMap((x) => x.votos), primeira = todas.find((v) => v.resultado === "V") ?? todas[0], [v, setV] = useState(primeira), aprovadas = todas.filter((x) => x.resultado === "U" || x.resultado === "M").length, travadas = todas.filter((x) => x.resultado === "V").length, contraOuAbst = todas.filter((x) => x.voto !== "Y").length, maior = Math.max(...vetos.map((x) => x[2]));
  return (
    <section className="ou-votos" aria-labelledby="votos">
      <TituloSeccao id="votos">Como votou Portugal<Info sobre="estas votações">São as votações em que Portugal participou como membro do Conselho. As resoluções aprovadas estão todas; das propostas que caíram, os dados abertos da ONU só trazem as posteriores a 1992. Ficam de fora as resoluções adotadas sem votação.</Info></TituloSeccao>
      <p className="org-abre">{contraOuAbst === 0 ? <>Em {todas.length} votações, Portugal esteve sempre a favor: {aprovadas} resoluções foram aprovadas e {travadas} propostas caíram por veto de um membro permanente.</> : <>Em {todas.length} votações, Portugal esteve a favor em {todas.length - contraOuAbst}. Foram aprovadas {aprovadas} resoluções e {travadas} propostas caíram por veto de um membro permanente.</>}</p>
      <div className="ou-votos-corpo">
        <div className="ou-mandatos">
          {mandatos.map((x) => <div key={x.nome}><h3>{x.nome}<small>{x.votos.length ? `${x.votos.length} votações` : `a partir de 1 de janeiro de ${x.nome.slice(0, 4)}`}</small></h3>
            {x.votos.length > 0 && <div className="ou-quadros">{x.votos.map((y) => <button key={y.codigo} type="button" data-r={y.resultado} data-voto={y.voto === "Y" ? undefined : ""} data-aqui={y === v ? "" : undefined} aria-label={`${y.codigo.startsWith("S/") ? "Projeto" : "Resolução"} ${y.codigo}, ${y.assunto}, ${RESULTADO[y.resultado]}`} onClick={() => setV(y)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setV(y); }} />)}</div>}</div>)}
          <p className="ou-legenda"><span data-r="U">unanimidade</span><span data-r="M">maioria</span><span data-r="V">veto</span></p>
        </div>
        <div className="ou-voto" key={v.codigo} aria-live="polite">
          <p className="ou-voto-dia">{porExtenso(v.dia)}</p><h3 lang={v.ingles ? "en" : undefined}>{v.assunto}</h3>
          <p><a href={v.url}>{v.codigo.startsWith("S/") ? `Projeto ${v.codigo}` : `Resolução ${v.codigo}`}</a>, {RESULTADO[v.resultado]}.</p>
          <dl><div><dt>Portugal</dt><dd>{VOTO[v.voto]}</dd></div>{v.contra.length > 0 && <div><dt>Contra</dt><dd>{lista(v.contra)}</dd></div>}{v.abstencoes.length > 0 && <div><dt>Abstenções</dt><dd>{lista(v.abstencoes)}</dd></div>}</dl>
        </div>
      </div>
      <h3 className="ou-vetos-titulo">Quem usou o veto desde 1946</h3>
      <p className="org-abre">Só cinco países o têm, e um chega para travar uma proposta. Já caíram assim {total}, algumas com mais do que um veto.</p>
      <ul className="ou-vetos">{vetos.map(([iso, nome, n], k) => <li key={iso} style={{ "--v": n / maior, "--k": k } as React.CSSProperties}><BandeiraPais pais={iso} largura={34} redonda /><b>{nome}</b><span><i /></span><strong>{n}</strong></li>)}</ul>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
