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
  title: "O desporto federado: praticantes de cada modalidade desde 2004",
  description: "Quantas pessoas praticam futebol, natação, voleibol, andebol e as outras modalidades federadas, ano a ano, quantas são mulheres, os clubes, treinadores e árbitros, e como cresceu cada distrito.",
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
          <h1>O país em campo</h1>
          <p className="tema-resumo">Quantas pessoas estão inscritas em cada modalidade desportiva, quantas são mulheres, com que clubes, treinadores e árbitros, e onde o desporto mais cresceu.</p>
        </header>
        <Desporto d={d} />
        <section className="parlamento-seccao" aria-labelledby="dsp-analise">
          <TituloSeccao id="dsp-analise">Em resumo<Info sobre="esta análise">Frases escritas automaticamente a partir dos dados, com regras fixas.</Info></TituloSeccao>
          <Analise itens={analiseDesporto(d)} />
          <p className="parlamento-nota">Fonte: INE, com dados do Instituto Português do Desporto e Juventude.</p>
        </section>
        <p className="parlamento-fonte"><span>Fonte: <a href={d.url} rel="noopener">INE, com dados do Instituto Português do Desporto e Juventude</a>.</span></p>
      </div>
    </Pagina>
  );
}
