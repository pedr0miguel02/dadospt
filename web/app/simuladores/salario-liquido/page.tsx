import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { OutrosSimuladores } from "@/components/simuladores/Outros";
import { SimuladorSalario } from "@/components/simuladores/Salario";
import { SetaMetodo } from "@/components/simuladores/SetaMetodo";

import { PartilharPagina } from "@/components/PartilharPagina";
import { ComPartilha } from "@/components/simuladores/PartilharResultado";
export const metadata: Metadata = {
  title: "Salário líquido 2026: simulador",
  description: "Simulador do salário líquido de 2026: o líquido a receber por mês, nos meses dos subsídios e por ano, o gasto total para a empresa e quanto recebe o Estado, com as tabelas de retenção de IRS em vigor no continente, nos Açores e na Madeira. Com IRS Jovem, deficiência, horas extra e prémios. Também 2027, provisório.",
  alternates: { canonical: "/simuladores/salario-liquido" },
};

export default function SalarioLiquido() {
  const cartao = { titulo: "Salário líquido em Portugal", endereco: "lusometro.pt/simuladores/salario-liquido", ficheiro: "simulador-salario-liquido" };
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
          <IconeTema tema="salario" tamanho={72} classe="tema-icone" />
          <h1>Salário líquido</h1>
          <p className="tema-resumo">
            O simulador do salário líquido de 2026, com as tabelas de retenção de IRS em vigor: o líquido a receber por mês, nos
            meses dos subsídios e por ano, o gasto total para a empresa e quanto recebe o Estado. Também compara propostas,
            mostra o efeito de um aumento e diz quanto pedir em bruto. Dá para o continente, os Açores e a Madeira, com IRS Jovem,
            deficiência, trabalho suplementar, prémios e outros descontos. O ano de 2027 está disponível, provisório.
          </p>
        </header>

        <ComPartilha simulador={cartao}><SimuladorSalario anos={["2026", "2027"]} /></ComPartilha>

        <details className="sim-secao sim-metodo">
          <summary><h2 id="sim-metodo">Como se calcula</h2><SetaMetodo /></summary>
          <div className="sim-notas-texto">
            <ul>
              <li>
                IRS: retenção na fonte pelas tabelas de trabalho dependente: (salário × taxa) − parcela a abater − parcela por
                dependente. Em 2026, no continente, as do Despacho n.º 233-A/2026; nos Açores, as do Despacho n.º 1179/2026; na
                Madeira, as do Despacho n.º 19/2026 da Secretaria Regional das Finanças, retificado pela Declaração de Retificação
                n.º 10/2026. Em novembro de 2026, retém-se metade nas três regiões (Despachos n.º 12523-A/2026, 12610-A/2026 e
                434/2026), exceto nos salários do último escalão. Com três ou mais dependentes, a taxa desce um ponto percentual.
              </li>
              <li>
                Pessoas com deficiência (grau de incapacidade de 60 % ou mais): tabelas IV a VII de cada região. Cada dependente com
                deficiência abate mais 84,82 € (42,41 € se casado, dois titulares) e o cônjuge sem rendimentos, mais 135,71 €. Na
                Segurança Social, a empresa pode ter a taxa de 11,9 % num contrato sem termo, com capacidade de trabalho inferior a
                80 %.
              </li>
              <li>
                IRS Jovem (Código do IRS, artigo 12.º-B): isenção de 100 % no 1.º ano de rendimentos, 75 % do 2.º ao 4.º, 50 % do
                5.º ao 7.º e 25 % do 8.º ao 10.º, até 55 vezes o IAS por ano (29 542,15 € em 2026). Na retenção, a empresa aplica a
                taxa do salário inteiro só à parte não isenta, com cada pagamento a isentar até 1/14 do limite (artigo 99.º-F, n.º 4).
                Para 2027, o IAS é o previsto (555,39 €), até sair a portaria.
              </li>
              <li>
                Trabalho suplementar (Código do Trabalho, artigos 268.º e 271.º): a hora vale salário × 12 ÷ (52 × horas por
                semana); em dia útil, mais 25 % na primeira hora e 37,5 % nas seguintes; em descanso ou feriado, mais 50 %; acima das
                100 horas no ano, 50 %, 75 % e 100 %. Os contratos coletivos podem pagar mais. Retém IRS à parte, a metade da taxa
                efetiva do salário do mês (Código do IRS, artigo 99.º-C, n.º 8), e desconta Segurança Social.
              </li>
              <li>
                Prémios: somam-se ao salário do mês em que são pagos para a retenção de IRS. Só descontam Segurança Social se tiverem
                caráter regular (Código dos Regimes Contributivos, artigo 47.º). Os prémios de produtividade e desempenho ocasionais
                ficam sem IRS nem Segurança Social até 6 % do salário base anual, se a empresa fizer o aumento salarial exigido pelo
                artigo 19.º-B do Estatuto dos Benefícios Fiscais.
              </li>
              <li>
                Outros descontos, como a quota sindical: saem do líquido e não mudam a retenção de IRS.
              </li>
              <li>
                2027 é provisório: as tabelas de retenção de 2027 ainda não foram publicadas e, enquanto não saírem, o simulador usa
                as de 2026 de cada região. O Orçamento do Estado para 2027 sobe os limites dos escalões do IRS em 3,88 %, mantém as taxas e o
                salário mínimo passa a 970 €; as tabelas novas vão refletir isso, e o simulador passa a usá-las quando forem
                publicadas. Até lá, a retenção provisória só começa acima do salário mínimo de 2027 (970 €; 1 018,50 € nos Açores; na
                Madeira, os 980 € em vigor, enquanto o de 2027 não for fixado) e sobe ao ritmo com que as tabelas
                de 2026 começam (no continente, 45 cêntimos por euro), porque as tabelas de cada ano isentam o salário mínimo e o mínimo de
                existência de 2027 sobe para 13 580 €.
              </li>
              <li>
                Os subsídios de férias e de Natal retêm IRS à parte, como se fossem um salário desse valor; em duodécimos, cada fração
                retém a parte proporcional do imposto do subsídio inteiro (Código do IRS, artigo 99.º-C).
              </li>
              <li>
                Segurança Social: 11 % a cargo do trabalhador e 23,75 % a cargo da empresa, sobre o salário, os subsídios e a parte
                tributável do subsídio de alimentação, o trabalho suplementar e os prémios regulares (Código dos Regimes Contributivos,
                artigo 53.º). As taxas são iguais no continente e nas regiões autónomas.
              </li>
              <li>
                O custo para a empresa soma o salário, os subsídios, o subsídio de alimentação e a parte da empresa na Segurança
                Social. O que o Estado recebe é o IRS retido e as duas partes da Segurança Social.
              </li>
              <li>
                Subsídio de alimentação: isento até ao valor pago na Administração Pública (6,15 € por dia em 2026) ou até mais 70 % se
                for em cartão ou vale (10,455 €). Para 2027, o Governo anunciou 6,45 € (10,965 € em cartão).
              </li>
              <li>
                O IRS retido é um adiantamento: o imposto final é calculado na declaração anual, com as deduções de cada agregado, e
                pode dar reembolso ou pagamento.
              </li>
            </ul>
            <h3>O que fica de fora</h3>
            <p>
              Pensões, trabalho a tempo parcial com regras próprias, a opção por reter mais do que a tabela, o aumento da parcela por
              dependente com deficiência (até três ou seis vezes, a pedido), o trabalho noturno e por turnos, as ajudas de custo e os
              regimes especiais de Segurança Social.
            </p>
            <p className="sim-fonte">
              Fontes:{" "}
              <a href="https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/legislacao/diplomas_legislativos/Documents/despacho-233-a-2026.pdf">Despacho n.º 233-A/2026</a>,{" "}
              <a href="https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/legislacao/diplomas_legislativos/Documents/despacho-1179-2026.pdf">Despacho n.º 1179/2026</a>,{" "}
              <a href="https://at.madeira.gov.pt/ficheiros/IISerie-013-2026-01-20Supl4.pdf">Despacho n.º 19/2026 (Madeira)</a>,{" "}
              <a href="https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/legislacao/instrucoes_administrativas/Documents/Circular_2_2026.pdf">Circular n.º 2/2026 da AT</a>,{" "}
              <a href="https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/legislacao/diplomas_legislativos/Documents/despacho-12523-a-2026.pdf">Despacho n.º 12523-A/2026</a>,{" "}
              <a href="https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/legislacao/diplomas_legislativos/Documents/despacho-12610-a-2026.pdf">Despacho n.º 12610-A/2026</a>,{" "}
              Código do IRS, artigos{" "}
              <a href="https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/cirs_rep/Pages/irs12b.aspx">12.º-B</a>,{" "}
              <a href="https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/cirs_rep/Pages/irs99c.aspx">99.º-C</a> e{" "}
              <a href="https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/cirs_rep/Pages/irs99f.aspx">99.º-F</a>,{" "}
              Código do Trabalho (artigos 268.º e 271.º) e Código dos Regimes Contributivos.
            </p>
          </div>
        </details>

        <OutrosSimuladores atual="/simuladores/salario-liquido" />
      </div>
    </Pagina>
  );
}
