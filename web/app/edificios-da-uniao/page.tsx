import type { Metadata } from "next";

import { Caminho } from "@/components/edificios/Caminho";
import { Cidades } from "@/components/edificios/Cidades";
import { Juros } from "@/components/edificios/Juros";
import { Praca } from "@/components/edificios/Praca";
import { IconeTema } from "@/components/IconeTema";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { cartaoEdificios } from "@/lib/cartoes/mundo";
import { emPortugal, taxas } from "@/lib/edificiosDados";
import { sessoesEuropeias, votacoesDeLeis } from "@/lib/europeuDados";
import { PAISES_MAPA } from "@/lib/mapaEuropa";

import "@/app/historias/historias.css";
import "./edificios.css";

export const metadata: Metadata = {
  title: "Sedes das instituições europeias em três dimensões",
  description: "Maquetes em 3D dos sete edifícios das principais instituições da União Europeia, com as funções de cada uma, quem as dirige e os efeitos das suas decisões em Portugal.",
  alternates: { canonical: "/edificios-da-uniao" },
};

export default function EdificiosDaUniao() {
  const leis = votacoesDeLeis(), pontos = taxas(), continente = PAISES_MAPA.find((p) => p.id === "620")!.d.match(/M190[^M]+/)![0];
  return (
    <Pagina>
      <div className="pagina-edificios">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/europa">Europa</Link></nav>
          <PartilharPagina cartao={cartaoEdificios()} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="edificios-da-uniao" tamanho={72} classe="tema-icone" />
          <h1>Sedes das instituições europeias</h1>
          <p className="tema-resumo">Sete edifícios, em quatro cidades, onde funcionam as instituições que decidem leis, taxas de juro e financiamentos com efeitos em Portugal.</p>
        </header>
        <Praca portugal={emPortugal()} />
        <Caminho votadas={leis.total} aprovadas={leis.aprovadas} portugal={continente} />
        <Cidades sessoes={sessoesEuropeias()} />
        {pontos.length > 24 && <Juros pontos={pontos} />}
        <p className="parlamento-nota nota-fim">
          Maquetes feitas pelo Lusómetro a partir dos modelos oficiais em três dimensões e das fotografias aéreas de: Bruxelas, <a href="https://datastore.brussels/">Paradigm, UrbIS</a> (CC0); Estrasburgo, <a href="https://data.strasbourg.eu/explore/dataset/odata3d_maquette_2022/">Ville et Eurométropole de Strasbourg</a>, Maquette 3D 2022 (Licence Ouverte 2.0); Luxemburgo, <a href="https://data.public.lu/">Administration du cadastre et de la topographie</a> (CC0); Frankfurt, <a href="https://gds.hessen.de/">Hessische Verwaltung für Bodenmanagement und Geoinformation</a> (Datenlizenz Deutschland Zero 2.0). As fachadas do Louise Weiss, do Tribunal de Justiça e do Banco Europeu de Investimento são fotografias dos próprios modelos; as do Berlaymont, do Europa, do Paul‑Henri Spaak e do Banco Central Europeu são desenhadas. As informações sobre cada edifício são das páginas das instituições. Os dados das votações são do <a href="https://data.europarl.europa.eu/pt/home">Parlamento Europeu</a> (CC BY 4.0) e os das taxas do <a href="https://data.ecb.europa.eu/">Banco Central Europeu</a>.
        </p>
      </div>
    </Pagina>
  );
}
