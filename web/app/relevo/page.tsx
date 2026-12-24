import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { Acima } from "@/components/relevo/Acima";
import { type Corda, Cordas } from "@/components/relevo/Cordas";
import { Cordilheira, type Monte } from "@/components/relevo/Cordilheira";
import { Corte } from "@/components/relevo/Corte";
import { DoConcelho, type Sitio } from "@/components/relevo/DoConcelho";
import { TituloSeccao } from "@/components/TituloSeccao";
import { analiseRelevo } from "@/lib/analiseRelevo";
import { cartaoRelevo } from "@/lib/cartoes/terra";
import { dadosRelevo, grelhaPais } from "@/lib/relevoDados";
import { concelhos } from "@/lib/territorio";

import "@/app/historias/historias.css";
import "../parlamento/parlamento.css";
import "./relevo.css";

export const metadata: Metadata = {
  title: "O relevo de Portugal: serras, altitudes e o terreno de cada concelho",
  description: "Portugal em cortes de altitude, as serras todas à mesma escala, que parte do país fica acima de cada altitude e o terreno de cada concelho e de cada ilha em três dimensões, com o ponto mais alto.",
  alternates: { canonical: "/relevo" },
};

export default async function PaginaRelevo() {
  const d = dadosRelevo(), g = grelhaPais();
  if (!d || !g) notFound();
  const lista = await concelhos(), nomes = new Map(lista.map((c) => [c.codigo, c]));
  // Em cada corte, o cume com nome mais alto a menos de 2,5 quilómetros
  const cordas: Corda[] = d.linhas.map(([y, i, v]) => { const c = g.cumes.filter((k) => Math.abs(k[3] - y) <= 2.5).sort((a, b) => b[1] - a[1])[0]; return [y, i, v, c && c[1] >= Math.max(...v) * 7 ? [c[0], c[1], c[2]] : null]; });
  const montes: Monte[] = [...[...d.serras].sort((a, b) => b.y - a.y).map((s) => ({ nome: s.nome, cume: s.cume, h: s.h, p: s.p, ilha: false })), ...d.ilhas.map((s) => ({ nome: s.nome, cume: s.cume, h: s.h, p: s.p, ilha: true, modelo: s.modelo }))];
  const sitios: Sitio[] = [
    ...d.concelhos.flatMap(([c, cume, min, media, acima]) => { const t = nomes.get(c); return t ? [{ id: `c-${c}`, slug: t.slug, nome: t.nome, grupo: "Continente", cume, min, media, acima700: acima }] : []; }).sort((a, b) => a.nome.localeCompare(b.nome, "pt")),
    ...d.ilhas.map((s) => ({ id: `c-${s.id}`, slug: null, nome: `Ilha ${/^(Madeira|Graciosa|Terceira)$/.test(s.nome) ? "da" : /^(Pico|Faial|Corvo|Porto Santo)$/.test(s.nome) ? "do" : s.nome === "Flores" ? "das" : "de"} ${s.nome}`, grupo: "Ilhas", cume: [s.h, s.cume, 0, 0, s.modelo ? 1 : 2] as Sitio["cume"], min: 0, media: null, acima700: null })),
  ];
  return (
    <Pagina>
      <div className="pagina-relevo">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/energia-e-ambiente">Energia e ambiente</Link></nav>
          <PartilharPagina cartao={cartaoRelevo(montes)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="relevo" tamanho={72} classe="tema-icone" />
          <h1>O relevo de Portugal</h1>
          <p className="tema-resumo">
            Da planície ao cume: as serras, as altitudes e o terreno de cada concelho.
            <Info sobre="estes dados">As altitudes desenhadas são as do modelo Copernicus, da União Europeia e da Agência Espacial Europeia. As altitudes dos cumes são as dos vértices geodésicos e dos pontos cotados da Direção-Geral do Território. Como o relevo não muda, estes dados não têm data de atualização.</Info>
          </p>
        </header>
        <Cordas cordas={cordas} />
        <Corte />
        <Acima hipso={d.hipso} altos={d.concelhos.map((c) => c[1][0])} area={d.area} />
        <Cordilheira montes={montes} />
        <DoConcelho sitios={sitios} />
        <section aria-labelledby="rl-frases"><TituloSeccao id="rl-frases">O que os números mostram</TituloSeccao><Analise itens={analiseRelevo(d, nomes)} /></section>
        <p className="parlamento-nota nota-fim">
          Fontes: Direção-Geral do Território, <a href="https://dados.gov.pt/datasets/altimetria-de-portugal-continental-1-50-000">altimetria de Portugal continental 1:50 000</a> e Carta Administrativa Oficial de Portugal, com licença CC BY 4.0; <a href="https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM">modelo de altitudes Copernicus</a>, © DLR e.V. 2010-2014 e © Airbus Defence and Space GmbH 2014-2018, disponibilizado no âmbito do COPERNICUS pela União Europeia e pela ESA; altitudes máximas do <a href="https://srea.azores.gov.pt">Serviço Regional de Estatística dos Açores</a>, da <a href="https://estatistica.madeira.gov.pt">Direção Regional de Estatística da Madeira</a> e do <a href="https://www.visitportugal.com">Turismo de Portugal</a>. As áreas protegidas estão <Link href="/areas-protegidas">noutra página</Link>.
        </p>
      </div>
    </Pagina>
  );
}
