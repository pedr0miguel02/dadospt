import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Mesa } from "@/components/campo/Mesa";
import { Navio } from "@/components/campo/Navio";
import { Roda } from "@/components/campo/Roda";
import { Selos } from "@/components/campo/Selos";
import { Vinho } from "@/components/campo/Vinho";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { analiseCampo, dadosCampo } from "@/lib/campoDados";
import { cartaoCampo } from "@/lib/cartoes/pais";
import { nomePais } from "@/lib/paisesMundo";
import { concelhos } from "@/lib/territorio";

import "@/app/historias/historias.css";
import "../parlamento/parlamento.css";
import "./campo.css";

export const metadata: Metadata = {
  title: "Do campo à mesa: o que Portugal produz, come e vende lá fora",
  description: "Que parte do pão, da carne, da fruta e do azeite é produzida em Portugal, as calorias de um dia, a região de cada cultura, o vinho de cada concelho e o que se exporta.",
  alternates: { canonical: "/do-campo-a-mesa" },
};

export default async function PaginaCampo() {
  const d = dadosCampo();
  if (!d) notFound();
  const nomes = Object.fromEntries((await concelhos()).map((c) => [c.codigo, c.nome])), paises = Object.fromEntries(d.comercio.produtos.flatMap((p) => p.d).map(([c]) => [c, nomePais(c === "UK" ? "GB" : c === "EL" ? "GR" : c)]));
  return (
    <Pagina>
      <div className="pagina-campo">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/agricultura-e-pescas">Agricultura e pescas</Link></nav>
          <PartilharPagina cartao={cartaoCampo(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="do-campo-a-mesa" tamanho={72} classe="tema-icone" />
          <h1>Do campo à mesa</h1>
          <p className="tema-resumo">
            O que Portugal consegue produzir do que come, que região dá o quê e o que vai para fora.
            <Info sobre="estes dados">Os balanços de aprovisionamento, a balança alimentar e as colheitas são do INE; as vendas e as compras ao estrangeiro são do Eurostat. Os números mudam uma vez por ano e os do último ano são provisórios. As fontes do INE não cobrem o peixe da mesma maneira, por isso ele só aparece nas calorias e no comércio.</Info>
          </p>
        </header>
        <Mesa mesa={d.mesa} />
        <Roda d={d.calorias} />
        <Selos ano={d.culturas.ano} regioes={d.culturas.regioes} lista={d.culturas.lista} />
        <Vinho d={d.vinho} nomes={nomes} />
        <Navio d={d.comercio} paises={paises} />
        <section aria-labelledby="cmp-frases"><TituloSeccao id="cmp-frases" fonte="INE e Eurostat">O que os números mostram</TituloSeccao><Analise itens={analiseCampo(d, nomes)} /></section>
        <p className="parlamento-nota nota-fim">
          Fontes: <a href="https://www.ine.pt/xurl/ind/0000182">INE</a>, balanços de aprovisionamento, balança alimentar portuguesa, estatísticas da produção vegetal, produção vinícola declarada (com dados do Instituto da Vinha e do Vinho) e inquérito à produção de azeite; <a href="https://ec.europa.eu/eurostat/databrowser/view/ds-045409/legacyMultiFreq/table">Eurostat</a>, comércio internacional por produto. No mar e na lota, veja <Link href="/mar">o mar português</Link>.
        </p>
      </div>
    </Pagina>
  );
}
