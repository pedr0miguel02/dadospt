import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { SimuladorCredito } from "@/components/simuladores/Credito";
import { OutrosSimuladores } from "@/components/simuladores/Outros";
import { dadosCredito } from "@/lib/simuladores";
import { SetaMetodo } from "@/components/simuladores/SetaMetodo";

import { PartilharPagina } from "@/components/PartilharPagina";
import { ComPartilha } from "@/components/simuladores/PartilharResultado";
export const metadata: Metadata = {
  title: "Crédito à habitação: simulador da prestação",
  description: "Calcule a prestação do crédito à habitação a partir do montante, do prazo e da taxa de juro, simule um crédito em curso e veja quanto muda a prestação se a Euribor subir ou descer.",
  alternates: { canonical: "/simuladores/credito-habitacao" },
};

export default function CreditoHabitacao() {
  const cartao = { titulo: "Crédito à habitação: a prestação", endereco: "lusometro.pt/simuladores/credito-habitacao", ficheiro: "simulador-credito-habitacao" };
  const { euribor, mesEuribor, referencia } = dadosCredito();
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
          <IconeTema tema="credito" tamanho={72} classe="tema-icone" />
          <h1>Crédito à habitação</h1>
          <p className="tema-resumo">
            Quanto se paga por mês por um crédito à habitação, novo ou já em curso, e quanto muda a prestação se a taxa de juro
            subir ou descer. A Euribor é a do Banco Central Europeu, atualizada todos os meses.
          </p>
        </header>

        <ComPartilha simulador={cartao}><SimuladorCredito euribor={euribor} referencia={referencia} mesEuribor={mesEuribor} /></ComPartilha>

        <details className="sim-secao sim-metodo">
          <summary><h2 id="sim-metodo">Como se calcula</h2><SetaMetodo /></summary>
          <div className="sim-notas-texto">
            <p>
              A prestação é constante (é o método mais usado em Portugal): prestação = capital × i ÷ (1 − (1 + i)<sup>−n</sup>), em
              que i é a taxa anual nominal a dividir por 12 e n o número de meses. Em cada mês, os juros são a taxa mensal sobre o
              capital em dívida; o resto da prestação amortiza o capital.
            </p>
            <ul>
              <li>
                Na taxa variável, a taxa é a Euribor mais o spread do banco. O simulador usa a média do último mês publicada pelo
                Banco Central Europeu, que é a referência habitual dos contratos: em cada revisão, conta a média do mês anterior.
              </li>
              <li>
                Nos créditos para habitação própria, os juros não pagam imposto do selo; nos outros (por exemplo, para arrendar),
                pagam 4 % (Tabela Geral do Imposto do Selo, verba 17.3.1).
              </li>
              <li>
                Não entram os seguros de vida e multirriscos, as comissões, o imposto do selo sobre o valor do empréstimo, pago no
                início, nem a TAEG. A proposta do banco (a Ficha de Informação Normalizada Europeia) tem os valores certos.
              </li>
            </ul>
            <p className="sim-fonte">
              Fontes: {euribor[0] && <><a href={euribor[0].url}>Banco Central Europeu</a> (Euribor, média mensal)</>}
              {referencia && <>; <a href={referencia.url}>Banco de Portugal</a> (taxa de juro dos novos empréstimos à habitação)</>}.
              A Euribor reproduz-se para fins não comerciais (ver <Link href="/fontes#licencas">licenças e reutilização</Link>).
            </p>
          </div>
        </details>

        <OutrosSimuladores atual="/simuladores/credito-habitacao" />
      </div>
    </Pagina>
  );
}
