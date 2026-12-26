import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Cinema } from "@/components/cinema/Cinema";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoCinema } from "@/lib/cartoes/pessoas";
import { analiseCinema, dadosCinema } from "@/lib/cinema";
import { dataLonga } from "@/lib/periodos";

import "./cinema.css";

export const metadata: Metadata = {
  title: "Cinema em Portugal: espectadores, salas e filmes desde 1950",
  description: "Bilhetes de cinema vendidos em cada ano desde 1950, número de salas, país de origem dos filmes e espectadores de cada região, por mês.",
  alternates: { canonical: "/cinema" },
};

export default function PaginaCinema() {
  const d = dadosCinema();
  if (!d) notFound();
  const { fonte, url, atualizado, ...dados } = d;
  return (
    <Pagina>
      <div className="pagina-cinema">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/cultura-e-desporto">Cultura e desporto</Link></nav>
          <PartilharPagina cartao={cartaoCinema(dados)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="cinema" tamanho={72} classe="tema-icone" />
          <h1>Cinema</h1>
          <p className="tema-resumo">Bilhetes vendidos em cada ano desde 1950, número de salas e país de origem dos filmes. <Info sobre="estes dados">São as Estatísticas da Cultura do INE, com os registos das salas recolhidos pelo Instituto do Cinema e do Audiovisual. Incluem apenas as sessões comerciais em sala, sem as plataformas, a televisão e as sessões gratuitas.</Info>
          </p>
        </header>
        <Cinema d={dados} frases={<section aria-labelledby="cin-frases"><TituloSeccao id="cin-frases">Principais resultados</TituloSeccao><Analise itens={analiseCinema(dados)} /></section>} />
        <p className="parlamento-nota nota-fim">Fonte: <a href={url}>{fonte}</a>. Lido a {dataLonga(atualizado.slice(0, 10))}. Mais indicadores em <Link href="/temas/cultura-e-desporto">Cultura e desporto</Link>.</p>
      </div>
    </Pagina>
  );
}
