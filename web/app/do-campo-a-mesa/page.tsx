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
  title: "Produção e consumo de alimentos em Portugal",
  description: "Grau de autossuficiência alimentar de Portugal, calorias disponíveis por dia, produção agrícola de cada região, produção de vinho por concelho e exportações de alimentos.",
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
          <h1>Produção e consumo de alimentos</h1>
          <p className="tema-resumo">Percentagem dos alimentos consumidos em Portugal que é produzida no país, culturas de cada região e comércio com o estrangeiro. <Info sobre="estes dados">Os balanços de aprovisionamento, a balança alimentar e as colheitas são do INE; as exportações e as importações são do Eurostat. Os dados são atualizados uma vez por ano e os do último ano são provisórios. O peixe só está incluído nas calorias e no comércio, porque as restantes fontes do INE não o abrangem da mesma forma.</Info>
          </p>
        </header>
        <Mesa mesa={d.mesa} />
        <Roda d={d.calorias} />
        <Selos ano={d.culturas.ano} regioes={d.culturas.regioes} lista={d.culturas.lista} />
        <Vinho d={d.vinho} nomes={nomes} />
        <Navio d={d.comercio} paises={paises} />
        <section aria-labelledby="cmp-frases"><TituloSeccao id="cmp-frases" fonte="INE e Eurostat">Principais resultados</TituloSeccao><Analise itens={analiseCampo(d, nomes)} /></section>
        <p className="parlamento-nota nota-fim">
          Fontes: <a href="https://www.ine.pt/xurl/ind/0000182">INE</a>, balanços de aprovisionamento, balança alimentar portuguesa, estatísticas da produção vegetal, produção vinícola declarada (com dados do Instituto da Vinha e do Vinho) e inquérito à produção de azeite; <a href="https://ec.europa.eu/eurostat/databrowser/view/ds-045409/legacyMultiFreq/table">Eurostat</a>, comércio internacional por produto. Os dados da pesca estão na página <Link href="/mar">Mar português</Link>.
        </p>
      </div>
    </Pagina>
  );
}
