import { readFileSync } from "node:fs";
import path from "node:path";

import type { Metadata } from "next";

import "./metros.css";

import { BandeiraPais } from "@/components/BandeiraPais";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Decadas } from "@/components/metros/Decadas";
import { Galeria } from "@/components/metros/Galeria";
import { Quadro } from "@/components/metros/Quadro";
import { Redes } from "@/components/metros/Redes";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoMetros } from "@/lib/cartoes/mundo";
import { type Desenhos, type Rede, SEM_METRO } from "@/lib/metros";

export const metadata: Metadata = {
  title: "Metros da União Europeia",
  description: "As 40 redes de metro da União Europeia comparadas: extensão, estações, linhas, passageiros e ano de abertura de cada uma, com todas desenhadas na mesma escala. Lisboa e Porto lado a lado com as outras cidades.",
  alternates: { canonical: "/metros-da-europa" },
};

const ler = <T,>(...p: string[]) => JSON.parse(readFileSync(path.join(process.cwd(), ...p), "utf-8")) as T;

export default function Metros() {
  const { redes } = ler<{ redes: Rede[] }>("..", "data", "transportes", "metros.json"), desenhos = ler<Desenhos>("public", "mapas", "metros.json");
  const paises = new Set(redes.map((r) => r.pais)).size, porAno = redes.toSorted((a, b) => a.abriu - b.abriu), velha = porAno[0], nova = porAno.at(-1)!;
  const tracado = <>Traçado das linhas: © contribuidores do <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, que não é uma fonte oficial</>;
  return (
    <Pagina>
      <div className="pagina-metros">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/transportes">Transportes</Link></nav>
          <PartilharPagina cartao={cartaoMetros(redes)} />
        </div>
        <header className="me-cabeca"><h1>Metros da União Europeia</h1>
          <p>Há {redes.length} redes de metro em {paises} países da União Europeia. A mais antiga é a de {velha.cidade}, de {velha.abriu}, e a mais recente a de {nova.cidade}, de {nova.abriu}.<Info sobre="as redes que contam">Contam as redes a que a empresa ou a cidade chama metro e que circulam sobretudo em via própria. Ficam de fora os comboios suburbanos, como o RER de Paris e os S-Bahn alemães, e as redes de elétrico com nome de metro, como o Metro Sul do Tejo e os de Granada e de Rouen. O Metro do Porto é um metro ligeiro: circula sobretudo em via própria, mas em parte do percurso segue por ruas.</Info></p>
        </header>
        <Redes redes={redes} desenhos={desenhos} fonte={<>Fonte: empresas de metro e entidades públicas de cada país, com a ligação no <a href="#fontes-redes">quadro do fim da página</a>. {tracado}.</>} />
        <Galeria redes={redes.toSorted((a, b) => desenhos.redes[b.id].c - desenhos.redes[a.id].c)} desenhos={desenhos} fonte={<>{tracado}. Extensões: empresas de metro.</>} />
        <Decadas redes={redes} />
        <section className="me-sem" aria-labelledby="sem-metro">
          <TituloSeccao id="sem-metro">Países da União Europeia sem metro</TituloSeccao>
          <ul>{SEM_METRO.map(([c, nome]) => <li key={c}><BandeiraPais pais={c} largura={26} redonda />{nome}</li>)}</ul>
        </section>
        <Quadro redes={redes} />
      </div>
    </Pagina>
  );
}
