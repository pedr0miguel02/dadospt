"use client";

/** Os deputados em funções de cada círculo eleitoral, com a fotografia oficial e a cor do grupo parlamentar. */
import { useMemo, useState } from "react";

import { ListaPendente } from "@/components/ListaPendente";

import { Avatar, ChipGrupo, type Deputado, type Grupo } from "./comum";

export function Deputados({ lista, circulos, grupos }: { lista: Deputado[]; circulos: { nome: string; lugares: number }[]; grupos: Grupo[] }) {
  const nomes = useMemo(() => Object.fromEntries(grupos.map((g) => [g.sigla, g.nome])), [grupos]);
  const ordemGrupo = useMemo(() => new Map(grupos.map((g, k) => [g.sigla, k])), [grupos]);
  const [circulo, setCirculo] = useState("Lisboa");
  const doCirculo = lista.filter((d) => d.circulo === circulo).sort((a, b) => (ordemGrupo.get(a.grupo) ?? 99) - (ordemGrupo.get(b.grupo) ?? 99) || a.nome.localeCompare(b.nome, "pt"));
  const porGrupo = grupos.map((g) => ({ g, n: doCirculo.filter((d) => d.grupo === g.sigla).length })).filter((x) => x.n);
  const opcoes = circulos.map((c) => ({
    valor: c.nome,
    rotulo: `${c.nome} (${c.lugares})`,
    grupo: ["Europa", "Fora da Europa"].includes(c.nome) ? "Emigração" : ["Açores", "Madeira"].includes(c.nome) ? "Regiões autónomas" : "Continente",
  }));
  return (
    <div className="deputados">
      <div className="deputados-topo">
        <div className="deputados-escolha">
          <span className="votacoes-rotulo">Círculo eleitoral</span>
          <ListaPendente rotulo="Círculo eleitoral" mostrarRotulo={false} opcoes={opcoes} valor={circulo} onMudar={setCirculo} procurar />
        </div>
        <div className="deputados-resumo" aria-live="polite">
          <p className="deputados-total"><b>{doCirculo.length}</b> {doCirculo.length === 1 ? "deputado eleito" : "deputados eleitos"} por {circulo === "Fora da Europa" ? "fora da Europa" : circulo}</p>
          <span className="deputados-barra" aria-hidden="true">
            {porGrupo.map((x) => <span key={x.g.sigla} data-gp={x.g.sigla} style={{ flexGrow: x.n }} title={`${x.g.sigla}: ${x.n}`} />)}
          </span>
          <span className="deputados-siglas">
            {porGrupo.map((x) => <span key={x.g.sigla}><ChipGrupo g={x.g.sigla} nomes={nomes} /> {x.n}</span>)}
          </span>
        </div>
      </div>
      <ul className="deputados-grelha">
        {doCirculo.map((d) => (
          <li key={d.id || d.nome}>
            <Avatar nome={d.nome} grupo={d.grupo} tamanho={72} foto={d.foto ? d.id : null} />
            <span className="deputado-nome">{d.nome}</span>
            <ChipGrupo g={d.grupo} nomes={nomes} />
          </li>
        ))}
      </ul>
    </div>
  );
}
