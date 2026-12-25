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
  title: "Conta da luz: todas as ofertas com o seu consumo",
  description: "Escreva o que gasta por mês e veja a conta da luz linha a linha, quanto pagaria em cada comercializador, quando compensa a bi‑horária e a que horas a energia é mais barata, com os preços da ERSE.",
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
          <h1>A conta da luz</h1>
          <p className="tema-resumo">
            O que paga em cada linha da fatura e quanto pagaria com cada uma das {numero(casas, 0)} ofertas de eletricidade para casa de {numero(quantos, 0)} comercializadores e do mercado
            regulado, com os preços que comunicaram à ERSE.
          </p>
        </header>

        <ComPartilha simulador={cartao}>
          <ContaLuz potencias={d.potencias} quadro={quadro} seguinte={seguinte} inicial={inicial} lojas={lojas} atualizado={d.atualizado} />
        </ComPartilha>

        <details className="sim-secao sim-metodo">
          <summary><h2 id="sim-metodo">Como se calcula</h2><SetaMetodo /></summary>
          <div className="sim-notas-texto">
            <ul>
              <li>A conta é a do simulador da ERSE, refeita com os mesmos preços e as mesmas regras. Centenas de resultados comparados com os do simulador deram o mesmo, ao cêntimo.</li>
              <li>Potência: 365 dias × preço por dia. Energia: quilowatts‑hora de um ano × preço de cada um.</li>
              <li>IVA de 6{"\u00a0"}%: na parte fixa das redes até 3,45 kVA; na energia dos primeiros 200 kWh de cada 30 dias, até 6,9 kVA (300 nas famílias de cinco ou mais pessoas); e na contribuição para o audiovisual. O resto paga 23{"\u00a0"}%.</li>
              <li>Contribuição para o audiovisual: 2,85{"\u00a0"}€ por mês. Imposto especial de consumo: 0,001{"\u00a0"}€ por kWh.</li>
              <li>Tal como no simulador, falta a taxa da Direção‑Geral de Energia e Geologia, que é de cêntimos por mês e muda com o tipo de instalação.</li>
              <li>Os descontos em cartões, combustível ou supermercado só contam quando a ERSE lhes dá um valor. Os outros estão no texto de cada oferta.</li>
              <li>Os preços valem para Portugal continental. Nos Açores e na Madeira a tarifa é outra, também fixada pela ERSE.</li>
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
