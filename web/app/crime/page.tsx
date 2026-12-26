import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Crime } from "@/components/crime/Crime";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoCrime } from "@/lib/cartoes/pessoas";
import { analiseCrime, anosCrime, crimeNoConcelho, crimeNoMapa, crimeNoPais, dadosCrime } from "@/lib/crime";
import { dataLonga } from "@/lib/periodos";
import { concelhos } from "@/lib/territorio";

import "./crime.css";

export const metadata: Metadata = {
  title: "Criminalidade em Portugal: crimes registados em cada concelho",
  description: "Crimes registados em cada concelho desde 2011, por tipo e por mil habitantes, características das vítimas e dos suspeitos, condenações e população prisional.",
  alternates: { canonical: "/crime" },
};

export default async function PaginaCrime() {
  const d = dadosCrime();
  if (!d) notFound();
  const nomes = (await concelhos()).map((c) => [c.codigo, c.nome] as [string, string]), nome = new Map(nomes), anos = anosCrime(d), pais = crimeNoPais(d), u = anos.length - 1;
  return (
    <Pagina>
      <div className="pagina-crime">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/justica-e-seguranca">Justiça e segurança</Link></nav>
          <PartilharPagina cartao={cartaoCrime(pais, anos)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="crime" tamanho={72} classe="tema-icone" />
          <h1>Criminalidade</h1>
          <p className="tema-resumo">Em {anos[u]} registaram‑se {pais.n.total[u]!.toLocaleString("pt-PT", { useGrouping: "always" })} crimes em Portugal. Esta página mostra os tipos de crime, os valores de cada concelho, as vítimas, os condenados e os reclusos. <Info sobre="estes dados">São as estatísticas da Direção-Geral da Política de Justiça e dos serviços prisionais, publicadas pelo INE. Referem-se aos crimes registados e não aos cometidos: um aumento pode resultar de mais crimes, mais queixas ou mais fiscalização.</Info>
          </p>
        </header>
        <Crime anos={anos} inicial={crimeNoMapa(d, "total")} pais={pais} nacionais={d.nacionais} nomes={nomes} primeiro={{ codigo: "1106", dados: crimeNoConcelho(d, "1106") }} frases={<section aria-labelledby="cri-frases"><TituloSeccao id="cri-frases">Principais resultados</TituloSeccao><Analise itens={analiseCrime(d, (m) => nome.get(m) ?? m)} /></section>} />
        <p className="parlamento-nota nota-fim">Fonte: <a href={d.url}>{d.fonte}</a> e da Direção-Geral de Reinserção e Serviços Prisionais. Lido a {dataLonga(d.atualizado.slice(0, 10))}. Mais indicadores em <Link href="/temas/justica-e-seguranca">Justiça e segurança</Link>.</p>
      </div>
    </Pagina>
  );
}
