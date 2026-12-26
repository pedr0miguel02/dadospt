import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Desporto } from "@/components/desporto/Desporto";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoDesporto } from "@/lib/cartoes/pessoas";
import { analiseDesporto, dadosDesporto } from "@/lib/desporto";

import "../parlamento/parlamento.css";
import "./desporto.css";

export const metadata: Metadata = {
  title: "Desporto federado em Portugal: praticantes desde 2004",
  description: "Praticantes de futebol, natação, voleibol, andebol e das restantes modalidades federadas, em cada ano desde 2004, por sexo e distrito, com o número de clubes, treinadores e árbitros.",
  alternates: { canonical: "/desporto" },
};

export default function PaginaDesporto() {
  const d = dadosDesporto();
  if (!d) notFound();
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-desporto">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <Link href="/temas/cultura-e-desporto">Cultura e desporto</Link>
          </nav>
          <PartilharPagina cartao={cartaoDesporto(d)} />
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="desporto" tamanho={72} classe="tema-icone" />
          <h1>Desporto federado</h1>
          <p className="tema-resumo">Praticantes inscritos em cada modalidade, por sexo, idade e distrito, e número de clubes, treinadores e árbitros.</p>
        </header>
        <Desporto d={d} />
        <section className="parlamento-seccao" aria-labelledby="dsp-analise">
          <TituloSeccao id="dsp-analise">Principais resultados<Info sobre="esta análise">Textos gerados automaticamente a partir dos dados, com regras fixas.</Info></TituloSeccao>
          <Analise itens={analiseDesporto(d)} />
          <p className="parlamento-nota">Fonte: INE, com dados do Instituto Português do Desporto e Juventude.</p>
        </section>
        <p className="parlamento-fonte"><span>Fonte: <a href={d.url} rel="noopener">INE, com dados do Instituto Português do Desporto e Juventude</a>.</span></p>
      </div>
    </Pagina>
  );
}
