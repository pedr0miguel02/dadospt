import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { AreasProtegidas } from "@/components/areasProtegidas/AreasProtegidas";
import { Formas } from "@/components/areasProtegidas/Formas";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { analiseAreas, dadosAreas } from "@/lib/areasProtegidas";
import type { DadosAreas } from "@/lib/areasProtegidasTipos";
import { cartaoAreasProtegidas } from "@/lib/cartoes/terra";
import { dataLonga } from "@/lib/periodos";
import { dadosRelevo } from "@/lib/relevoDados";
import { concelhos } from "@/lib/territorio";

import "@/app/historias/historias.css";
import "../parlamento/parlamento.css";
import "./areas.css";

export const metadata: Metadata = {
  title: "Áreas protegidas de Portugal: parques, reservas e monumentos naturais",
  description: "Parque nacional, parques e reservas naturais, paisagens protegidas e monumentos naturais de Portugal, com mapa, terreno em três dimensões, área ardida em cada ano e espécies.",
  alternates: { canonical: "/areas-protegidas" },
};

export default async function PaginaAreasProtegidas() {
  const x = dadosAreas(), relevo = dadosRelevo();
  if (!x || !relevo) notFound();
  const lista = await concelhos(), nomes = new Map(lista.map((c) => [c.codigo, c])), usados = new Set(x.areas.flatMap((a) => a.concelhos));
  // Os contornos vão uma vez, em <Formas>; o resto da página só leva os números
  const d: DadosAreas = { ...x, contorno: "", areas: x.areas.map(({ d: _d, ...a }) => a), especies: x.especies.map(({ d: _d, ...e }) => e) };
  const lugares = Object.fromEntries([...usados].flatMap((c) => { const t = nomes.get(c); return t ? [[c, { nome: t.nome, slug: t.slug }]] : []; }));
  return (
    <Pagina>
      <div className="pagina-areas">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/energia-e-ambiente">Energia e ambiente</Link></nav>
          <PartilharPagina cartao={cartaoAreasProtegidas(x.concelhos.map(([codigo, valor]) => ({ codigo, nome: nomes.get(codigo)?.nome ?? codigo, valor })), x.areas.filter((a) => a.regiao === "continente").length, (x.protegida / x.terra) * 100)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="areas-protegidas" tamanho={72} classe="tema-icone" />
          <h1>Áreas protegidas</h1>
          <p className="tema-resumo">Localização, terreno, espécies e área ardida do parque nacional, dos parques e reservas naturais, das paisagens protegidas e dos monumentos naturais. <Info sobre="estes dados">Os limites do continente são os da Rede Nacional de Áreas Protegidas, publicados pelo Instituto da Conservação da Natureza e das Florestas; os da Madeira, os do registo do Instituto das Florestas e Conservação da Natureza da região. As percentagens por concelho e a área ardida são calculadas pelo Lusómetro com esses limites. Lido a {dataLonga(x.atualizado.slice(0, 10))}.</Info>
          </p>
        </header>
        <Formas d={x} ilhas={relevo.ilhas} />
        <AreasProtegidas d={d} ilhas={relevo.ilhas.map(({ id, nome, caixa }) => ({ id, nome, caixa }))} lugares={lugares} frases={<section aria-labelledby="ap-frases"><TituloSeccao id="ap-frases">Principais resultados</TituloSeccao><Analise itens={analiseAreas(x, nomes)} /></section>} />
        <p className="parlamento-nota nota-fim">
          Fontes: Instituto da Conservação da Natureza e das Florestas, <a href="https://dados.gov.pt/datasets/rede-nacional-de-areas-protegidas-rnap">Rede Nacional de Áreas Protegidas</a>, áreas ardidas e espécies da Diretiva Habitats; Instituto das Florestas e Conservação da Natureza, <a href="https://dados.gov.pt/datasets/areas-classificadas-da-regiao-autonoma-da-madeira">áreas classificadas da Madeira</a>; Diário da República, para os parques de ilha dos Açores; Direção-Geral do Território e modelo de altitudes Copernicus (© DLR e.V. 2010-2014 e © Airbus Defence and Space GmbH 2014-2018, União Europeia e ESA), para o terreno. O relevo do país está disponível <Link href="/relevo">na respetiva página</Link>, os incêndios <Link href="/incendios">também</Link>, e a ocupação do solo do continente em <Link href="/ocupacao-do-solo">Ocupação do solo</Link>.
        </p>
      </div>
    </Pagina>
  );
}
