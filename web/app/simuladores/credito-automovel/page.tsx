import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { SimuladorCreditoAutomovel } from "@/components/simuladores/CreditoAutomovel";
import { OutrosSimuladores } from "@/components/simuladores/Outros";
import { SetaMetodo } from "@/components/simuladores/SetaMetodo";
import { numero } from "@/lib/formato";
import { dataHora } from "@/lib/periodos";
import { taxasLegais } from "@/lib/taxasLegais";

import { PartilharPagina } from "@/components/PartilharPagina";
import { ComPartilha } from "@/components/simuladores/PartilharResultado";
export const metadata: Metadata = {
  title: "Crédito automóvel: simulador da prestação e da TAEG",
  description: "Calcule a prestação de um crédito para comprar carro, a TAEG, o imposto do selo, as comissões, o valor residual e o montante total a pagar, com o plano mês a mês.",
  alternates: { canonical: "/simuladores/credito-automovel" },
};

const URL_TAXAS_MAXIMAS = "https://clientebancario.bportugal.pt";

export default function PaginaCreditoAutomovel() {
  const cartao = { titulo: "Crédito automóvel: a prestação", endereco: "lusometro.pt/simuladores/credito-automovel", ficheiro: "simulador-credito-automovel" };
  const t = taxasLegais();
  if (!t) notFound();
  const s = t.selo;
  return (
    <Pagina>
      <div className="pagina-sim">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/simuladores" className="caminho-tema"><IconeTema tema="simuladores" tamanho={16} />Simuladores</Link>
          </nav>
          <PartilharPagina simulador={cartao} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="credito-auto" tamanho={72} classe="tema-icone" />
          <h1>Crédito automóvel</h1>
          <p className="tema-resumo">
            Quanto se paga por mês por um crédito para comprar carro, quanto custa ao todo e qual é a TAEG, com o imposto do selo, as
            comissões e o valor residual. As taxas do imposto do selo são as da lei em vigor, lidas do Portal das Finanças.
          </p>
        </header>

        <ComPartilha simulador={cartao}><SimuladorCreditoAutomovel selo={s} /></ComPartilha>

        <details className="sim-secao sim-metodo">
          <summary><h2 id="sim-metodo">Como se calcula</h2><SetaMetodo /></summary>
          <div className="sim-notas-texto">
            <p>
              A prestação é constante (método francês): prestação = (capital − residual × (1 + i)<sup>−n</sup>) × i ÷ (1 − (1 + i)<sup>−n</sup>),
              em que i é a TAN a dividir por 12 e n o número de meses. Sem valor residual, fica a fórmula habitual.
            </p>
            <ul>
              <li>
                Imposto do selo sobre o montante do crédito aos consumidores: {numero(s.credito_consumo.ano, 2)}{" "}% nos créditos de um ano ou
                mais ({numero(s.credito_consumo.mes, 3)}{" "}% por mês nos mais curtos), pago no início. Sobre os juros e as comissões:{" "}
                {numero(s.juros, 0)}{" "}% (Tabela Geral do Imposto do Selo, verbas 17.2 e 17.3).
              </li>
              <li>
                A TAEG é a taxa anual que iguala o que se recebe (o crédito, menos o que se paga logo: o imposto do selo, a comissão de
                abertura e o seguro) a tudo o que se paga depois, como manda o Decreto-Lei n.º 133/2009. O MTIC é o crédito mais todos os
                encargos.
              </li>
              <li>
                Na locação financeira (leasing) e no ALD, as rendas podem ter IVA e regras próprias: o simulador calcula um crédito com
                prestações, que é o caso do crédito automóvel com reserva de propriedade.
              </li>
              <li>
                O Banco de Portugal fixa, em cada trimestre, a TAEG máxima de cada tipo de crédito automóvel. Os valores em vigor estão no{" "}
                <a href={URL_TAXAS_MAXIMAS}>Portal do Cliente Bancário</a>, em «Taxas máximas». A proposta do banco ou do vendedor (a Ficha de Informação
                Normalizada) tem os valores que contam.
              </li>
            </ul>
            <p className="sim-fonte">
              Fonte das taxas do imposto do selo: <a href={t.fontes.selo}>Tabela Geral do Imposto do Selo</a>, Portal das Finanças, verificada a{" "}
              {dataHora(t.lido)}.
            </p>
          </div>
        </details>

        <OutrosSimuladores atual="/simuladores/credito-automovel" />
      </div>
    </Pagina>
  );
}
