import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { IconeTema } from "@/components/IconeTema";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { Aeroportos, Autoestradas, Comboios, Metro, TodasAsEstradas } from "@/components/transportes/Graficos";
import { Redes } from "@/components/transportes/Redes";
import { cartaoTransportes } from "@/lib/cartoes/territorio";
import { dataLonga } from "@/lib/periodos";
import { PAGINA_LICENCAS } from "@/lib/licencas";
import { URL_SITE } from "@/lib/site";
import { aeroportos, autoestradas, extensoesOficiais, greves, haTransportes, horarioComboios, linhasMetroDireitas, mapaEstradas, portagens, radaresGuardados, resumoComboios, trafego } from "@/lib/transportes";

import "./transportes.css";

export const metadata: Metadata = {
  title: "Mapa dos transportes: comboios, metro, estradas e aeroportos",
  description: "Linhas de comboio e de metro, autoestradas, estradas nacionais, portagens e aeroportos de Portugal, com os comboios em circulação a cada hora e os preços.",
  alternates: { canonical: "/transportes" },
};

export default function PaginaTransportes() {
  if (!haTransportes()) notFound();
  const cartao = cartaoTransportes(), a = aeroportos(), c = resumoComboios(), t = trafego(), p = portagens(), h = horarioComboios(), metros = linhasMetroDireitas(), ip = mapaEstradas().versao, ext = extensoesOficiais();
  const dia = new Intl.DateTimeFormat("pt-PT", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${c.dia}T12:00:00Z`));
  const dadosEstruturados = {
    "@context": "https://schema.org", "@type": "Dataset", name: "Mapa dos transportes de Portugal",
    description: "Rede ferroviária, redes de metro, rede rodoviária nacional, portagens e aeroportos de Portugal, com os horários dos comboios, o tráfego das autoestradas e o número de passageiros dos aeroportos.",
    url: `${URL_SITE}/transportes`, inLanguage: "pt-PT", isAccessibleForFree: true, spatialCoverage: { "@type": "Country", name: "Portugal" },
    creator: ["Infraestruturas de Portugal", "CP – Comboios de Portugal", "Fertagus", "Metropolitano de Lisboa", "Metro do Porto", "Instituto da Mobilidade e dos Transportes", "Eurostat"].map((name) => ({ "@type": "Organization", name })),
    publisher: { "@type": "Organization", name: "Lusómetro", url: URL_SITE },
    license: PAGINA_LICENCAS,
  };
  return (
    <Pagina>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dadosEstruturados).replace(/</g, "\\u003c") }} />
      <div className="pagina-transportes">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/transportes">Transportes</Link></nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="transportes" tamanho={72} classe="tema-icone" />
          <h1>Mapa dos transportes</h1>
          <p className="tema-resumo">Comboios, metro, autoestradas, itinerários, estradas nacionais, portagens, radares fixos e aeroportos de todo o país, com os comboios em circulação a cada hora, segundo o horário. A posição dos autocarros, do metro e dos barcos em direto está em <Link href="/em-movimento">Em movimento</Link>.</p>
        </header>
        <Redes aeroportos={a.lista} anos={a.anos} meses={a.meses} peso={c.estacoes.map((e) => [e.i, e.n])} trafego={{ ano: t.ano, anos: t.anos, media: t.media, estradas: t.estradas }} portagens={{ ano: p.ano, url: p.url }} porAbrir={ext.ferrovia.por_abrir} greves={greves()} />
        <div className="tr-seccoes">
          <Comboios dia={dia} total={c.total} tipos={c.tipos} estacoes={c.estacoes.map(({ nome, n }) => ({ nome, n }))} />
          <Metro redes={metros} />
          <Autoestradas lista={autoestradas()} media={t.media.at(-1)!} ano={t.ano} anoPortagens={p.ano} rede={t.rede} />
          <Aeroportos lista={a.lista} anos={a.anos} />
          <TodasAsEstradas />
        </div>
        <p className="parlamento-fonte">
          <IconeTema tema="fontes" tamanho={18} />
          <span>
            Fontes: <a href="https://dados.gov.pt/pt/datasets/rede-rodoviaria-nacional/">estradas</a> e <a href="https://dados.gov.pt/pt/datasets/rede-ferroviaria-nacional/">linhas de comboio</a> da Infraestruturas de Portugal (versão de {dataLonga(ip)}, licença <a href="https://creativecommons.org/licenses/by/4.0/deed.pt">CC BY 4.0</a>); portagens do <a href={p.url}>Instituto da Mobilidade e dos Transportes</a> e da <a href="https://www.infraestruturasdeportugal.pt/">Infraestruturas de Portugal</a>; posição dos radares e das praças de portagem do <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> (ODbL, lida a {dataLonga(radaresGuardados().lido)}), que não é uma fonte oficial: a lista oficial dos radares da rede nacional está em <a href="https://radaresavista.pt/">Radares à Vista</a>, da ANSR; tráfego e extensão da rede do <a href={t.url}>anuário de {t.ano} do IMT</a>; horários da <a href="https://www.cp.pt/">CP</a> (até {dataLonga(h.ate.CP)}), da <a href="https://www.fertagus.pt/">Fertagus</a> (até {dataLonga(h.ate.Fertagus)}), do <a href="https://dados.gov.pt/pt/datasets/gtfs-do-metropolitano-de-lisboa/">Metropolitano de Lisboa</a> (CC BY 4.0) e do <a href="https://www.metrodoporto.pt/pages/337">Metro do Porto</a>; extensão das linhas de comboio do <a href={ext.ferrovia.url}>Diretório da Rede</a> da Infraestruturas de Portugal e das linhas de metro dos relatórios publicados pela Autoridade da Mobilidade e dos Transportes (<a href={ext.metro["metro-lisboa"].url}>Lisboa</a> e <a href={ext.metro["metro-porto"].url}>Porto</a>); aeroportos do Eurostat (<a href="https://ec.europa.eu/eurostat/databrowser/view/avia_paoa/default/table?lang=en">avia_paoa</a> e <a href="https://ec.europa.eu/eurostat/databrowser/view/avia_gooa/default/table?lang=en">avia_gooa</a>); limites do país e estradas dos Açores e da Madeira da <a href="https://www.dgterritorio.gov.pt/">Direção‑Geral do Território</a> (CC BY 4.0); estuários da <a href="https://dados.gov.pt/pt/datasets/massas-de-agua-superficiais-de-transicao-de-portugal-continental-conjunto-de-dados-geografico-sniamb-2">Agência Portuguesa do Ambiente</a>; Espanha do <a href="https://ec.europa.eu/eurostat/web/gisco">GISCO</a> (© EuroGeographics). Os outros indicadores estão no tema <Link href="/temas/transportes">Transportes</Link> e as rotas aéreas em <Link href="/voos">Voos e aeroportos</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
