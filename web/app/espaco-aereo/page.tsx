import { readFileSync } from "node:fs";
import path from "node:path";

import type { Metadata } from "next";

import "./espacoAereo.css";

import { Radar } from "@/components/espacoAereo/Radar";
import type { Lugar } from "@/components/espacoAereo/radar";
import { VoosPorDia } from "@/components/espacoAereo/VoosPorDia";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoEspacoAereo } from "@/lib/cartoes/mundo";

const DESCRICAO = "Radar com os aviões no espaço aéreo português em direto: partida, chegada, altitude e velocidade de cada voo no continente, na Madeira e nos Açores, e o número de voos por dia desde 2013.";
export const metadata: Metadata = { title: "Espaço aéreo: aviões em direto", description: DESCRICAO, alternates: { canonical: "/espaco-aereo" } };

interface Voos { inicio: string; fim: string; lisboa: number[]; santaMaria: number[] }
interface Aeroporto { iata: string; nome: string; lon: number; lat: number; aerodromo?: boolean }
const ler = <T,>(f: string) => JSON.parse(readFileSync(path.join(process.cwd(), "..", "data", "transportes", f), "utf-8")) as T;
/** Cidades sem aeroporto comercial, para orientação no mapa. */
const CIDADES: [string, number, number][] = [["Braga", -8.427, 41.545], ["Viana do Castelo", -8.834, 41.694], ["Bragança", -6.757, 41.806], ["Vila Real", -7.744, 41.301], ["Viseu", -7.914, 40.657], ["Aveiro", -8.654, 40.641], ["Guarda", -7.268, 40.537], ["Coimbra", -8.429, 40.211], ["Castelo Branco", -7.493, 39.823], ["Leiria", -8.807, 39.744], ["Portalegre", -7.429, 39.294], ["Santarém", -8.683, 39.236], ["Setúbal", -8.893, 38.524], ["Évora", -7.909, 38.571], ["Beja", -7.863, 38.015]];
const PRINCIPAIS = new Set(["LIS", "OPO", "FAO", "FNC", "PDL"]);

export default function EspacoAereo() {
  const v = ler<Voos>("espaco-aereo.json"), { aeroportos } = ler<{ aeroportos: Aeroporto[] }>("aeroportos.json");
  const lugares: Lugar[] = [
    ...aeroportos.filter((a) => !a.aerodromo && a.iata !== "BYJ").map((a) => ({ nome: a.nome, codigo: a.iata, lon: a.lon, lat: a.lat, ordem: PRINCIPAIS.has(a.iata) ? 0 : 1 })),
    ...CIDADES.map(([nome, lon, lat]) => ({ nome, lon, lat, ordem: 2 })),
  ];
  const ate = new Date(v.fim).toLocaleDateString("pt-PT", { month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <Pagina>
      <div className="pagina-ceu">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/transportes">Transportes</Link></nav>
          <PartilharPagina cartao={cartaoEspacoAereo(v)} />
        </div>
        <header className="ea-cabeca"><h1>Espaço aéreo</h1>
          <p>Aviões em direto no espaço aéreo sob responsabilidade portuguesa.<Info sobre="as posições dos aviões">Cada avião emite por rádio, várias vezes por segundo, a posição, a altitude e a velocidade (sistema ADS-B). As emissões são captadas por recetores em terra, de voluntários. A meio do Atlântico não há recetores: aí voam mais aviões do que os que o mapa mostra. Também não aparecem os que não usam este sistema, como alguns aviões militares e de recreio. As posições são pedidas de 15 em 15 segundos e, entre duas, cada avião avança com o último rumo e a última velocidade. Este mapa não serve para navegação aérea.</Info></p>
        </header>
        <Radar lugares={lugares} />
        <p className="org-fonte ea-fonte-radar">Fonte das posições: <a href="https://adsb.fi/">adsb.fi</a> e <a href="https://www.adsb.lol/">adsb.lol</a> (<a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a>), redes de recetores de voluntários. Não são uma fonte oficial. Partida e chegada: viagens do mesmo voo captadas pelo adsb.lol nas últimas semanas, completadas com a lista do <a href="https://github.com/vradarserver/standing-data">Virtual Radar Server</a>, de voluntários. Fotografias: <a href="https://www.planespotters.net/">Planespotters.net</a>, com o nome de cada autor. Limites das regiões: <a href="https://ais.nav.pt/">NAV Portugal, AIP, ENR 2.1</a>. Países: Eurostat, © EuroGeographics. Relevo: Copernicus GLO-90.</p>
        <VoosPorDia inicio={v.inicio} series={{ lisboa: v.lisboa, santaMaria: v.santaMaria }} fonte={<>Fonte: EUROCONTROL, <a href="https://ansperformance.eu/reference/dataset/en-route-atfm-delay-fir/">Performance Review Unit</a>, até {ate}</>} />
        <section className="ea-duas" aria-labelledby="ea-duas">
          <TituloSeccao id="ea-duas">As duas regiões de informação de voo</TituloSeccao>
          <p>O espaço aéreo do mundo está dividido em regiões. Em cada uma, um país garante o controlo do tráfego, a informação aos pilotos e o alerta em caso de acidente. Portugal tem duas, a cargo da NAV Portugal, que se estendem muito para lá do território e das águas nacionais.</p>
          <dl>
            <div><dt>Lisboa</dt><dd><b>671&nbsp;000&nbsp;km²</b>Continente e arquipélago da Madeira. Controlada a partir de Lisboa.</dd></div>
            <div><dt>Santa Maria</dt><dd><b>5,18&nbsp;milhões de km²</b>Arquipélago dos Açores e uma grande parte do Atlântico Norte. Controlada a partir da ilha de Santa Maria.</dd></div>
          </dl>
          <p className="org-fonte">Fonte: <a href="https://www.nav.pt/">NAV Portugal</a></p>
        </section>
      </div>
    </Pagina>
  );
}
