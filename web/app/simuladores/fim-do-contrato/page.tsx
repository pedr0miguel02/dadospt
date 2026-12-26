import type { Metadata } from "next";

import Link from "@/components/Ligacao";
import { SimuladorFimContrato } from "@/components/simuladores/FimContrato";
import { PaginaSimulador } from "@/components/simuladores/PaginaSimulador";

export const metadata: Metadata = {
  title: "Compensação por despedimento e fim de contrato: simulador",
  description: "Compensação devida no despedimento coletivo, na extinção do posto de trabalho ou no fim de um contrato a termo, com as regras de cada período.",
  alternates: { canonical: "/simuladores/fim-do-contrato" },
};

export default function FimDoContrato() {
  const hoje = `${new Date().getFullYear()}-12-31`;
  return (
    <PaginaSimulador caminho="fim-do-contrato" titulo="Compensação no fim do contrato" simulador={<SimuladorFimContrato hoje={hoje} />}
      resumo="A compensação por ano de contrato foi de 30 dias de salário, depois de 20 e de 12. Desde maio de 2023 é de 14 dias. O simulador aplica a cada período a regra respetiva."
      metodo={<>
        <ul>
          <li><strong>Despedimento coletivo, extinção do posto e inadaptação.</strong> 14 dias de retribuição base e diuturnidades por ano, pelo tempo de contrato desde 1 de maio de 2023, e 12 dias pelo tempo entre outubro de 2013 e essa data.</li>
          <li><strong>Contratos anteriores a novembro de 2011.</strong> Um mês por ano até 31 de outubro de 2012 e 20 dias por ano até 30 de setembro de 2013.</li>
          <li><strong>Contratos de novembro de 2011 a setembro de 2013.</strong> 20 dias por ano até 30 de setembro de 2013.</li>
          <li><strong>Contratos que ainda não tinham três anos em outubro de 2013.</strong> 18 dias por ano até completarem três anos.</li>
          <li><strong>Contratos a termo.</strong> 24 dias por ano desde 1 de maio de 2023 e 18 dias por ano antes disso.</li>
          <li><strong>Limites.</strong> No despedimento, no máximo 12 salários (ou 240 salários mínimos) e, nos contratos anteriores a outubro de 2013, no mínimo três. O salário considerado tem o limite de 20 salários mínimos.</li>
        </ul>
        <p>O valor de um dia é a retribuição base mais as diuturnidades dividida por 30, e as frações de ano são consideradas proporcionalmente. Um contrato coletivo de trabalho pode prever um valor superior.</p>
        <p className="sim-fonte">Fontes: Código do Trabalho, artigos 344.º, 345.º e 366.º; Lei n.º 69/2013, artigo 5.º; Lei n.º 13/2023; <a href="https://www.dgert.gov.pt/compensacao-por-despedimento-coletivo-artigo-366-o" rel="external">Direção-Geral do Emprego e das Relações de Trabalho</a>. Ver também o <Link href="/simuladores/subsidio-de-desemprego">subsídio de desemprego</Link>.</p>
      </>} />
  );
}
