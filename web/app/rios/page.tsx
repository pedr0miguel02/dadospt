import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { Espelhos } from "@/components/rios/Espelhos";
import { Estado } from "@/components/rios/Estado";
import { Rios } from "@/components/rios/Rios";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoRios } from "@/lib/cartoes/terra";
import { aguaGuardada, aguas, analiseRios, dadosRios, estado, resumoEstado, viagemInicial } from "@/lib/riosDados";
import { concelhos } from "@/lib/territorio";

import "@/app/historias/historias.css";
import "../parlamento/parlamento.css";
import "./rios.css";

export const metadata: Metadata = {
  title: "Os rios de Portugal: bacias, ribeiras, lagoas e o caminho da água até ao mar",
  description: "Siga uma gota de chuva de qualquer sítio do continente até ao mar. As bacias hidrográficas, os maiores rios da nascente à foz, as lagoas e albufeiras à mesma escala, a água guardada esta semana e o estado ecológico de cada rio.",
  alternates: { canonical: "/rios" },
};

const dataPt = (s: string) => new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${s}T00:00:00Z`));

export default async function PaginaRios() {
  const d = dadosRios(), inicial = viagemInicial(), g = aguaGuardada(), e = estado(), a = aguas();
  if (!d || !inicial) notFound();
  const lugares = Object.fromEntries((await concelhos()).filter((c) => Number(c.codigo.slice(0, 2)) <= 18).map((c) => [c.codigo, { nome: c.nome, slug: c.slug }]));
  return (
    <Pagina>
      <div className="pagina-rios">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/energia-e-ambiente">Energia e ambiente</Link></nav>
          <PartilharPagina cartao={cartaoRios(d.rios)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="rios" tamanho={72} classe="tema-icone" />
          <h1>Os rios de Portugal</h1>
          <p className="tema-resumo">
            Rios, ribeiras, lagoas e albufeiras do continente, e o caminho da água até ao mar.
            <Info sobre="estes dados">A rede de rios, os nomes, as bacias, as lagoas e o estado das águas são os da Agência Portuguesa do Ambiente. A rede só muda quando a Agência a corrige. A água guardada nas albufeiras atualiza-se todas as semanas, com o boletim oficial. Nas ilhas, as ribeiras são curtas e não fazem parte desta rede.</Info>
          </p>
        </header>
        <Rios contorno={d.contorno} bacias={d.bacias} rios={d.rios} inicial={inicial} lugares={lugares} guardada={g?.por ?? {}} data={g ? dataPt(g.data) : null} />
        {e && <Estado contorno={d.contorno} resumo={resumoEstado()} anos={e.anos} />}
        <Espelhos aguas={a} />
        <section aria-labelledby="rio-frases"><TituloSeccao id="rio-frases" fonte="Agência Portuguesa do Ambiente">O que os números mostram</TituloSeccao><Analise itens={analiseRios(d, e, a)} /></section>
        <p className="parlamento-nota nota-fim">
          Fontes: Agência Portuguesa do Ambiente, <a href="https://sniamb.apambiente.pt">Sistema Nacional de Informação de Ambiente</a>: rede hidrográfica codificada, classificação decimal dos rios, massas de água dos planos de gestão das regiões hidrográficas e boletim semanal de albufeiras; Direção-Geral do Território, Carta Administrativa Oficial de Portugal; <a href="https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM">modelo de altitudes Copernicus</a>, © DLR e.V. 2010-2014 e © Airbus Defence and Space GmbH 2014-2018, disponibilizado no âmbito do COPERNICUS pela União Europeia e pela ESA. As albufeiras, semana a semana, estão <Link href="/albufeiras">noutra página</Link>, tal como a <Link href="/aguas-balneares">água das praias fluviais</Link> e o <Link href="/relevo">relevo</Link>.
        </p>
      </div>
    </Pagina>
  );
}
