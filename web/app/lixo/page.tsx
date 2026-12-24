import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Embalagens } from "@/components/lixo/Embalagens";
import { Europa } from "@/components/lixo/Europa";
import { Mapa } from "@/components/lixo/Mapa";
import { Monte } from "@/components/lixo/Monte";
import { Saco } from "@/components/lixo/Saco";
import { Tapetes } from "@/components/lixo/Tapetes";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoLixo } from "@/lib/cartoes/pais";
import { analiseLixo, dadosLixo, medidasLixo, paisesLixo } from "@/lib/lixoDados";
import { concelhos } from "@/lib/territorio";

import "@/app/historias/historias.css";
import "../parlamento/parlamento.css";
import "./lixo.css";

export const metadata: Metadata = {
  title: "O lixo que fazemos: quanto, o quê e para onde vai, em cada concelho",
  description: "Os quilos de lixo por pessoa em cada concelho, o que se separa, o que vai dentro do saco, quanto se enterra, se queima e se recicla, e a comparação com a União Europeia.",
  alternates: { canonical: "/lixo" },
};

export default async function PaginaLixo() {
  const d = dadosLixo(), medidas = medidasLixo();
  if (!d || medidas.length < 3) notFound();
  const nomes = Object.fromEntries((await concelhos()).map((c) => [c.codigo, c.nome]));
  const lugares = [{ c: "PT", n: "Portugal", l: d.concelhos.PT }, ...Object.entries(d.concelhos).filter(([c]) => c !== "PT" && nomes[c]).map(([c, l]) => ({ c, n: nomes[c], l })).sort((a, b) => a.n.localeCompare(b.n, "pt"))];
  return (
    <Pagina>
      <div className="pagina-lixo">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/energia-e-ambiente">Energia e ambiente</Link></nav>
          <PartilharPagina cartao={cartaoLixo(medidas[0], nomes)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="lixo" tamanho={72} classe="tema-icone" />
          <h1>O lixo que fazemos</h1>
          <p className="tema-resumo">
            Quanto lixo faz cada pessoa, o que vai dentro do saco e onde é que ele acaba.
            <Info sobre="estes dados">São os resíduos urbanos: o lixo das casas e o que se lhe parece, dos restaurantes, das lojas e das ruas. Os números por concelho são do INE, a composição do saco é da Agência Portuguesa do Ambiente e a comparação com os outros países é do Eurostat. Mudam uma vez por ano.</Info>
          </p>
        </header>
        <Monte lugares={lugares} ano={d.ano} />
        <Saco />
        <Tapetes anos={d.anos} destino={d.destino} />
        <Mapa medidas={medidas} nomes={nomes} />
        <Embalagens d={d.embalagens} />
        <Europa paises={paisesLixo(d)} />
        <section aria-labelledby="lix-frases"><TituloSeccao id="lix-frases" fonte="INE, Eurostat e Agência Portuguesa do Ambiente">O que os números mostram</TituloSeccao><Analise itens={analiseLixo(d, medidas, nomes)} /></section>
        <p className="parlamento-nota nota-fim">
          Fontes: <a href="https://www.ine.pt/xurl/ind/0012765">INE</a>, estatísticas dos resíduos urbanos; <a href="https://apambiente.pt/sites/default/files/_Residuos/Producao_Gest%C3%A3o_Residuos/Dados%20RU/2024/raru_2024.pdf">Agência Portuguesa do Ambiente</a>, Relatório Anual Resíduos Urbanos 2024; <a href="https://ec.europa.eu/eurostat/databrowser/view/env_wasmun/default/table">Eurostat</a>, tratamento dos resíduos urbanos e reciclagem das embalagens; <a href="https://eur-lex.europa.eu/legal-content/PT/TXT/?uri=CELEX:01994L0062-20180704">Diretiva 94/62/CE</a>, metas de reciclagem.
        </p>
      </div>
    </Pagina>
  );
}
