import type { Metadata } from "next";

import "@/components/organizacoes/organizacoes.css";
import "./lusofonia.css";

import { Lusofonia } from "@/components/lusofonia/Lusofonia";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { cartaoLusofonia } from "@/lib/cartoes/mundo";
import { dadosLusofonia } from "@/lib/lusofonia";

export const metadata: Metadata = {
  title: "Países de língua portuguesa",
  description: "Brasil, Cabo Verde, Guiné-Bissau, São Tomé e Príncipe, Guiné Equatorial, Angola, Moçambique, Timor-Leste e Portugal: mapas, hinos, residentes em Portugal, comércio, voos, votações na ONU e evolução das condições de vida desde 1990.",
  alternates: { canonical: "/lingua-portuguesa" },
};

export default function LinguaPortuguesa() {
  const d = dadosLusofonia();
  return (
    <Pagina>
      <div className="pagina-lusofonia">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/mundo">Portugal no mundo</Link></nav>
          <PartilharPagina cartao={cartaoLusofonia(d)} />
        </div>
        <header className="lu-cabeca"><h1>Países de língua portuguesa</h1>
          <p>Nove países, em quatro continentes, com {Math.round(d.total).toLocaleString("pt-PT")} milhões de habitantes. Escolha um país.<Info sobre="os nove países">São os Estados‑membros da Comunidade dos Países de Língua Portuguesa, todos com o português como língua oficial. O total é a população de {d.anoPop} de todos eles e não o número de falantes de português: em vários, uma grande parte da população tem outra língua materna.</Info></p></header>
        <Lusofonia mapas={d.mapas} relacoes={d.relacoes} medidas={d.medidas} fontes={{
          pais: <>Fontes: <a href="https://www.cplp.org/">CPLP</a> e constituições de cada país; hinos: <a href="https://archive.org/details/us-navy-band-national-anthems-public-domain">Banda da Marinha dos Estados Unidos</a> (domínio público) e Presidência da República</>,
          mapa: <>Fontes: limites do <a href="https://ec.europa.eu/eurostat/web/gisco">GISCO, Eurostat</a> (© EuroGeographics e FAO); altitudes do <a href="https://dataspace.copernicus.eu/">Copernicus</a>, da União Europeia; rios e cidades do <a href="https://www.naturalearthdata.com/">Natural Earth</a>; áreas do Banco Mundial. Mapas e distâncias do Lusómetro</>,
          relacoes: <>Fontes: Eurostat, <a href="https://ec.europa.eu/eurostat/databrowser/view/migr_pop1ctz/default/table?lang=en">residentes</a>, <a href="https://ec.europa.eu/eurostat/databrowser/view/ds-045409/legacyMultiFreq/table?lang=en">comércio</a> e <a href="https://ec.europa.eu/eurostat/databrowser/view/avia_paocc/default/table?lang=en">voos</a>; ONU, <Link href="/onu#votacoes">votações da Assembleia Geral</Link></>,
          medidas: <>Fonte: Banco Mundial, <a href="https://datacatalog.worldbank.org/search/dataset/0037712/world-development-indicators">World Development Indicators</a> (CC BY 4.0)</>,
        }} />
      </div>
    </Pagina>
  );
}
