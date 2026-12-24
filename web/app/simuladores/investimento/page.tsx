import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { SimuladorInvestimento } from "@/components/simuladores/Investimento";
import { OutrosSimuladores } from "@/components/simuladores/Outros";
import { SetaMetodo } from "@/components/simuladores/SetaMetodo";
import { dadosInvestimento } from "@/lib/simuladores";

import { PartilharPagina } from "@/components/PartilharPagina";
import { ComPartilha } from "@/components/simuladores/PartilharResultado";
export const metadata: Metadata = {
  title: "Simulador de investimento e juros compostos",
  description: "Quanto vale no fim um investimento com entregas mensais: juros compostos, comissões, imposto de 28 % sobre os ganhos e inflação; ou quanto pôr por mês para chegar a um valor. Comparação com depósitos e Obrigações do Tesouro.",
  alternates: { canonical: "/simuladores/investimento" },
};

export default function Investimento() {
  const cartao = { titulo: "Investimento: quanto pode render", endereco: "lusometro.pt/simuladores/investimento", ficheiro: "simulador-investimento" };
  const d = dadosInvestimento();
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
          <IconeTema tema="investimento" tamanho={72} classe="tema-icone" />
          <h1>Investimento</h1>
          <p className="tema-resumo">
            Quanto vale no fim um montante inicial e uma entrega todos os meses, com juros compostos, comissões, imposto sobre os
            ganhos e inflação. Ou o contrário: quanto pôr por mês para chegar a um valor.
          </p>
        </header>

        <ComPartilha simulador={cartao}><SimuladorInvestimento depositos={d.depositos} ot={d.ot} inflacao={d.inflacao} /></ComPartilha>

        <details className="sim-secao sim-metodo">
          <summary><h2 id="sim-metodo">Como se calcula</h2><SetaMetodo /></summary>
          <div className="sim-notas-texto">
            <ul>
              <li>
                <strong>Juros compostos, mês a mês.</strong> O saldo rende à taxa mensal equivalente à anual escrita, (1 + taxa)^(1/12) − 1,
                paga a comissão mensal equivalente à anual e recebe a entrega do mês, no fim do mês. As entregas sobem no início de cada
                ano pelo aumento escolhido.
              </li>
              <li>
                <strong>Imposto.</strong> Os juros e as mais-valias pagam IRS à taxa de 28 % (artigos 71.º e 72.º do Código do IRS), salvo
                se o contribuinte optar por os englobar. Com «Todos os anos», o imposto sai no fim de cada ano sobre os juros desse ano,
                como nos depósitos; com «Só no fim», paga-se uma vez, no fim, sobre a diferença entre o valor final e o que se investiu,
                como na venda de um fundo de acumulação ou de ações. Os PPR, os certificados de aforro e do Tesouro e as contas
                poupança com benefícios têm regras próprias, que aqui não se contam.
              </li>
              <li>
                <strong>Inflação.</strong> O valor em euros de hoje divide o valor de cada ano pela subida dos preços até lá, à taxa
                escolhida.{d.inflacao && <> Começa na inflação média dos últimos 12 meses publicada pelo INE ({d.inflacao.periodo}; ver a página da <Link href="/indicadores/inflacao">inflação</Link>).</>}
              </li>
              <li>
                <strong>Rentabilidade depois de custos e impostos</strong>: a taxa anual constante que, sem comissões nem impostos e com as
                mesmas entregas, daria o mesmo valor final.
              </li>
              <li>
                <strong>Depósitos e Obrigações do Tesouro</strong>: o{" "}
                <Link href="/indicadores/juro-dos-depositos">juro médio dos novos depósitos a prazo</Link>
                {d.depositos && <> ({d.depositos.periodo})</>} e o{" "}
                <Link href="/indicadores/juro-obrigacoes-10-anos">juro das obrigações a 10 anos</Link>
                {d.ot && <> ({d.ot.periodo})</>}, do Banco de Portugal, como se ficassem iguais durante todo o prazo. O juro de um depósito
                renova-se a cada prazo e muda com o mercado.
              </li>
              <li>
                É uma simulação com uma taxa constante: os mercados sobem e descem, e as rentabilidades passadas não garantem as
                futuras. Não é uma recomendação de investimento.
              </li>
            </ul>
          </div>
        </details>

        <OutrosSimuladores atual="/simuladores/investimento" />
      </div>
    </Pagina>
  );
}
