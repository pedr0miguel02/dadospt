import { readFileSync } from "node:fs";
import path from "node:path";

import type { Metadata } from "next";

import "maplibre-gl/dist/maplibre-gl.css";
import "./navios.css";

import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Navios } from "@/components/navios/Navios";
import { RotasDoAno, type Pico } from "@/components/navios/Rotas";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { cartaoNavios } from "@/lib/cartoes/mundo";

const DESCRICAO = "Mapa das embarcações em direto em Lisboa e na Madeira, navios nos portos e chegadas previstas, com origem e destino, e as rotas mais usadas no mar português.";
export const metadata: Metadata = { title: "Navios: mapa em direto, portos e rotas", description: DESCRICAO, alternates: { canonical: "/navios" } };

interface Ficheiro { ano: number; teto: number; caixa: number[]; picos: Record<string, { tipo: string; n: number; lon: number; lat: number }> }
/** Os sítios do mapa das rotas, com o tipo de navio a que o número diz respeito. */
const SITIOS: [string, string, string][] = [
  ["travessia-sado", "Setúbal e Troia", "Navios de passageiros, na travessia do Sado"],
  ["travessia-tejo", "Lisboa, Terreiro do Paço", "Navios de passageiros, nas travessias do Tejo"],
  ["matosinhos", "Porto de Leixões", "Barcos de pesca, à saída do porto"],
  ["vicente", "Ao largo de Sagres", "Navios de carga, a caminho do estreito de Gibraltar ou vindos de lá"],
  ["roca", "Ao largo do cabo da Roca", "Navios-tanque, no corredor a cerca de 60 quilómetros da costa"],
  ["canal-faial", "Canal do Faial", "Navios de passageiros, entre a Horta e a Madalena"],
  ["ponta-delgada", "Ponta Delgada", "Navios de carga, à entrada do porto"],
  ["funchal", "Funchal", "Navios de passageiros, à entrada do porto"],
];

export default function PaginaNavios() {
  const d = JSON.parse(readFileSync(path.join(process.cwd(), "..", "data", "mar", "rotas-navios.json"), "utf-8")) as Ficheiro;
  const picos: Pico[] = SITIOS.map(([chave, nome, frase]) => ({ chave, nome, frase, ...d.picos[chave] })).sort((a, b) => b.n - a.n);
  return (
    <Pagina>
      <div className="pagina-navios">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/transportes">Transportes</Link></nav>
          <PartilharPagina cartao={cartaoNavios(d.ano, picos)} />
        </div>
        <header className="nau-cabeca"><h1>Navios</h1>
          <p>Embarcações em direto, escalas nos portos e as rotas mais usadas no mar português.<Info sobre="as posições das embarcações">Os navios de carga e de passageiros a partir de certa dimensão e os barcos de pesca com 15 metros ou mais são obrigados a emitir por rádio a posição, a velocidade e o rumo (sistema AIS); muitos barcos de recreio também o fazem. As emissões são captadas por recetores de voluntários em terra, que alcançam algumas dezenas de quilómetros. No resto da costa e nos Açores não há neste momento recetores desta rede e, por isso, o mapa não mostra os navios que lá passam. Os navios militares podem não emitir. As posições são pedidas de 30 em 30 segundos e, entre duas, cada navio avança com o último rumo e a última velocidade. Este mapa não serve para navegar.</Info></p>
        </header>
        <Navios entre={<p className="org-fonte nau-fonte">Fonte das posições: contém informação da base de dados de voluntários da <a href="https://openwaters.io/ais/">Open Waters AIS</a>, disponível com a licença <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a>. Não é uma fonte oficial. Origem, destino e horas de cada escala: administrações dos portos. Fotografias: <a href="https://commons.wikimedia.org/">Wikimedia Commons</a>, com o autor e a licença de cada uma. Mapa de fundo: © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, através do OpenMapTiles e do OpenFreeMap. Códigos dos portos: <a href="https://unece.org/trade/cefact/unlocode-code-list-country-and-territory">UN/LOCODE, Nações Unidas</a>.</p>} />
        <p className="org-fonte">Fontes: <a href="https://www.portodelisboa.pt/">Administração do Porto de Lisboa</a> e <a href="https://apram.pt/movimento-navios">Administração dos Portos da Região Autónoma da Madeira</a>. As horas das chegadas e das saídas são previsões e mudam com frequência. Os outros portos do continente e os dos Açores não publicam a lista de navios em dados abertos.</p>
        <RotasDoAno ano={d.ano} teto={d.teto} caixa={d.caixa} picos={picos} />
        <p className="org-fonte">Fonte: Agência Europeia da Segurança Marítima (EMSA), <a href="https://emodnet.ec.europa.eu/geonetwork/srv/api/records/74eef9c6-13fe-4630-b935-f26871c8b661">Route Density Map</a>, através da EMODnet Human Activities (<a href="https://creativecommons.org/licenses/by/4.0/deed.pt">CC BY 4.0</a>), {d.ano}. Países: Eurostat, © EuroGeographics. O fundo do mar, a pesca e os limites da zona económica exclusiva estão em <Link href="/mar">Mar português</Link>.</p>
      </div>
    </Pagina>
  );
}
