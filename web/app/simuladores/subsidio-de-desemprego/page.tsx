import type { Metadata } from "next";

import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { PaginaSimulador } from "@/components/simuladores/PaginaSimulador";
import { SimuladorDesemprego, TabelaDuracao } from "@/components/simuladores/SubsidioDesemprego";

export const metadata: Metadata = {
  title: "Subsídio de desemprego 2026: simulador do valor e da duração",
  description: "Valor e duração do subsídio de desemprego em 2026, com a idade, os descontos, os limites mínimo e máximo e a majoração de 10 %.",
  alternates: { canonical: "/simuladores/subsidio-de-desemprego" },
};

export default function Desemprego() {
  return (
    <PaginaSimulador caminho="subsidio-de-desemprego" titulo="Subsídio de desemprego" simulador={<SimuladorDesemprego />}
      resumo="O valor é 65 % da remuneração de referência, com um mínimo e um máximo que dependem do IAS. A duração varia entre 150 e 780 dias, conforme a idade e os anos de descontos."
      metodo={<>
        <ul>
          <li><strong>Remuneração de referência.</strong> A soma dos salários dos primeiros 12 dos últimos 14 meses, com os subsídios de férias e de Natal, dividida por 12.</li>
          <li><strong>Valor.</strong> 65 % da remuneração de referência. Não pode ultrapassar 2,5 IAS (1 342,83 € em 2026) nem 75 % da remuneração de referência líquida, ou seja, sem 11 % de Segurança Social e sem o IRS da tabela de retenção.</li>
          <li><strong>Mínimo.</strong> 1 IAS (537,13 €), ou 1,15 IAS (617,70 €) para quem recebia pelo menos o salário mínimo. Não pode ultrapassar a remuneração de referência líquida.</li>
          <li><strong>Condições de acesso.</strong> Pessoas em situação de desemprego involuntário que descontaram pelo menos 360 dias nos 24 meses anteriores.</li>
          <li><strong>Prazo.</strong> O pedido deve ser feito nos 90 dias seguintes ao desemprego. Cada dia de atraso reduz a duração em um dia.</li>
        </ul>
        <p className="sim-fonte">Fonte: <a href="https://www.seg-social.pt/ptss/pssd/documento/cmc0debv9008agw2ys1kly9so" rel="external">Segurança Social, Guia Prático do Subsídio de Desemprego</a> (16 de outubro de 2026) e <a href="https://www.gov.pt/servicos/requerer-o-subsidio-de-desemprego" rel="external">gov.pt</a>. Ver também o <Link href="/trabalho">mercado de trabalho</Link> e o <Link href="/simuladores/fim-do-contrato">fim do contrato</Link>.</p>
      </>}>
      <section className="sim-secao" aria-labelledby="smt-dur"><h2 id="smt-dur">Duração por idade<Info rotulo="Como se lê este gráfico"><Ler>Cada barra é uma situação: a linha é a idade e a coluna os meses de descontos. A parte escura é a duração base e a clara são os dias adicionais por cada cinco anos de descontos.</Ler></Info></h2><TabelaDuracao /></section>
    </PaginaSimulador>
  );
}
