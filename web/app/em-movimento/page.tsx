import type { Metadata } from "next";

import { EmMovimento } from "@/components/emMovimento/EmMovimento";
import { Pagina } from "@/components/Pagina";
import { URL_SITE } from "@/lib/site";

const DESCRICAO = "Metro, comboios, autocarros, elétricos e barcos num mapa em direto, com o itinerário mais rápido entre dois sítios e as próximas partidas de cada estação.";

export const metadata: Metadata = {
  title: "Em movimento: transportes públicos em direto",
  description: DESCRICAO,
  alternates: { canonical: "/em-movimento" },
};

function Notas() {
  return (
    <>
      <p><b>Posição por GPS:</b> Carris, Carris Metropolitana, STCP, UNIR, MobiCascais, Transtejo Soflusa, Flaviamobil, Horários do Funchal, CAM e SIGA Rodoeste. <b>Posição estimada pela empresa:</b> Metro de Lisboa e Fertagus. <b>Pelo horário:</b> CP e Metro do Porto, que não publicam a posição dos comboios; os atrasos e as supressões não se veem no mapa.</p>
      <p>As posições são pedidas de 20 em 20 segundos. Cada veículo aparece onde estava cerca de um minuto antes, porque é esse o tempo que as posições demoram a ser publicadas; o cartão de cada veículo diz a idade da posição. Entre duas posições, o veículo avança pelo percurso da linha. A velocidade é uma média calculada com essas posições.</p>
      <p><b>Greves:</b> avisos do Metro de Lisboa e do Metro do Porto e, para a CP, a Carris, a STCP e a Transtejo Soflusa, decisões do Tribunal Arbitral sobre serviços mínimos, publicadas pelo Conselho Económico e Social. São lidos duas vezes por dia: uma greve marcada ou suspensa entre duas leituras ainda não aparece aqui. As greves das outras empresas podem faltar.</p>
      <p><b>Itinerários:</b> calculados com os horários oficiais publicados, sem contar atrasos. A pé contam 4,5 quilómetros por hora pelas ruas do mapa, sem as subidas. O cálculo é feito neste aparelho e os sítios escolhidos não são enviados. O Metro Sul do Tejo não entra, porque o horário que publica não traz viagens.</p>
      <p><b>Fontes:</b> <a href="https://go.tmlmobilidade.pt/">Transportes Metropolitanos de Lisboa, plataforma GO</a> (<a href="https://creativecommons.org/licenses/by/4.0/deed.pt">CC BY 4.0</a>), Carris, <a href="https://dados.gov.pt/pt/datasets/gtfs-do-metropolitano-de-lisboa/">Metropolitano de Lisboa</a> (CC BY 4.0), <a href="https://dadosabertos.cm-porto.pt/dataset/horarios-paragens-e-rotas-stcp">STCP e Porto Digital</a>, <a href="https://www.metrodoporto.pt/pages/337">Metro do Porto</a>, <a href="https://www.cp.pt/">CP</a>, Infraestruturas de Portugal (linhas de comboio), <a href="https://ces.pt/">Conselho Económico e Social</a> (greves) e <a href="https://www.dgterritorio.gov.pt/">Direção-Geral do Território</a> (freguesias).</p>
      <p><b>Mapa de fundo, ruas, prédios e nomes de sítios:</b> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> (licença ODbL), através do OpenMapTiles e do OpenFreeMap. É um mapa feito por voluntários e não uma fonte oficial. A altura de muitos prédios é estimada.</p>
    </>
  );
}

export default function PaginaEmMovimento() {
  const dadosEstruturados = {
    "@context": "https://schema.org", "@type": "WebApplication", name: "Em movimento", url: `${URL_SITE}/em-movimento`, description: DESCRICAO,
    applicationCategory: "TravelApplication", operatingSystem: "Web", inLanguage: "pt-PT", isAccessibleForFree: true,
    publisher: { "@type": "Organization", name: "Lusómetro", url: URL_SITE },
  };
  return (
    <Pagina>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dadosEstruturados).replace(/</g, "\\u003c") }} />
      <EmMovimento notas={<Notas />} />
    </Pagina>
  );
}
