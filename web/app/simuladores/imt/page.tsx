import { verificadoEm } from "@/lib/verificado";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { SimuladorImt } from "@/components/simuladores/Imt";
import { OutrosSimuladores } from "@/components/simuladores/Outros";
import { SetaMetodo } from "@/components/simuladores/SetaMetodo";
import { numero } from "@/lib/formato";
import { dataHora } from "@/lib/periodos";
import { taxasLegais } from "@/lib/taxasLegais";

import { PartilharPagina } from "@/components/PartilharPagina";
import { ComPartilha } from "@/components/simuladores/PartilharResultado";
export const metadata: Metadata = {
  title: "IMT e imposto do selo na compra de casa: simulador",
  description: "IMT e imposto do selo a pagar na compra de uma casa, com o IMT Jovem, as regiões autónomas, a habitação secundária e o crédito à habitação.",
  alternates: { canonical: "/simuladores/imt" },
};

export default function PaginaImt() {
  const cartao = { titulo: "IMT e imposto do selo: quanto se paga", endereco: "lusometro.pt/simuladores/imt", ficheiro: "simulador-imt" };
  const t = taxasLegais();
  if (!t) notFound();
  const ano = t.lido.slice(0, 4);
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
          <IconeTema tema="imt" tamanho={72} classe="tema-icone" />
          <h1>IMT e imposto do selo</h1>
          <p className="tema-resumo">Impostos a pagar na compra de uma casa: o IMT, que é receita do município, e o imposto do selo. Inclui o IMT Jovem, as regiões autónomas e o crédito à habitação. As taxas são as do Código do IMT em vigor, obtidas no Portal das Finanças.</p>
        </header>

        <ComPartilha simulador={cartao}><SimuladorImt imt={t.imt} selo={t.selo} ano={ano} /></ComPartilha>

        <details className="sim-secao sim-metodo">
          <summary><h2 id="sim-metodo">Método de cálculo</h2><SetaMetodo /></summary>
          <div className="sim-notas-texto">
            <p>
              Na habitação, o valor é dividido pelos escalões e a cada parte aplica-se a taxa do respetivo escalão (equivale à taxa média do escalão anterior mais a taxa marginal sobre o excedente, como prevê o artigo 17.º do Código do IMT). Nos dois últimos
              escalões há uma taxa única sobre todo o valor. Os outros prédios urbanos pagam {numero(t.imt.outros_urbanos, 1)}{" "}% e os
              rústicos {numero(t.imt.rusticos, 1)}{" "}%.
            </p>
            <ul>
              <li>
                A compra paga também imposto do selo de {numero(t.selo.aquisicao_imoveis, 1)}{" "}% (verba 1.1 da Tabela Geral). O crédito à
                habitação paga {numero(t.selo.credito.cinco_anos, 1)}{" "}% sobre o montante quando o prazo é de cinco anos ou mais
                ({numero(t.selo.credito.ano, 1)}{" "}% de um a cinco anos); os juros da casa própria não pagam.
              </li>
              <li>
                IMT Jovem: a primeira casa própria e permanente de quem tem 35 anos ou menos não paga IMT até ao fim do 4.º escalão, e a parte
                acima disso paga 8{" "}% até ao 5.º; no imposto do selo, há uma dedução até ao imposto desse limite. Num casal em que só
                um cumpre as condições, cada um paga a sua metade (artigo 9.º do Código do IMT e artigo 7.º-A do Código do Imposto do Selo).
              </li>
              <li>
                As empresas com sede em países com regime fiscal mais favorável pagam sempre 10{" "}%; o simulador não inclui esse caso nem as heranças, as doações, as permutas e os outros benefícios fiscais.
              </li>
            </ul>
            <p className="sim-fonte">
              Fonte: <a href={t.fontes.imt}>Código do IMT, artigo 17.º</a> e <a href={t.fontes.selo}>Tabela Geral do Imposto do Selo</a>, no
              Portal das Finanças, verificados a {dataHora(verificadoEm("taxas_legais", t.lido))}. A informação do Portal das Finanças é reproduzida para fins não comerciais,
              com indicação da fonte. O valor a pagar é o da liquidação feita pela Autoridade Tributária.
            </p>
          </div>
        </details>

        <OutrosSimuladores atual="/simuladores/imt" />
      </div>
    </Pagina>
  );
}
