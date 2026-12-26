import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { Carimbos } from "@/components/turismo/Carimbos";
import { Dormem } from "@/components/turismo/Dormem";
import { Espiral } from "@/components/turismo/Espiral";
import { Quadro } from "@/components/turismo/Quadro";
import { Respira } from "@/components/turismo/Respira";
import { cartaoTurismo } from "@/lib/cartoes/pais";
import { nomePais } from "@/lib/paisesMundo";
import { concelhos } from "@/lib/territorio";
import { analiseTurismo, dadosTurismo, lugaresMes, mapaBase } from "@/lib/turismoDados";

import "@/app/historias/historias.css";
import "../parlamento/parlamento.css";
import "./turismo.css";

export const metadata: Metadata = {
  title: "Turistas e dormidas em Portugal: origem, concelhos e meses",
  description: "Dormidas em Portugal por país de residência, concelho e mês, desde 2011, e destinos das viagens dos residentes em Portugal.",
  alternates: { canonical: "/turismo" },
};

export default async function PaginaTurismo() {
  const d = dadosTurismo();
  if (!d) notFound();
  const nomes = Object.fromEntries((await concelhos()).map((c) => [c.codigo, c.nome]));
  const destinos = Object.entries(d.viagens.destinos).map(([c, v]) => ({ c, n: nomePais(c === "UK" ? "GB" : c === "EL" ? "GR" : c), v }));
  return (
    <Pagina>
      <div className="pagina-turismo">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/turismo">Turismo</Link></nav>
          <PartilharPagina cartao={cartaoTurismo(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="chegadas" tamanho={72} classe="tema-icone" />
          <h1>Turistas e dormidas</h1>
          <p className="tema-resumo">Dormidas em Portugal por país de residência, concelho e mês, e destinos das viagens dos residentes em Portugal. <Info sobre="estes dados">As dormidas são as do inquérito mensal do INE aos hotéis, ao alojamento local com dez ou mais camas e ao turismo rural. Não inclui as unidades mais pequenas de alojamento local, o alojamento em casas particulares nem os parques de campismo. As viagens dos residentes em Portugal são do Eurostat.</Info>
          </p>
        </header>
        <Quadro anos={d.anos} paises={d.paises} nacional={d.nacional} total={d.total} />
        <Dormem ano={d.anos[d.anos.length - 1]} paises={d.paises} concelhos={d.concelhos} nomes={nomes} />
        <Respira meses={d.meses} lugares={lugaresMes(d)} {...mapaBase()} />
        <Espiral meses={d.mesesPais} residentes={d.residentes} estrangeiros={d.estrangeiros} />
        <Carimbos anos={d.viagens.anos} dentro={d.viagens.dentro} fora={d.viagens.fora} destinos={destinos} />
        <section aria-labelledby="tur-frases"><TituloSeccao id="tur-frases" fonte="INE e Eurostat">Principais resultados</TituloSeccao><Analise itens={analiseTurismo(d, nomes)} /></section>
        <p className="parlamento-nota nota-fim">
          Fontes: <a href="https://www.ine.pt/xurl/ind/0009183">INE</a>, inquérito à permanência de hóspedes na hotelaria e outros alojamentos, dormidas por país de residência, por concelho e por mês; <a href="https://ec.europa.eu/eurostat/databrowser/view/tour_dem_ttw/default/table">Eurostat</a>, viagens dos residentes por país de destino.
        </p>
      </div>
    </Pagina>
  );
}
