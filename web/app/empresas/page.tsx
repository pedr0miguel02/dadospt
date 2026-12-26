import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Evolucao, Insolvencias, NaEuropa, PorConcelho, PorSetor } from "@/components/empresas/Empresas";
import { Rua } from "@/components/empresas/Rua";
import { IconeTema } from "@/components/IconeTema";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoEmpresas } from "@/lib/cartoes/pais";
import { analiseEmpresas, dadosEmpresas } from "@/lib/empresasDados";
import { populacao } from "@/lib/estradasDados";
import { PAISES_UE } from "@/lib/paisesUE";
import { dataLonga } from "@/lib/periodos";
import { concelhos } from "@/lib/territorio";

import "../parlamento/parlamento.css";
import "./empresas.css";

export const metadata: Metadata = {
  title: "Criação e encerramento de empresas em Portugal",
  description: "Empresas constituídas, dissolvidas e insolventes em cada mês e em cada concelho, por atividade, e percentagem das que continuam ativas ao fim de três anos, com dados do INE e do Eurostat.",
  alternates: { canonical: "/empresas" },
};

export default async function PaginaEmpresas() {
  const d = dadosEmpresas();
  if (!d) notFound();
  const nomes = Object.fromEntries((await concelhos()).map((c) => [c.codigo, c.nome])), p = populacao().v, ano = Object.keys(p).sort().at(-1)!, INE = "INE, com dados da DGPJ";
  return (
    <Pagina>
      <div className="pagina-empresas">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/empresas">Empresas</Link></nav>
          <PartilharPagina cartao={cartaoEmpresas(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="criacao-empresas" tamanho={72} classe="tema-icone" />
          <h1>Criação e encerramento de empresas</h1>
          <p className="tema-resumo">Empresas constituídas, dissolvidas e insolventes, por atividade e concelho, e percentagem das que continuam ativas nos primeiros anos.</p>
        </header>
        <Rua s={d.sobrevivencia} />
        <Evolucao r={d.registos} fonte={INE} />
        <PorConcelho r={d.registos} nomes={nomes} pop={p[ano]} fonte={INE} />
        <PorSetor d={d} fonte={INE} />
        <Insolvencias d={d.insolvencias} fonte={INE} />
        <NaEuropa s={d.sobrevivencia} nomes={Object.fromEntries(PAISES_UE.map((x) => [x.codigo, x.nome]))} />
        <section className="emp-seccao" aria-labelledby="emp-frases"><TituloSeccao id="emp-frases" fonte="INE, com dados da DGPJ, e Eurostat">Principais resultados</TituloSeccao><Analise itens={analiseEmpresas(d, nomes)} /></section>
        <p className="parlamento-nota nota-fim">
          Fontes: INE, com dados da Direção‑Geral da Política de Justiça, pessoas coletivas <a href="https://www.ine.pt/xportal/xmain?xpid=INE&xpgid=ine_indicadores&indOcorrCod=0012244&contexto=bd&selTab=tab2">constituídas</a>, <a href="https://www.ine.pt/xportal/xmain?xpid=INE&xpgid=ine_indicadores&indOcorrCod=0012245&contexto=bd&selTab=tab2">dissolvidas</a> e <a href="https://www.ine.pt/xportal/xmain?xpid=INE&xpgid=ine_indicadores&indOcorrCod=0012772&contexto=bd&selTab=tab2">insolvências</a>, e população residente; Eurostat, <a href="https://ec.europa.eu/eurostat/databrowser/view/bd_size/default/table">demografia das empresas</a>. Lidos a {dataLonga(d.atualizado.slice(0, 10))}.
        </p>
      </div>
    </Pagina>
  );
}
