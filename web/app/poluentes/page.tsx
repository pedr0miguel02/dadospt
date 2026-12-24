import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { Poluentes } from "@/components/poluentes/Poluentes";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoPoluentes } from "@/lib/cartoes/pessoas";
import { nomePais } from "@/lib/paisesMundo";
import { analisePoluentes, dadosPoluentes } from "@/lib/poluentes";

import "../parlamento/parlamento.css";
import "./poluentes.css";

export const metadata: Metadata = {
  title: "Poluição do ar: de onde vem e o que falta cumprir",
  description: "As partículas, os óxidos de azoto e de enxofre, o amoníaco e os outros poluentes que Portugal lança para o ar desde 1990, por fonte, e os compromissos de redução dos 27 países da União Europeia.",
  alternates: { canonical: "/poluentes" },
};

export default function PaginaPoluentes() {
  const d = dadosPoluentes();
  if (!d) notFound();
  const nomes = Object.fromEntries(Object.keys(d.compromissos.paises.SOX).map((g) => [g, nomePais(g === "EL" ? "GR" : g)]));
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-poluentes">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <Link href="/temas/energia-e-ambiente">Energia e ambiente</Link>
          </nav>
          <PartilharPagina cartao={cartaoPoluentes(d)} />
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="poluentes" tamanho={72} classe="tema-icone" />
          <h1>O que vai para o ar</h1>
          <p className="tema-resumo">As lareiras, os carros, as fábricas, os animais: quanto lança cada fonte para o ar que se respira, desde {d.anos[0]}, e o que Portugal se comprometeu a reduzir.</p>
        </header>
        <Poluentes d={d} nomes={nomes} />
        <section className="parlamento-seccao" aria-labelledby="fum-analise">
          <TituloSeccao id="fum-analise">Em resumo<Info sobre="esta análise">Frases escritas automaticamente a partir dos dados, com regras fixas.</Info></TituloSeccao>
          <Analise itens={analisePoluentes(d)} />
          <p className="parlamento-nota">Fonte: Eurostat; Diretiva (UE) 2016/2284, anexo II (compromissos).</p>
        </section>
        <p className="parlamento-fonte"><span>Fonte: <a href={d.url} rel="noopener">Eurostat, poluentes atmosféricos por fonte</a>, com os inventários nacionais; <a href="https://eur-lex.europa.eu/eli/dir/2016/2284/oj?locale=pt" rel="noopener">Diretiva (UE) 2016/2284</a>, transposta pelo <a href="https://diariodarepublica.pt/dr/detalhe/decreto-lei/84-2018-116747964" rel="noopener">Decreto-Lei n.º 84/2018</a>.</span></p>
      </div>
    </Pagina>
  );
}
