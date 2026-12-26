import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { Tribunais } from "@/components/tribunais/Tribunais";
import { cartaoTribunais } from "@/lib/cartoes/pessoas";
import { analiseTribunais, dadosTribunais, total } from "@/lib/tribunais";

import "../parlamento/parlamento.css";
import "./tribunais.css";

export const metadata: Metadata = {
  title: "Tribunais: processos pendentes, duração e pessoal",
  description: "Processos entrados, pendentes e findos nos tribunais judiciais desde 1990, duração média em cada comarca e percentagem de juízas. Dados do INE e do Ministério da Justiça.",
  alternates: { canonical: "/tribunais" },
};

export default function PaginaTribunais() {
  const d = dadosTribunais();
  if (!d) notFound();
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-tribunais">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <Link href="/temas/justica-e-seguranca">Justiça e segurança</Link>
          </nav>
          <PartilharPagina cartao={cartaoTribunais(d, total(d, "pendentes"))} />
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="tribunais" tamanho={72} classe="tema-icone" />
          <h1>Tribunais</h1>
          <p className="tema-resumo">Processos entrados, pendentes e findos nos tribunais judiciais, duração média em cada comarca e número de magistrados e funcionários.</p>
        </header>
        <Tribunais d={d} />
        <section className="parlamento-seccao" aria-labelledby="trb-analise">
          <TituloSeccao id="trb-analise">Principais resultados<Info sobre="esta análise">Textos gerados automaticamente a partir dos dados, com regras fixas.</Info></TituloSeccao>
          <Analise itens={analiseTribunais(d)} />
          <p className="parlamento-nota">Fonte: INE, com dados da Direção-Geral da Política de Justiça.</p>
        </section>
        <p className="parlamento-fonte">
          <span>
            Fonte: <a href={d.url} rel="noopener">INE, com dados da Direção-Geral da Política de Justiça</a>. Os concelhos de cada comarca são os da Lei
            n.º 62/2013 e do Decreto-Lei n.º 49/2014. Os crimes registados pelas polícias, os condenados e os reclusos estão em <Link href="/crime">Crime</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
