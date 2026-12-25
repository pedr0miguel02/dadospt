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
  title: "Quem paga e quem recebe da União Europeia",
  description: "O que cada país entrega ao orçamento da União Europeia e o que recebe dele, desde 2000: quem paga mais do que recebe, quem recebe mais do que paga, e o caso de Portugal, com os dados da Comissão Europeia.",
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
          <h1>Quem paga e quem recebe da União Europeia</h1>
          <p className="tema-resumo">
            Todos os países entregam dinheiro ao orçamento da União e todos recebem dele. Uns pagam mais do que recebem, outros recebem
            mais do que pagam. Aqui estão os 27, de 2000 a {ultimo}.
          </p>
          <p className="oue-fonte">Dados da Comissão Europeia, verificados a {dataCurta(d.verificado.slice(0, 10))}. A preços de cada ano.</p>
        </header>

        <section className="oue-seccao" aria-labelledby="oue-saldo">
          <TituloSeccao id="oue-saldo">
            A corda da União
            <Info sobre="estas contas"><Ler>É como puxar uma corda: para a esquerda estão os países que pagam mais do que recebem e para a direita os que recebem mais do que pagam. Quanto mais longe do meio, maior a diferença. Ao lado, as contas do país escolhido, ano a ano.</Ler>O saldo é a despesa que a União fez em cada país menos os recursos próprios que o país entregou: a parte do IVA, a contribuição conforme o rendimento nacional, a do plástico por reciclar e os direitos aduaneiros cobrados nas fronteiras. Os direitos aduaneiros contam para o país por onde a mercadoria entra, mesmo que siga para outro. A Bélgica e o Luxemburgo recebem as despesas das instituições europeias que lá têm sede. O NextGenerationEU, que financia os planos de recuperação, é pago com dívida comum e não com estas contribuições: por isso fica à parte e só entra se o juntar. Em euros, as distâncias na corda seguem a raiz quadrada, para se verem também os países pequenos. O saldo não mede tudo o que um país ganha ou perde com o mercado único.</Info>
          </TituloSeccao>
          <PagaRecebe d={d.anos} />
        </section>

        <section className="oue-seccao" aria-labelledby="oue-analise">
          <TituloSeccao id="oue-analise">Portugal e os outros<Info sobre="esta análise">Frases escritas automaticamente a partir dos dados da Comissão Europeia, com regras fixas, sem contar o NextGenerationEU a não ser onde se diz.</Info></TituloSeccao>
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
