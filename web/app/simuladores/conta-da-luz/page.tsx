import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { IconeTema } from "@/components/IconeTema";
import Link from "@/components/Ligacao";
import { ContaLuz } from "@/components/luz/ContaLuz";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { OutrosSimuladores } from "@/components/simuladores/Outros";
import { ComPartilha } from "@/components/simuladores/PartilharResultado";
import { SetaMetodo } from "@/components/simuladores/SetaMetodo";
import { numero } from "@/lib/formato";
import { dadosLuz } from "@/lib/luz";
import { FILTROS, ordenar } from "@/lib/luzCalc";
import { dataLonga } from "@/lib/periodos";

import "./luz.css";

export const metadata: Metadata = {
  title: "Fatura da eletricidade: simulador e comparação de ofertas",
  description: "Fatura da eletricidade detalhada para o seu consumo, valor em cada comercializador, comparação com a tarifa bi‑horária e horas com preço mais baixo. Preços da ERSE.",
  alternates: { canonical: "/simuladores/conta-da-luz" },
};

export default function PaginaContaLuz() {
  const d = dadosLuz();
  if (!d) notFound();
  const cartao = { titulo: "A minha conta da luz", endereco: "lusometro.pt/simuladores/conta-da-luz", ficheiro: "simulador-conta-da-luz" };
  const { regulada, acesso, social } = d.tarifas, quadro = { regulada, acesso, social };
  // As ofertas do consumo de partida vão já na página; as outras carregam a seguir
  const inicial = ordenar(d.ofertas, { pot: 2, contagem: 1, kwh: [1900] }, quadro, FILTROS).map((x) => x.o);
  if (!inicial.some((o) => o.c === "TUR")) notFound();
  const lojas = Object.fromEntries(Object.entries(d.comercializadores).map(([k, v]) => [k, { nome: v.nome }]));
  const casas = d.ofertas.length, quantos = Object.keys(d.comercializadores).length - 1;
  const seguinte = d.seguinte && { desde: d.seguinte.desde, regulada: d.seguinte.regulada, acesso: d.seguinte.acesso, social: d.seguinte.social };
  return (
    <Pagina>
      <div className="pagina-sim pagina-luz">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/simuladores" className="caminho-tema"><IconeTema tema="simuladores" tamanho={16} />Simuladores</Link>
          </nav>
          <PartilharPagina simulador={cartao} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="conta-da-luz" tamanho={72} classe="tema-icone" />
          <h1>Fatura da eletricidade</h1>
          <p className="tema-resumo">Valor de cada linha da fatura e comparação com as {numero(casas, 0)} ofertas de eletricidade para casa de {numero(quantos, 0)} comercializadores e do mercado regulado, com os preços comunicados à ERSE.</p>
        </header>

        <ComPartilha simulador={cartao}>
          <ContaLuz potencias={d.potencias} quadro={quadro} seguinte={seguinte} inicial={inicial} lojas={lojas} atualizado={d.atualizado} />
        </ComPartilha>

        <details className="sim-secao sim-metodo">
          <summary><h2 id="sim-metodo">Método de cálculo</h2><SetaMetodo /></summary>
          <div className="sim-notas-texto">
            <ul>
              <li>O cálculo usa os mesmos preços e as mesmas regras do simulador da ERSE. Centenas de resultados comparados com os desse simulador foram iguais ao cêntimo.</li>
              <li>Potência: 365 dias × preço por dia. Energia: quilowatts‑hora de um ano × preço de cada um.</li>
              <li>IVA de 6{"\u00a0"}%: na parte fixa das redes até 3,45 kVA; na energia dos primeiros 200 kWh de cada 30 dias, até 6,9 kVA (300 nas famílias de cinco ou mais pessoas); e na contribuição para o audiovisual. O restante tem IVA de 23{"\u00a0"}%.</li>
              <li>Contribuição para o audiovisual: 2,85{"\u00a0"}€ por mês. Imposto especial de consumo: 0,001{"\u00a0"}€ por kWh.</li>
              <li>Tal como no simulador, não está incluída a taxa da Direção‑Geral de Energia e Geologia, de alguns cêntimos por mês, que depende do tipo de instalação.</li>
              <li>Os descontos em cartões, combustível ou supermercado só são considerados quando a ERSE lhes atribui um valor. Os restantes estão descritos no texto de cada oferta.</li>
              <li>Os preços aplicam‑se a Portugal continental. Os Açores e a Madeira têm tarifas próprias, também fixadas pela ERSE.</li>
            </ul>
            <p className="sim-fonte">
              Fontes: ERSE, <a href={d.url}>simulador de preços de energia</a> (ofertas de {dataLonga(d.atualizado)}), <a href={encodeURI(d.tarifas.url)}>quadros de tarifas</a> e{" "}
              <a href="https://www.erse.pt/media/5cen41xv/manual-simulador_jun26.pdf">manual do simulador</a>.
            </p>
          </div>
        </details>

        <OutrosSimuladores atual="/simuladores/conta-da-luz" />
      </div>
    </Pagina>
  );
}
