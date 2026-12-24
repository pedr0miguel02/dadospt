import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { SimuladorDiaFiscal } from "@/components/simuladores/DiaFiscal";
import { OutrosSimuladores } from "@/components/simuladores/Outros";
import { SetaMetodo } from "@/components/simuladores/SetaMetodo";
import { numero } from "@/lib/formato";
import { dadosDiaFiscal } from "@/lib/simuladores";

import { PartilharPagina } from "@/components/PartilharPagina";
import { ComPartilha } from "@/components/simuladores/PartilharResultado";
export const metadata: Metadata = {
  title: "Até que dia trabalho para o Estado? Simulador",
  description: "O dia do ano até ao qual o salário paga impostos e contribuições: IRS, Segurança Social, IVA, impostos nos combustíveis, IUC e IMI, em dias do calendário e em horas de um dia de trabalho.",
  alternates: { canonical: "/simuladores/dias-para-o-estado" },
};

export default function DiasParaOEstado() {
  const cartao = { titulo: "Até que dia trabalho para o Estado?", endereco: "lusometro.pt/simuladores/dias-para-o-estado", ficheiro: "simulador-dias-para-o-estado" };
  const dados = dadosDiaFiscal();
  const c = dados.combustiveis;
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
          <IconeTema tema="dia-fiscal" tamanho={72} classe="tema-icone" />
          <h1>Até que dia trabalho para o Estado?</h1>
          <p className="tema-resumo">
            Se tudo o que ganho num ano fosse primeiro para os impostos e as contribuições, até que dia trabalharia só para os pagar?
            O IRS, a Segurança Social, o IVA do que compro, os impostos nos combustíveis, o IUC e o IMI, contados em dias do
            calendário e em horas de um dia de trabalho.
          </p>
        </header>

        <ComPartilha simulador={cartao}><SimuladorDiaFiscal dados={dados} /></ComPartilha>

        <details className="sim-secao sim-metodo">
          <summary><h2 id="sim-metodo">Como se calcula</h2><SetaMetodo /></summary>
          <div className="sim-notas-texto">
            <ul>
              <li>
                <strong>A conta.</strong> Somam-se os impostos e as contribuições de um ano e divide-se pelo rendimento do ano: o salário
                bruto (14 ou 12 salários) ou, em «O custo para a empresa», o salário mais a Segurança Social paga pela empresa. A
                fração passa a dias de um ano de 365 dias, a contar de 1 de janeiro, e a horas de um dia de 8 horas.
              </li>
              <li>
                <strong>IRS</strong>: o imposto do ano, calculado como na declaração (não a retenção na fonte de cada mês), com as taxas e
                as deduções de 2026, as mesmas do <Link href="/simuladores/irs">simulador do IRS</Link>. Contam a dedução específica,
                os dependentes (com mais de 6 anos) e as despesas gerais familiares pelo máximo; ficam de fora as deduções de saúde,
                educação, renda e outras, que dependem de cada um, e o IRS Jovem. Num casal, a conta é a de um dos dois, com o outro a
                ganhar o mesmo.
              </li>
              <li>
                <strong>Segurança Social</strong>: 11 % do salário bruto, pagos pelo trabalhador; 23,75 %, pagos pela empresa, entram em
                «O custo para a empresa».
              </li>
              <li>
                <strong>IVA</strong>: o rendimento líquido (depois do IRS e da Segurança Social), sem a poupança, a renda ou a prestação da
                casa, os combustíveis, o IUC e o IMI, é o que se gasta com IVA; o IVA é o que se escreve em «IVA por cada 100 €
                gastos».
                {dados.iva && (
                  <> Começa no IVA médio do país: em {dados.iva.ano}, as administrações públicas receberam{" "}
                    {numero(dados.iva.receita / 1000, 1)} mil milhões de euros de IVA (<a href={dados.iva.urlReceita} rel="noopener">Eurostat, gov_10a_taxag</a>)
                    e a despesa de consumo final das famílias, das instituições sem fim lucrativo e do Estado foi{" "}
                    {numero(dados.iva.consumo / 1000, 1)} mil milhões (<a href={dados.iva.urlConsumo} rel="noopener">Eurostat, nama_10_gdp</a>):{" "}
                    {numero(dados.iva.valor, 1)} € de IVA por cada 100 € de consumo.</>
                )}
                {dados.poupanca && (
                  <> A poupança começa na taxa de poupança bruta das famílias portuguesas em {dados.poupanca.ano},{" "}
                    {numero(dados.poupanca.valor, 1)} % do rendimento disponível (<a href={dados.poupanca.url} rel="noopener">Eurostat, nasa_10_ki</a>).</>
                )}
              </li>
              <li>
                <strong>Combustíveis</strong>: a parte do que se paga ao abastecer que são impostos (imposto sobre os produtos
                petrolíferos, contribuição de serviço rodoviário, taxa de carbono e IVA)
                {c ? (
                  <>, da diferença entre o preço com e sem impostos na semana de {c.semana.split("-").reverse().join("/")}:{" "}
                    {numero(c.gasolina * 100, 0)} % na gasolina ({numero(c.precoGasolina, 3)} € por litro) e {numero(c.gasoleo * 100, 0)} % no
                    gasóleo ({numero(c.precoGasoleo, 3)} € por litro), segundo o Weekly Oil Bulletin da Comissão Europeia (as mesmas séries
                    das páginas do <Link href="/indicadores/preco-da-gasolina">preço da gasolina</Link> e do{" "}
                    <Link href="/indicadores/preco-do-gasoleo">preço do gasóleo</Link>).</>
                ) : "."}
              </li>
              <li>
                <strong>IUC e IMI</strong>: os valores escritos, por ano (há simuladores para o <Link href="/simuladores/iuc">IUC</Link> e
                para o <Link href="/simuladores/imi">IMI</Link>).
              </li>
              {dados.cargaFiscal && (
                <li>
                  <strong>O dia do país</strong>: a <Link href="/indicadores/receita-fiscal">carga fiscal</Link> de {dados.cargaFiscal.ano},{" "}
                  {numero(dados.cargaFiscal.valor, 1)} % do PIB (todos os impostos e contribuições sociais, de famílias e empresas, Eurostat),
                  passada a dias da mesma forma.
                </li>
              )}
              <li>
                Ficam de fora outros impostos que também se pagam no dia a dia (sobre o tabaco, as bebidas alcoólicas, o imposto do selo,
                as taxas municipais), o IMT e o imposto do selo na compra de casa, e os impostos pagos pelas empresas que chegam aos
                preços. É uma simulação: não substitui as contas da Autoridade Tributária nem da Segurança Social.
              </li>
            </ul>
          </div>
        </details>

        <OutrosSimuladores atual="/simuladores/dias-para-o-estado" />
      </div>
    </Pagina>
  );
}
