"use client";

/**
 * As propostas de alteração aprovadas, com filtros por partido e por tema e 20 de cada vez.
 */
import { useMemo, useState } from "react";

import { ListaPendente } from "@/components/ListaPendente";

import type { PropostaAprovada } from "@/lib/orcamento";
import { GrupoChip } from "@/components/parlamento/SimboloGrupo";

const POR_PAGINA = 20;

export function ListaAprovadas({ lista, partidos, temas }: { lista: PropostaAprovada[]; partidos: string[]; temas: string[] }) {
  const [partido, setPartido] = useState("");
  const [tema, setTema] = useState("");
  const [quantas, setQuantas] = useState(POR_PAGINA);
  const filtradas = useMemo(
    () => lista.filter((p) => (!partido || p.partidos.includes(partido)) && (!tema || p.temas.includes(tema))),
    [lista, partido, tema],
  );
  const mudar = (f: (v: string) => void) => (v: string) => {
    f(v);
    setQuantas(POR_PAGINA);
  };
  return (
    <div className="oe-aprovadas">
      <div className="oe-filtros">
        <ListaPendente
          rotulo="Partido"
          valor={partido}
          onMudar={mudar(setPartido)}
          opcoes={[{ valor: "", rotulo: "Todos" }, ...partidos.map((p) => ({ valor: p, rotulo: p }))]}
        />
        <ListaPendente
          rotulo="Tema"
          valor={tema}
          onMudar={mudar(setTema)}
          opcoes={[{ valor: "", rotulo: "Todos" }, ...temas.map((t) => ({ valor: t, rotulo: t }))]}
        />
        <p className="oe-filtros-conta" aria-live="polite">
          {filtradas.length.toLocaleString("pt-PT")} {filtradas.length === 1 ? "proposta" : "propostas"}
        </p>
      </div>
      <ul className="oe-lista">
        {filtradas.slice(0, quantas).map((p) => (
          <li key={p.numero}>
            <span className="oe-lista-numero">{p.numero}</span>
            <span className="oe-lista-texto">
              {p.url ? <a href={p.url} rel="noopener">{p.assunto}</a> : <b>{p.assunto}</b>}
              <small>{p.temas.join(", ")}{p.estado.includes("Plenário") ? ", aprovada no plenário" : p.estado.includes("Parcialmente") ? ", aprovada em parte" : ""}</small>
            </span>
            <span className="oe-lista-partidos">
              {p.partidos.map((s) => <GrupoChip key={s} sigla={s} />)}
            </span>
          </li>
        ))}
      </ul>
      {quantas < filtradas.length && (
        <button type="button" className="oe-mais" onClick={() => setQuantas((q) => q + POR_PAGINA)}>
          Mostrar mais {Math.min(POR_PAGINA, filtradas.length - quantas)}
        </button>
      )}
    </div>
  );
}
