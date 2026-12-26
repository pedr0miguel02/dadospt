import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ContasEstado } from "@/components/contasEstado/ContasEstado";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { dadosContasEstado } from "@/lib/contasEstado";
import { cartaoContasEstado } from "@/lib/cartoes/dinheiro";
import { PAISES_UE } from "@/lib/paisesUE";
import { dataLonga } from "@/lib/periodos";

import "@/components/graficos/graficos.css";
import "./contas-estado.css";

export const metadata: Metadata = {
  title: "Contas do Estado: receitas e despesas desde 1995",
  description: "Impostos, contribuições e outras receitas do Estado, e despesa em saúde, educação, pensões e outras funções, em cada ano desde 1995, com comparação entre os 27 países da União Europeia.",
  alternates: { canonical: "/contas-do-estado" },
};

export default function ContasDoEstado() {
  const d = dadosContasEstado();
  if (!d) notFound();
  return (
    <Pagina>
      <div className="pagina-contas-estado">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link></nav>
          <PartilharPagina cartao={cartaoContasEstado(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="contas-do-estado" tamanho={72} classe="tema-icone" />
          <h1>Contas do Estado</h1>
          <p className="tema-resumo">Receitas e despesas das administrações públicas em cada ano desde {d.anos[0]}, por tipo de imposto e por função. <Info sobre="estes valores">
              Nesta página, «Estado» é o conjunto das administrações públicas: a administração central, as regiões, as autarquias e a Segurança Social, em contas nacionais. A despesa por função
              segue a classificação internacional COFOG. «Outros impostos» são a diferença entre o total publicado e os impostos apresentados em separado. O total por função e o total da despesa
              são publicados em tabelas diferentes e podem ter diferenças muito pequenas.
            </Info>
          </p>
        </header>
        <ContasEstado dados={d} nomes={Object.fromEntries(PAISES_UE.map((p) => [p.codigo, p.nome]))} />
        <p className="parlamento-nota nota-fim">
          Fonte: Eurostat, <a href={d.urls.gov_10a_exp}>despesa por função</a>, <a href={d.urls.gov_10a_taxag}>impostos e contribuições</a> e <a href={d.urls.gov_10a_main}>receita e despesa</a>. Lido a {dataLonga(d.atualizado.slice(0, 10))}. O orçamento de cada ano está no{" "}
          <Link href="/orcamento">Orçamento do Estado</Link>.
        </p>
      </div>
    </Pagina>
  );
}
