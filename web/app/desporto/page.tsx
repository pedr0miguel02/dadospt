import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Desporto } from "@/components/desporto/Desporto";
import { Medalhas } from "@/components/desporto/Medalhas";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoDesporto } from "@/lib/cartoes/pessoas";
import { analiseDesporto, dadosDesporto, dadosMedalhas } from "@/lib/desporto";

import "../parlamento/parlamento.css";
import "./desporto.css";
import "./medalhas.css";

export const metadata: Metadata = {
  title: "Desporto em Portugal: medalhas olímpicas e praticantes federados",
  description: "As medalhas de Portugal nos Jogos Olímpicos, desde 1924, com os atletas, as provas e as marcas, e os praticantes de cada modalidade federada desde 2004, por sexo e distrito.",
  alternates: { canonical: "/desporto" },
};

export default function PaginaDesporto() {
  const d = dadosDesporto();
  const m = dadosMedalhas();
  if (!d || !m) notFound();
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
          <h1>Desporto</h1>
          <p className="tema-resumo">As medalhas de Portugal nos Jogos Olímpicos e os praticantes inscritos nas federações desportivas, por modalidade, sexo e distrito.</p>
        </header>
        <Medalhas d={m} />
        <Desporto d={d} />
        <section className="parlamento-seccao" aria-labelledby="dsp-analise">
          <TituloSeccao id="dsp-analise">Principais resultados<Info sobre="esta análise">Textos gerados automaticamente a partir dos dados, com regras fixas.</Info></TituloSeccao>
          <Analise itens={analiseDesporto(d, m)} />
          <p className="parlamento-nota">Fontes: INE, com dados do Instituto Português do Desporto e Juventude, e Comité Olímpico de Portugal.</p>
        </section>
        <p className="parlamento-fonte"><span>Fontes: <a href={m.url} rel="noopener">Comité Olímpico de Portugal</a>; <a href="https://stacy.olympics.com/tokyo-2020/olympic-games/en/results/all-sports/noc-medalist-by-sport-portugal.htm" rel="noopener">Comité Olímpico Internacional</a>, resultados de Tóquio 2020; <a href={d.url} rel="noopener">INE, com dados do Instituto Português do Desporto e Juventude</a>.</span></p>
      </div>
    </Pagina>
  );
}
