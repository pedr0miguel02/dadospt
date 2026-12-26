import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Creches } from "@/components/creches/Creches";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoCreches } from "@/lib/cartoes/pais";
import { analiseCreches, dadosCreches } from "@/lib/crechesDados";
import { dataLonga } from "@/lib/periodos";
import { concelhos } from "@/lib/territorio";

import "../parlamento/parlamento.css";
import "./creches.css";

export const metadata: Metadata = {
  title: "Creches e lares: lugares em cada concelho",
  description: "Lugares em creches por cada 100 crianças e em lares por cada 100 pessoas com 65 ou mais anos, em cada concelho do continente, desde 2010, com a taxa de ocupação e o tipo de entidade.",
  alternates: { canonical: "/creches-e-lares" },
};

export default async function PaginaCreches() {
  const d = dadosCreches();
  if (!d) notFound();
  const todos = await concelhos(), nomes = Object.fromEntries(todos.map((c) => [c.codigo, c.nome]));
  const lista = todos.filter((c) => d.concelhos[c.codigo]).map((c) => [c.codigo, c.nome] as [string, string]);
  return (
    <Pagina>
      <div className="pagina-creches">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/protecao-social">Proteção social</Link></nav>
          <PartilharPagina cartao={cartaoCreches(d, nomes)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="creches-e-lares" tamanho={72} classe="tema-icone" />
          <h1>Creches e lares</h1>
          <p className="tema-resumo">Lugares em creches, lares, centros de dia e apoio domiciliário em cada concelho do continente. <Info sobre="estes números">São os lugares existentes, ocupados ou não, a 31 de dezembro de cada ano. Na taxa por 100 crianças estão incluídos os lugares das amas. Nem todas as famílias procuram uma creche e a maioria das pessoas mais velhas vive em casa própria: uma taxa inferior a 100 não significa que exista a mesma procura por satisfazer. A Carta Social não publica as listas de espera.</Info>
          </p>
        </header>
        <Creches anos={d.anos} nomes={lista} continente={d.continente} redes={d.redes} semTaxa={d.sem_taxa} />
        <section className="cre-seccao" aria-labelledby="cre-frases"><TituloSeccao id="cre-frases" fonte="Carta Social">Principais resultados</TituloSeccao><Analise itens={analiseCreches(d, nomes)} /></section>
        <p className="parlamento-nota nota-fim">
          Fonte: <a href={d.url}>Carta Social</a>, do Ministério do Trabalho, Solidariedade e Segurança Social; população, estimativas do INE. Lido a {dataLonga(d.lido.slice(0, 10))}. A meta europeia consta do{" "}
          <a href="https://www.cartasocial.pt/documents/10182/13834/Relat%C3%B3rio+2024/97570b8c-ac2f-44fa-8633-fd26e3f69deb">relatório de 2024</a>. Ver também <Link href="/seguranca-social">Segurança Social</Link>.
        </p>
      </div>
    </Pagina>
  );
}
