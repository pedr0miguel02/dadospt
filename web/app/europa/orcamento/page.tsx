import { verificadoEm } from "@/lib/verificado";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { Analise } from "@/components/Analise";
import { PagaRecebe } from "@/components/europa/PagaRecebe";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoOrcamentoUE } from "@/lib/cartoes/mundo";
import { analiseOrcamentoUE, dadosOrcamentoUE } from "@/lib/orcamentoUE";
import { dataCurta } from "@/lib/periodos";

import "./orcamento.css";

export const metadata: Metadata = {
  title: "Orçamento da União Europeia: contribuição e fundos de cada país",
  description: "Contribuição de cada país para o orçamento da União Europeia e fundos recebidos, desde 2000, com o saldo de Portugal. Dados da Comissão Europeia.",
  alternates: { canonical: "/europa/orcamento" },
};

export default function OrcamentoDaUE() {
  const d = dadosOrcamentoUE();
  if (!d) notFound();
  const cartao = cartaoOrcamentoUE();
  const ultimo = Object.keys(d.anos).at(-1)!;
  return (
    <Pagina>
      <div className="pagina-tema pagina-orcamento-ue">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/europa">Europa</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="orcamento-ue" tamanho={72} classe="tema-icone" />
          <h1>Orçamento da União Europeia</h1>
          <p className="tema-resumo">Todos os países contribuem para o orçamento da União Europeia e todos recebem fundos. Em alguns, a contribuição é superior aos fundos recebidos; noutros, é inferior. A página mostra os 27 países entre 2000 e {ultimo}.</p>
          <p className="oue-fonte">Dados da Comissão Europeia, verificados a {dataCurta(verificadoEm("orcamento_ue", d.verificado).slice(0, 10))}. A preços de cada ano.</p>
        </header>

        <section className="oue-seccao" aria-labelledby="oue-saldo">
          <TituloSeccao id="oue-saldo">
            Saldo de cada país com o orçamento da União
            <Info sobre="estas contas"><Ler>À esquerda estão os países que contribuem mais do que recebem e à direita os que recebem mais do que contribuem. Quanto mais afastados do centro, maior a diferença. Ao lado estão os valores do país escolhido em cada ano.</Ler>O saldo é a despesa que a União fez em cada país menos os recursos próprios entregues pelo país: a parte do IVA, a contribuição conforme o rendimento nacional, a do plástico por reciclar e os direitos aduaneiros cobrados nas fronteiras. Os direitos aduaneiros são atribuídos ao país por onde a mercadoria entra, mesmo que siga para outro. A Bélgica e o Luxemburgo recebem as despesas das instituições europeias que lá têm sede. O NextGenerationEU, que financia os planos de recuperação, é pago com dívida comum e não com estas contribuições: por isso só é incluído se ativar essa opção. Em euros, as distâncias são proporcionais à raiz quadrada, para que os países pequenos sejam visíveis. O saldo não mede os efeitos económicos do mercado único.</Info>
          </TituloSeccao>
          <PagaRecebe d={d.anos} />
        </section>

        <section className="oue-seccao" aria-labelledby="oue-analise">
          <TituloSeccao id="oue-analise">Principais resultados<Info sobre="esta análise">Textos gerados automaticamente a partir dos dados da Comissão Europeia, com regras fixas, sem o NextGenerationEU, exceto quando indicado.</Info></TituloSeccao>
          <Analise itens={analiseOrcamentoUE(d)} />
        </section>

        <p className="oue-fonte fim">
          <span>
            Fonte: <a href={d.url} rel="noopener">Comissão Europeia, EU spending and revenue</a>. Os projetos pagos em Portugal pelo PRR e pelo Portugal
            2030 estão em <Link href="/fundos-europeus">Fundos europeus</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
