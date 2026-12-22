"use client";

/** Os deputados em funções, por nome, círculo eleitoral e partido, com a fotografia oficial e a cor do grupo parlamentar. */
import { useMemo, useState } from "react";

import { CampoEscolha, CampoProcura, PainelFiltros, type Escolhido } from "@/components/filtros/Filtros";
import { limparTexto, procurador, useFiltros } from "@/components/filtros/useFiltros";

import { Avatar, ChipGrupo, type Deputado, type Grupo } from "./comum";

const INICIO = { deputado: "", circulo: "", partido: "" };
const PRIMEIROS = 24;

export function Deputados({ lista, circulos, grupos }: { lista: Deputado[]; circulos: { nome: string; lugares: number }[]; grupos: Grupo[] }) {
  const nomes = useMemo(() => Object.fromEntries(grupos.map((g) => [g.sigla, g.nome])), [grupos]);
  const ordemGrupo = useMemo(() => new Map(grupos.map((g, k) => [g.sigla, k])), [grupos]);
  const { f, mudar, limpar, ativos } = useFiltros(INICIO);
  const [todos, setTodos] = useState(false);
  const circulo = f.circulo;
  const acha = procurador(f.deputado);
  const doCirculo = lista.filter((d) => (!circulo || d.circulo === circulo) && (!f.partido || d.grupo === f.partido) && (!f.deputado || acha(limparTexto(d.nome)))).sort((a, b) => (ordemGrupo.get(a.grupo) ?? 99) - (ordemGrupo.get(b.grupo) ?? 99) || a.nome.localeCompare(b.nome, "pt"));
  const porGrupo = grupos.map((g) => ({ g, n: doCirculo.filter((d) => d.grupo === g.sigla).length })).filter((x) => x.n);
  const opcoes = circulos.map((c) => ({
    valor: c.nome,
    rotulo: c.nome, quantos: c.lugares,
    grupo: ["Europa", "Fora da Europa"].includes(c.nome) ? "Emigração" : ["Açores", "Madeira"].includes(c.nome) ? "Regiões autónomas" : "Continente",
  }));
  const nomesF: Partial<Record<keyof typeof INICIO, string>> = { deputado: `«${f.deputado}»`, circulo, partido: f.partido === "Ninsc" ? "Não inscritos" : f.partido };
  const escolhidos: Escolhido[] = ativos.filter((k) => nomesF[k]).map((k) => ({ chave: k, texto: nomesF[k]!, tirar: () => mudar({ [k]: "" }) }));
  const onde = !circulo ? "" : circulo === "Fora da Europa" ? " por fora da Europa" : ` por ${circulo}`;
  return (
    <div className="deputados">
      <div className="deputados-topo">
        <PainelFiltros
          rotulo="Filtrar os deputados" escolhidos={escolhidos} aoLimpar={limpar}
          procura={<CampoProcura rotulo="Procurar" valor={f.deputado} exemplo="Nome do deputado" aoMudar={(deputado) => mudar({ deputado })} />}
        >
          <CampoEscolha rotulo="Círculo eleitoral" valor={circulo} opcoes={[{ valor: "", rotulo: "Todos" }, ...opcoes]} aoMudar={(c) => mudar({ circulo: c })} />
          <CampoEscolha rotulo="Partido" valor={f.partido} opcoes={[{ valor: "", rotulo: "Todos" }, ...grupos.map((g) => ({ valor: g.sigla, rotulo: g.sigla === "Ninsc" ? "Não inscritos" : g.sigla, quantos: lista.filter((d) => d.grupo === g.sigla).length }))]} aoMudar={(partido) => mudar({ partido })} />
        </PainelFiltros>
        <div className="deputados-resumo" aria-live="polite">
          <p className="deputados-total"><b>{doCirculo.length}</b> {doCirculo.length === 1 ? "deputado" : "deputados"}{circulo && (doCirculo.length === 1 ? " eleito" : " eleitos")}{onde}</p>
          <span className="deputados-barra" aria-hidden="true">
            {porGrupo.map((x) => <span key={x.g.sigla} data-gp={x.g.sigla} style={{ flexGrow: x.n }} title={`${x.g.sigla}: ${x.n}`} />)}
          </span>
          <span className="deputados-siglas">
            {porGrupo.map((x) => <span key={x.g.sigla}><ChipGrupo g={x.g.sigla} nomes={nomes} /> {x.n}</span>)}
          </span>
        </div>
      </div>
      <ul className="deputados-grelha">
        {(todos ? doCirculo : doCirculo.slice(0, PRIMEIROS)).map((d) => (
          <li key={d.id || d.nome}>
            <Avatar nome={d.nome} grupo={d.grupo} tamanho={72} foto={d.foto ? d.id : null} />
            <span className="deputado-nome">{d.nome}</span>
            <ChipGrupo g={d.grupo} nomes={nomes} />
          </li>
        ))}
      </ul>
      {doCirculo.length === 0 && <p className="votacoes-vazio">Nenhum deputado com estes filtros.</p>}
      {!todos && doCirculo.length > PRIMEIROS && <button type="button" className="botao-secundario votacoes-mais" onClick={() => setTodos(true)} data-sem-imagem="">Mostrar os {doCirculo.length} deputados</button>}
    </div>
  );
}
