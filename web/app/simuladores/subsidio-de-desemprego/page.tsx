import type { Metadata } from "next";

import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { PaginaSimulador } from "@/components/simuladores/PaginaSimulador";
import { SimuladorDesemprego, TabelaDuracao } from "@/components/simuladores/SubsidioDesemprego";

export const metadata: Metadata = {
  title: "Simulador do subsídio de desemprego 2026: valor e duração",
  description: "Quanto se recebe de subsídio de desemprego em 2026 e durante quantos dias, com a idade, os descontos, os limites mínimo e máximo e o aumento de 10 %.",
  alternates: { canonical: "/simuladores/subsidio-de-desemprego" },
};

export default function Desemprego() {
  return (
    <PaginaSimulador caminho="subsidio-de-desemprego" titulo="Subsídio de desemprego" simulador={<SimuladorDesemprego />}
      resumo="São 65 % do que se ganhava, entre um mínimo e um máximo que dependem do IAS. A duração vai de 150 a 780 dias, com a idade e os anos de descontos."
      metodo={<>
        <ul>
          <li><strong>Remuneração de referência.</strong> A soma dos salários dos primeiros 12 dos últimos 14 meses, com os subsídios de férias e de Natal, a dividir por 12.</li>
          <li><strong>Valor.</strong> 65 % da remuneração de referência. Não pode passar de 2,5 IAS (1 342,83 € em 2026) nem de 75 % da remuneração de referência líquida, ou seja, sem 11 % de Segurança Social e sem o IRS da tabela de retenção.</li>
          <li><strong>Mínimo.</strong> 1 IAS (537,13 €), ou 1,15 IAS (617,70 €) para quem ganhava pelo menos o salário mínimo. Nunca mais do que a remuneração de referência líquida.</li>
          <li><strong>Quem tem direito.</strong> Quem ficou desempregado sem ser por vontade própria e descontou pelo menos 360 dias nos 24 meses anteriores.</li>
          <li><strong>Prazo.</strong> O pedido faz-se nos 90 dias seguintes ao desemprego. Cada dia de atraso é um dia a menos.</li>
        </ul>
        <p className="sim-fonte">Fonte: <a href="https://www.seg-social.pt/ptss/pssd/documento/cmc0debv9008agw2ys1kly9so" rel="external">Segurança Social, Guia Prático do Subsídio de Desemprego</a> (16 de outubro de 2026) e <a href="https://www.gov.pt/servicos/requerer-o-subsidio-de-desemprego" rel="external">gov.pt</a>. Ver também o <Link href="/trabalho">mercado de trabalho</Link> e o <Link href="/simuladores/fim-do-contrato">fim do contrato</Link>.</p>
      </>}>
      <section className="sim-secao" aria-labelledby="smt-dur"><h2 id="smt-dur">Quantos dias, em cada idade<Info rotulo="Como se lê este gráfico"><Ler>Cada barra é uma situação: a linha é a idade e a coluna os meses de descontos. A parte escura são os dias a que se tem direito e a clara os que se somam por cada cinco anos de descontos.</Ler></Info></h2><TabelaDuracao /></section>
    </PaginaSimulador>
  );
}
