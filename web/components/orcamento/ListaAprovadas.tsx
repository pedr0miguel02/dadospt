"use client";

/**
 * As propostas de alteração aprovadas, com procura e filtros por partido e por tema e 20 de cada vez.
 */
import { useMemo, useState } from "react";

import { CampoEscolha, CampoProcura, PainelFiltros, type Escolhido } from "@/components/filtros/Filtros";
import { limparTexto, procurador, useFiltros } from "@/components/filtros/useFiltros";

import type { PropostaAprovada } from "@/lib/orcamento";
import { GrupoChip } from "@/components/parlamento/SimboloGrupo";

const POR_PAGINA = 20;
const INICIO = { proposta: "", partido: "", assunto: "" };

export function ListaAprovadas({ lista, partidos, temas }: { lista: PropostaAprovada[]; partidos: string[]; temas: string[] }) {
  const { f, mudar, limpar, ativos } = useFiltros(INICIO);
  const [quantas, setQuantas] = useState(POR_PAGINA);
  const filtradas = useMemo(() => {
    const acha = procurador(f.proposta);
    return lista.filter((p) => (!f.partido || p.partidos.includes(f.partido)) && (!f.assunto || p.temas.includes(f.assunto)) && (!f.proposta || acha(limparTexto(`${p.numero} ${p.assunto} ${p.temas.join(" ")}`))));
  }, [lista, f]);
  const por = (novo: Partial<typeof INICIO>) => { mudar(novo); setQuantas(POR_PAGINA); };
  const nomes: Record<keyof typeof INICIO, string> = { proposta: `«${f.proposta}»`, partido: f.partido, assunto: f.assunto };
  const escolhidos: Escolhido[] = ativos.map((k) => ({ chave: k, texto: nomes[k], tirar: () => por({ [k]: "" }) }));
  return (
    <div className="oe-aprovadas">
      <PainelFiltros
        rotulo="Filtrar as propostas" escolhidos={escolhidos} aoLimpar={limpar}
        procura={<CampoProcura rotulo="Procurar" valor={f.proposta} exemplo="Propinas, portagens, bombeiros…" aoMudar={(proposta) => por({ proposta })} />}
        conta={<b>{filtradas.length.toLocaleString("pt-PT", { useGrouping: "always" })} {filtradas.length === 1 ? "proposta" : "propostas"}</b>}
      >
        <CampoEscolha rotulo="Partido" valor={f.partido} opcoes={[{ valor: "", rotulo: "Todos" }, ...partidos.map((p) => ({ valor: p, rotulo: p, quantos: lista.filter((x) => x.partidos.includes(p)).length }))]} aoMudar={(partido) => por({ partido })} />
        <CampoEscolha rotulo="Tema" valor={f.assunto} opcoes={[{ valor: "", rotulo: "Todos" }, ...temas.map((t) => ({ valor: t, rotulo: t, quantos: lista.filter((x) => x.temas.includes(t)).length }))]} aoMudar={(assunto) => por({ assunto })} />
      </PainelFiltros>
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
