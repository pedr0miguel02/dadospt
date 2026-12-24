import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { SimuladorIuc } from "@/components/simuladores/Iuc";
import { OutrosSimuladores } from "@/components/simuladores/Outros";
import { ANO_TAXAS, ISENCAO_DEFICIENCIA, URL_TAXAS } from "@/lib/iucCalc";
import { SetaMetodo } from "@/components/simuladores/SetaMetodo";

import { PartilharPagina } from "@/components/PartilharPagina";
import { ComPartilha } from "@/components/simuladores/PartilharResultado";
export const metadata: Metadata = {
  title: `IUC ${ANO_TAXAS}: simulador do Imposto Único de Circulação`,
  description: `Calcule o IUC de ${ANO_TAXAS} de um carro ou de uma mota: categoria A ou B, cilindrada, emissões de CO₂ (NEDC ou WLTP), coeficiente do ano, adicional do gasóleo e o mês em que se paga.`,
  alternates: { canonical: "/simuladores/iuc" },
};

export default function Iuc() {
  const cartao = { titulo: "IUC: quanto se paga", endereco: "lusometro.pt/simuladores/iuc", ficheiro: "simulador-iuc" };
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
          <IconeTema tema="iuc" tamanho={72} classe="tema-icone" />
          <h1>IUC</h1>
          <p className="tema-resumo">
            Quanto paga por ano de Imposto Único de Circulação um carro ou uma mota, com as taxas de {ANO_TAXAS}, a conta parcela
            a parcela e o mês em que se paga.
          </p>
        </header>

        <ComPartilha simulador={cartao}><SimuladorIuc /></ComPartilha>

        <details className="sim-secao sim-metodo">
          <summary><h2 id="sim-metodo">Como se calcula</h2><SetaMetodo /></summary>
          <div className="sim-notas-texto">
            <ul>
              <li>
                <strong>Categoria A</strong> (automóveis ligeiros matriculados de 1981 a junho de 2007): uma taxa pela cilindrada,
                que depende do combustível (gasolina ou outros) e do período da matrícula (artigo 9.º do Código do IUC).
              </li>
              <li>
                <strong>Categoria B</strong> (matriculados desde julho de 2007): a taxa da cilindrada mais a das emissões de CO₂, em
                escalões próprios para o NEDC e para o WLTP; com a primeira matrícula depois de 2016, há ainda uma taxa adicional
                acima de 180 g/km (NEDC) ou 205 g/km (WLTP). A soma multiplica-se pelo coeficiente do ano da matrícula: 1 em 2007,
                1,05 em 2008, 1,10 em 2009 e 1,15 a partir de 2010 (artigo 10.º).
              </li>
              <li>
                <strong>Categoria E</strong> (motociclos, triciclos e quadriciclos matriculados desde 1992): uma taxa pela cilindrada,
                a partir dos 120 cm³, e pelo período da matrícula (artigo 13.º).
              </li>
              <li>
                Os carros a gasóleo das categorias A e B pagam ainda o adicional do IUC, que não entra no coeficiente (artigo 216.º
                da Lei n.º 82-B/2014, mantido em {ANO_TAXAS} pelo Orçamento do Estado).
              </li>
              <li>
                Os carros exclusivamente elétricos estão isentos. As pessoas com deficiência (60 % ou mais) estão isentas até{" "}
                {ISENCAO_DEFICIENCIA} € por ano, num só veículo.
              </li>
              <li>
                Ficam de fora os veículos de mercadorias (categorias C e D), as embarcações de recreio (F) e as aeronaves (G), e
                outras isenções (táxis, veículos de instituições, entre outras). O valor exato está no Portal das Finanças.
              </li>
            </ul>
            <p className="sim-fonte">
              Fonte: <a href={URL_TAXAS}>Autoridade Tributária e Aduaneira, Sistema Fiscal Português, Taxas aplicáveis {ANO_TAXAS}</a>
              {" "}(Código do IUC e Lei n.º 73-A/2025, Orçamento do Estado para {ANO_TAXAS}). As taxas são as mesmas de 2024 e 2025.
            </p>
          </div>
        </details>

        <OutrosSimuladores atual="/simuladores/iuc" />
      </div>
    </Pagina>
  );
}
