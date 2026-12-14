import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { Transportes } from "@/components/transportes/Transportes";
import { dataHora } from "@/lib/periodos";
import { URL_SITE } from "@/lib/site";
import { resumoRegiao } from "@/lib/transportes";
import type { Regiao, ResumoRegiao } from "@/lib/transportesTipos";

import "../parlamento/parlamento.css";
import "./transportes.css";

import { cartaoTransportes } from "@/lib/cartoes/territorio";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Transportes públicos: o mapa das redes de Lisboa e do Porto e o caminho entre dois pontos",
  description: "As redes de autocarros e de metro de Lisboa e do Porto num mapa, com todas as linhas, paragens e estações, e o caminho entre dois pontos: que linha apanhar, onde mudar e onde sair.",
  alternates: { canonical: "/transportes" },
};

export default function PaginaTransportes() {
  const cartao = cartaoTransportes();
  const lisboa = resumoRegiao("lisboa"), porto = resumoRegiao("porto");
  if (!lisboa || !porto) notFound();
  const resumos: Record<Regiao, ResumoRegiao> = { lisboa, porto };
  const redes = [...lisboa.redes, ...porto.redes];
  const verificado = redes.map((r) => r.verificado).sort()[0];

  const dadosEstruturados = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "Redes de transportes públicos de Lisboa e do Porto: linhas, traçados, paragens e percursos",
    description: "As linhas, o traçado, as paragens e os percursos da Carris Metropolitana, do Metro de Lisboa, da STCP e do Metro do Porto, a partir do plano oficial de cada rede (GTFS).",
    url: `${URL_SITE}/transportes`,
    inLanguage: "pt-PT",
    isAccessibleForFree: true,
    spatialCoverage: [{ "@type": "Place", name: "Área Metropolitana de Lisboa" }, { "@type": "Place", name: "Área Metropolitana do Porto" }],
    creator: redes.map((r) => ({ "@type": "Organization", name: r.operador, url: r.pagina })),
    publisher: { "@type": "Organization", name: "Lusómetro", url: URL_SITE },
    isBasedOn: redes.map((r) => r.dados),
  };

  return (
    <Pagina>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dadosEstruturados).replace(/</g, "\\u003c") }} />
      <div className="pagina-parlamento pagina-transportes">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="transportes" tamanho={56} classe="tema-icone" />
          <h1>Transportes públicos</h1>
          <p className="tema-resumo">
            O metro e os autocarros de Lisboa e do Porto num mapa, e que linha apanhar para ir de um sítio a outro.
          </p>
          <p className="parlamento-nota">
            Dos planos oficiais das redes, verificados pela última vez a {dataHora(verificado)}.
            <Info sobre="os dados">
              Cada operador publica o plano da sua rede em GTFS: as paragens, as linhas, o traçado e os percursos de cada linha.
              Aqui entram a Carris Metropolitana e o Metro de Lisboa, em Lisboa, e a STCP e o Metro do Porto, no Porto; não entram
              a Carris (os autocarros e os elétricos da cidade de Lisboa), os comboios, os barcos nem outras empresas. A extensão é
              a do percurso mais longo de cada linha, publicada no plano ou, sem ela, medida no traçado; uma paragem conta para uma
              linha quando um dos percursos da linha lá para. O caminho entre dois pontos junta os percursos das linhas e as
              paragens a pé de distância (no máximo um quilómetro em cada ponta e 350 metros nas mudanças) e põe primeiro os mais
              rápidos e os das linhas com mais serviço. Os tempos são aproximados e não contam a espera: os da viagem são os de
              uma viagem de cada percurso no plano, num dia útil, a que parte mais perto do meio-dia; os a pé, a distância em
              linha reta mais um quarto, a 4,7 km/h. O mapa de fundo é o
              da Carta Administrativa Oficial de Portugal, com os estuários das massas de água de transição da Agência Portuguesa
              do Ambiente; os lugares conhecidos (estádios, museus, hospitais, universidades, estações de comboio e outros) vêm
              do Wikidata, só os que têm página na Wikipédia. Os nomes escritos todos em maiúsculas nos planos aparecem em
              maiúsculas e minúsculas.
            </Info>
          </p>
        </header>

        <Transportes resumos={resumos} />

        <p className="parlamento-fonte">
          <IconeTema tema="fontes" tamanho={18} />
          <span>
            Fontes: planos das redes em GTFS da{" "}
            <a href="https://github.com/carrismetropolitana/gtfs" rel="noopener">Carris Metropolitana</a> (TML, licença{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/deed.pt" rel="noopener">CC BY 4.0</a>), do{" "}
            <a href="https://dados.gov.pt/pt/datasets/gtfs-do-metropolitano-de-lisboa/" rel="noopener">Metro de Lisboa</a> (licença CC BY 4.0), da{" "}
            <a href="https://dadosabertos.cm-porto.pt/dataset/horarios-paragens-e-rotas-stcp" rel="noopener">STCP</a> (licença{" "}
            <a href="https://creativecommons.org/publicdomain/zero/1.0/deed.pt" rel="noopener">CC0</a>) e do{" "}
            <a href="https://www.metrodoporto.pt/pages/337" rel="noopener">Metro do Porto</a>; mapa de fundo da{" "}
            <a href="https://www.dgterritorio.gov.pt/cartografia/cartografia-tematica/caop" rel="noopener">CAOP 2025</a> (Direção-Geral do
            Território, licença CC BY 4.0) e{" "}
            <a href="https://dados.gov.pt/pt/datasets/massas-de-agua-superficiais-de-transicao-de-portugal-continental-conjunto-de-dados-geografico-sniamb-2" rel="noopener">águas de transição</a>{" "}
            da Agência Portuguesa do Ambiente; lugares conhecidos do <a href="https://www.wikidata.org/" rel="noopener">Wikidata</a>{" "}
            (domínio público, <a href="https://creativecommons.org/publicdomain/zero/1.0/deed.pt" rel="noopener">CC0</a>). Os indicadores dos transportes estão no tema <Link href="/temas/transportes">Transportes</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
