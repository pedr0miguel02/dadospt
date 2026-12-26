import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Autocarros } from "@/components/estradas/Autocarros";
import { Concelhos } from "@/components/estradas/Concelhos";
import { Dias } from "@/components/estradas/Dias";
import { Negros } from "@/components/estradas/Negros";
import { Relogio } from "@/components/estradas/Relogio";
import { Travagem } from "@/components/estradas/Travagem";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoEstradas } from "@/lib/cartoes/pais";
import { analiseEstradas, dadosEstradas, paisesEstradas, populacao } from "@/lib/estradasDados";
import { concelhos } from "@/lib/territorio";

import "@/app/historias/historias.css";
import "../parlamento/parlamento.css";
import "./estradas.css";

export const metadata: Metadata = {
  title: "Acidentes rodoviários em Portugal: vítimas por concelho, hora e dia",
  description: "Vítimas de acidentes de viação em Portugal por hora, dia, mês, idade e veículo, em cada concelho, pontos negros, registo diário e comparação com a União Europeia.",
  alternates: { canonical: "/acidentes-na-estrada" },
};

export default async function PaginaEstradas() {
  const d = dadosEstradas();
  if (!d) notFound();
  const pop = populacao(), lugares = (await concelhos()).map((c) => ({ c: c.codigo, n: c.nome, h: d.anos.map((a) => pop.v[String(a)]?.[c.codigo] ?? null) })).sort((a, b) => a.n.localeCompare(b.n, "pt"));
  const media = d.anos.map((a, i) => (pop.pais[String(a)] ? (d.pais[i][1] / pop.pais[String(a)]) * 1000 : null));
  return (
    <Pagina>
      <div className="pagina-estradas">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/transportes">Transportes</Link></nav>
          <PartilharPagina cartao={cartaoEstradas(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="acidentes-na-estrada" tamanho={72} classe="tema-icone" />
          <h1>Acidentes rodoviários</h1>
          <p className="tema-resumo">Vítimas de acidentes de viação por concelho, hora, dia da semana, idade e tipo de veículo, e comparação com os outros países da União Europeia. <Info sobre="estes dados">Os acidentes com vítimas são os que a Autoridade Nacional de Segurança Rodoviária conta a partir dos registos da GNR, da PSP e das polícias das regiões autónomas. Os totais anuais incluem as mortes nos 30 dias seguintes ao acidente. O registo diário é provisório e inclui apenas as mortes no local ou a caminho do hospital.</Info>
          </p>
        </header>
        <Autocarros anos={d.anos} dims={d.dims} />
        <Relogio anos={d.anos} dims={d.dims} />
        <Concelhos anos={d.anos} concelhos={d.concelhos} lugares={lugares} media={media} />
        <Negros pontos={d.pontos} anos={d.anosPontos} />
        <Dias diario={d.diario} />
        <Travagem anos={d.europa.anos} paises={paisesEstradas(d)} />
        <section aria-labelledby="est-frases"><TituloSeccao id="est-frases" fonte="ANSR e Eurostat">Principais resultados</TituloSeccao><Analise itens={analiseEstradas(d)} /></section>
        <p className="parlamento-nota nota-fim">
          Fontes: <a href="https://observatorioansr.pt/sinistralidade/">Autoridade Nacional de Segurança Rodoviária</a>, relatório das vítimas a 30 dias, pontos negros e registo diário da GNR e da PSP; <a href="https://ec.europa.eu/eurostat/databrowser/view/sdg_11_40/default/table">Eurostat</a>, mortos na estrada por país; <a href="https://www.ine.pt">INE</a>, população média anual.
        </p>
      </div>
    </Pagina>
  );
}
