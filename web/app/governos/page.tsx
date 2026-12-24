import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Governos } from "@/components/governos/Governos";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoGovernos } from "@/lib/cartoes/politica";
import { analiseGovernos, dadosGovernos } from "@/lib/governos";
import { dataLonga } from "@/lib/periodos";

import "../parlamento/parlamento.css";
import "./governos.css";

export const metadata: Metadata = {
  title: "Quem passou pelo Governo: ministros e secretários de Estado desde 2015",
  description: "O Conselho de Ministros em cada data em que mudou, quem ocupou cada pasta, o percurso de cada governante e quanto tempo ficou, do XXI Governo Constitucional até hoje.",
  alternates: { canonical: "/governos" },
};

export default function PaginaGovernos() {
  const d = dadosGovernos();
  if (!d) notFound();
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-governos">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <Link href="/parlamento">Parlamento</Link>
          </nav>
          <PartilharPagina cartao={cartaoGovernos(d)} />
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="governos" tamanho={72} classe="tema-icone" />
          <h1>Quem passou pelo Governo</h1>
          <p className="tema-resumo">Os primeiros-ministros, ministros e secretários de Estado dos {d.governos.length} Governos desde novembro de 2015: quem entrou, quem saiu, para que pasta e por quanto tempo.</p>
        </header>
        <Governos d={d} />
        <section className="parlamento-seccao" aria-labelledby="gvn-analise">
          <TituloSeccao id="gvn-analise">Em resumo<Info sobre="esta análise">Frases escritas automaticamente a partir dos dados, com regras fixas. Só contam os Governos desde 26 de novembro de 2015.</Info></TituloSeccao>
          <Analise itens={analiseGovernos(d)} />
          <p className="parlamento-nota">Fonte: Portal do Governo.</p>
        </section>
        <p className="parlamento-fonte"><span>Fonte: <a href="https://portugal.gov.pt/" rel="noopener">Portal do Governo</a>, páginas de cada cargo. Lido a {dataLonga(d.atualizado.slice(0, 10))}. Fotografias: Portal do Governo e Assembleia da República; as dos antigos primeiros-ministros estão em <Link href="/fontes#fotografias">Fontes</Link>. Correções ao portal: a saída de Eduardo Cabrita a 4 de dezembro de 2021 (Decreto do Presidente da República n.º 88/2021) e o cargo de João Pedro Matos Fernandes como ministro do Ambiente de 2015 a 2018, <a href="https://portugal.gov.pt/pt/gc21/comunicacao/noticias/novo-ministro-do-ambiente-e-da-transicao-energetica" rel="noopener">confirmado no mesmo portal</a>; e três secretárias de Estado que o portal regista como homens.</span></p>
      </div>
    </Pagina>
  );
}
