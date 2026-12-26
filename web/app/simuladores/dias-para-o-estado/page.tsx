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
  title: "Dias de trabalho para pagar impostos: simulador",
  description: "Número de dias de salário por ano que correspondem a impostos e contribuições: IRS, Segurança Social, IVA, impostos sobre os combustíveis, IUC e IMI.",
  alternates: { canonical: "/simuladores/dias-para-o-estado" },
};

export default function DiasParaOEstado() {
  const cartao = { titulo: "Dias de trabalho para pagar impostos", endereco: "lusometro.pt/simuladores/dias-para-o-estado", ficheiro: "simulador-dias-para-o-estado" };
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
          <h1>Dias de trabalho para pagar impostos</h1>
          <p className="tema-resumo">Número de dias de trabalho por ano que correspondem ao que paga em IRS, Segurança Social, IVA, impostos sobre os combustíveis, IUC e IMI. O resultado aparece também em horas de um dia de trabalho.</p>
        </header>

        <ComPartilha simulador={cartao}><SimuladorDiaFiscal dados={dados} /></ComPartilha>

        <details className="sim-secao sim-metodo">
          <summary><h2 id="sim-metodo">Método de cálculo</h2><SetaMetodo /></summary>
          <div className="sim-notas-texto">
            <ul>
              <li>
                <strong>Cálculo.</strong> A soma dos impostos e das contribuições de um ano é dividida pelo rendimento do ano: o salário
                bruto (14 ou 12 salários) ou, em «O custo para a empresa», o salário mais a Segurança Social paga pela empresa. A fração é convertida em dias de um ano de 365 dias, a contar de 1 de janeiro, e a horas de um dia de 8 horas.
              </li>
              <li>
                <strong>IRS</strong>: o imposto do ano, calculado como na declaração (não a retenção na fonte de cada mês), com as taxas e
                as deduções de 2026, as mesmas do <Link href="/simuladores/irs">simulador do IRS</Link>. São consideradas a dedução específica, os dependentes (com mais de 6 anos) e as despesas gerais familiares pelo máximo. Não são consideradas as deduções de saúde, educação, renda e outras, que dependem de cada caso, nem o IRS Jovem. Num casal, o cálculo é o de um dos dois, supondo que o outro tem o mesmo salário.
              </li>
              <li>
                <strong>Segurança Social</strong>: 11 % do salário bruto, pagos pelo trabalhador; 23,75 %, pagos pela empresa, são incluídos em «O custo para a empresa».
              </li>
              <li>
                <strong>IVA</strong>: o rendimento líquido (depois do IRS e da Segurança Social), sem a poupança, a renda ou a prestação da
                casa, os combustíveis, o IUC e o IMI, é a despesa sujeita a IVA; a taxa é a indicada em «IVA por cada 100 € gastos».
                {dados.iva && (
                  <> O valor inicial é o IVA médio do país: em {dados.iva.ano}, as administrações públicas receberam{" "}
                    {numero(dados.iva.receita / 1000, 1)} mil milhões de euros de IVA (<a href={dados.iva.urlReceita} rel="noopener">Eurostat, gov_10a_taxag</a>)
                    e a despesa de consumo final das famílias, das instituições sem fim lucrativo e do Estado foi{" "}
                    {numero(dados.iva.consumo / 1000, 1)} mil milhões (<a href={dados.iva.urlConsumo} rel="noopener">Eurostat, nama_10_gdp</a>):{" "}
                    {numero(dados.iva.valor, 1)} € de IVA por cada 100 € de consumo.</>
                )}
                {dados.poupanca && (
                  <> O valor inicial da poupança é a taxa de poupança bruta das famílias portuguesas em {dados.poupanca.ano},{" "}
                    {numero(dados.poupanca.valor, 1)} % do rendimento disponível (<a href={dados.poupanca.url} rel="noopener">Eurostat, nasa_10_ki</a>).</>
                )}
              </li>
              <li>
                <strong>Combustíveis</strong>: a percentagem do preço que corresponde a impostos. São considerados o imposto sobre os produtos
                petrolíferos, a contribuição de serviço rodoviário, a taxa de carbono e o IVA.
                {c ? (
                  <> Na semana de {c.semana.split("-").reverse().join("/")}, os impostos representavam{" "}
                    {numero(c.gasolina * 100, 0)} % na gasolina ({numero(c.precoGasolina, 3)} € por litro) e {numero(c.gasoleo * 100, 0)} % no
                    gasóleo ({numero(c.precoGasoleo, 3)} € por litro). A percentagem é a diferença entre o preço com e sem impostos no Weekly Oil Bulletin da Comissão Europeia, a fonte
                    das páginas do <Link href="/indicadores/preco-da-gasolina">preço da gasolina</Link> e do{" "}
                    <Link href="/indicadores/preco-do-gasoleo">preço do gasóleo</Link>.</>
                ) : null}
              </li>
              <li>
                <strong>IUC e IMI</strong>: os valores indicados, por ano (há simuladores para o <Link href="/simuladores/iuc">IUC</Link> e
                para o <Link href="/simuladores/imi">IMI</Link>).
              </li>
              {dados.cargaFiscal && (
                <li>
                  <strong>Dia médio do país</strong>: a <Link href="/indicadores/receita-fiscal">carga fiscal</Link> de {dados.cargaFiscal.ano},{" "}
                  {numero(dados.cargaFiscal.valor, 1)} % do PIB (todos os impostos e contribuições sociais, de famílias e empresas, Eurostat), convertida em dias da mesma forma.
                </li>
              )}
              <li>
                Não estão incluídos outros impostos sobre o consumo (tabaco, bebidas alcoólicas, imposto do selo, taxas municipais), o IMT e o imposto do selo na compra de casa, nem os impostos das empresas refletidos nos preços. A simulação não substitui os cálculos da Autoridade Tributária nem da Segurança Social.
              </li>
            </ul>
          </div>
        </details>

        <OutrosSimuladores atual="/simuladores/dias-para-o-estado" />
      </div>
    </Pagina>
  );
}
