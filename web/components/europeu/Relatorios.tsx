"use client";

/** Os relatórios de que os eurodeputados portugueses foram relatores, com a ligação para o texto. */
import { useState } from "react";

import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { TituloSeccao } from "@/components/TituloSeccao";
import { slugMep, urlDoc } from "@/lib/europeu";
import type { RelatorioPT } from "@/lib/europeuDados";
import { dataLonga } from "@/lib/periodos";

import { Retrato } from "./pecas";

export function Relatorios({ lista }: { lista: RelatorioPT[] }) {
  const [todos, setTodos] = useState(false), N = 8;
  return (
    <section className="eur-relatorios" aria-labelledby="eur-autores">
      <TituloSeccao id="eur-autores" fonte="Parlamento Europeu (dados abertos)">Relatórios de eurodeputados portugueses<Info sobre="os relatores">Quando o Parlamento Europeu analisa um texto, a comissão escolhe um relator, que o negoceia com os outros grupos e o apresenta em plenário. A lista mostra os relatórios já entregues ao plenário nesta legislatura com um relator português.</Info></TituloSeccao>
      <ul>{(todos ? lista : lista.slice(0, N)).map((r) => (
        <li key={r.doc}>
          <div className="eur-rel-quem">{r.quem.map((m) => <Link key={m.id} href={`/parlamento-europeu/${slugMep(m.nome)}`}><Retrato nome={m.nome} partido={m.partido} foto={m.foto} tamanho={50} /><span>{m.nome}</span></Link>)}</div>
          <a href={urlDoc(r.doc) ?? undefined} className="eur-rel-titulo">{r.titulo}</a>
          <small>{r.comissao}, {dataLonga(r.data)}</small>
        </li>))}
      </ul>
      {lista.length > N && !todos && <button type="button" className="botao-secundario eur-mais" data-sem-imagem="" onClick={() => setTodos(true)}>Mostrar os {lista.length}</button>}
    </section>
  );
}
