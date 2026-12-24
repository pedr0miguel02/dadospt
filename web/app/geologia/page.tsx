import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Carote } from "@/components/chao/Carote";
import { Nascimento } from "@/components/chao/Nascimento";
import { Rochas } from "@/components/chao/Rochas";
import { Sitios } from "@/components/chao/Sitios";
import { Vulcoes } from "@/components/chao/Vulcoes";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoGeologia } from "@/lib/cartoes/terra";
import { analiseGeologia, dadosGeologia, vulcoes } from "@/lib/chaoDados";
import { noMar } from "@/lib/mar";
import { dadosMar } from "@/lib/marDados";
import { concelhos } from "@/lib/territorio";

import "@/app/historias/historias.css";
import "../parlamento/parlamento.css";
import "./geologia.css";

export const metadata: Metadata = {
  title: "A geologia de Portugal: a idade do chão, as rochas, os vulcões e os geossítios",
  description: "Veja o chão de Portugal a formar-se ao longo de mais de 500 milhões de anos, descubra que rochas há debaixo do seu concelho, as erupções dos Açores e os quase 300 geossítios do inventário nacional.",
  alternates: { canonical: "/geologia" },
};

export default async function PaginaGeologia() {
  const d = dadosGeologia(), v = vulcoes(), mar = dadosMar();
  if (!d) notFound();
  const todos = await concelhos(), lugares = Object.fromEntries(todos.filter((c) => Number(c.codigo.slice(0, 2)) <= 18).map((c) => [c.codigo, { nome: c.nome, slug: c.slug }])), nomes = Object.fromEntries(Object.entries(lugares).map(([k, x]) => [k, x.nome]));
  const pontos = d.sitios.flatMap(([, lon, lat, c], i): [number, number, number][] => (c === null && lon < -12 && lon > -32 && lat > 29 && lat < 41 ? [[i, ...noMar(lon, lat).map((x) => Math.round(x * 10) / 10) as [number, number]]] : []));
  return (
    <Pagina>
      <div className="pagina-geologia">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/energia-e-ambiente">Energia e ambiente</Link></nav>
          <PartilharPagina cartao={cartaoGeologia(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="geologia" tamanho={72} classe="tema-icone" />
          <h1>A geologia de Portugal</h1>
          <p className="tema-resumo">
            De que é feito o chão do país, que idade tem e onde a Terra ainda se mexe.
            <Info sobre="estes dados">O mapa geológico é o de Espanha e Portugal à escala de um para um milhão, do Laboratório Nacional de Energia e Geologia e do instituto geológico espanhol. Só muda quando sai uma edição nova. As erupções dos Açores leem-se todas as semanas no Programa Global de Vulcanismo.</Info>
          </p>
        </header>
        <Nascimento d={d} />
        <Carote d={d} lugares={lugares} />
        <Rochas d={d} lugares={lugares} />
        {v && <Vulcoes vulcoes={v.vulcoes} erupcoes={v.erupcoes} />}
        <Sitios sitios={d.sitios} unidades={d.unidades} nomes={nomes} ilhas={{ d: mar?.portugal ?? "", pontos }} />
        <section aria-labelledby="gg-frases"><TituloSeccao id="gg-frases" fonte="LNEG e IGME, ICNF e Smithsonian Institution">O que os números mostram</TituloSeccao><Analise itens={analiseGeologia(d, v, lugares)} /></section>
        <p className="parlamento-nota nota-fim">
          Fontes: <a href="https://www.lneg.pt">Laboratório Nacional de Energia e Geologia</a> e <a href="https://www.igme.es">Instituto Geológico y Minero de España</a>, Mapa Geológico de Espanha e Portugal, 1:1 000 000; <a href="https://stratigraphy.org">Comissão Internacional de Estratigrafia</a>, Tabela Cronostratigráfica Internacional; <a href="https://volcano.si.edu">Smithsonian Institution, Global Volcanism Program</a>, erupções; <a href="https://www.icnf.pt">Instituto da Conservação da Natureza e das Florestas</a>, inventário de geossítios; Comissão Nacional da UNESCO, geoparques; Direção-Geral do Território, Carta Administrativa Oficial de Portugal; modelo de altitudes Copernicus. Os <Link href="/meteorologia/sismos">sismos</Link>, as <Link href="/minas">minas e pedreiras</Link> e o <Link href="/relevo">relevo</Link> têm página própria.
        </p>
      </div>
    </Pagina>
  );
}
