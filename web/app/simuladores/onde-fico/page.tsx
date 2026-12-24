import type { Metadata } from "next";
import Link from "@/components/Ligacao";
import { notFound } from "next/navigation";

import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { SimuladorDecis } from "@/components/simuladores/Decis";
import { OutrosSimuladores } from "@/components/simuladores/Outros";
import { dataCurta } from "@/lib/periodos";
import { dadosDecis } from "@/lib/simuladores";
import { SetaMetodo } from "@/components/simuladores/SetaMetodo";

import { PartilharPagina } from "@/components/PartilharPagina";
import { ComPartilha } from "@/components/simuladores/PartilharResultado";
export const metadata: Metadata = {
  title: "Onde fico eu? O seu lugar na distribuição do rendimento",
  description: "Em que decil do rendimento está o seu agregado familiar em Portugal, com os limites oficiais do Eurostat (inquérito às condições de vida e rendimento).",
  alternates: { canonical: "/simuladores/onde-fico" },
};

const URL_TABELA = "https://ec.europa.eu/eurostat/databrowser/view/ilc_di01/default/table?lang=en";

export default function OndeFico() {
  const cartao = { titulo: "Onde fico eu? O decil de rendimento em Portugal", endereco: "lusometro.pt/simuladores/onde-fico", ficheiro: "simulador-onde-fico" };
  const dados = dadosDecis();
  if (!dados) notFound();
  const ultimo = dados.anos[dados.anos.length - 1];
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
          <IconeTema tema="decis" tamanho={72} classe="tema-icone" />
          <h1>Onde fico eu?</h1>
          <p className="tema-resumo">
            Em que parte da distribuição do rendimento está o seu agregado familiar? Escreva o que entra em casa e quem lá vive: o
            simulador compara esse rendimento com os limites oficiais dos decis do rendimento em Portugal, publicados pelo Eurostat.
          </p>
        </header>

        <ComPartilha simulador={cartao}><SimuladorDecis anos={dados.anos} /></ComPartilha>

        <details className="sim-secao sim-metodo">
          <summary><h2 id="sim-metodo">Como se calcula</h2><SetaMetodo /></summary>
          <div className="sim-notas-texto">
            <p>
              Os decis dividem a população em dez partes com o mesmo número de pessoas, ordenadas pelo rendimento. O limite do 1.º decil
              é o rendimento abaixo do qual estão os 10 % com menos rendimento; o do 5.º decil é a mediana; o do 9.º decil separa os 10 %
              com mais rendimento. Os limites são os do inquérito às condições de vida e rendimento (EU-{"\u2060"}SILC), que o INE faz em Portugal
              e o Eurostat publica para todos os países da União Europeia com o mesmo método.
            </p>
            <ul>
              <li>
                O rendimento é o rendimento monetário líquido do agregado: tudo o que as pessoas da casa recebem num ano (salários,
                pensões, trabalho por conta própria, rendas, juros e prestações sociais), depois dos impostos e das contribuições para
                a Segurança Social.
              </li>
              <li>
                Para comparar casas de tamanhos diferentes, o rendimento é dividido pelos adultos equivalentes da escala da OCDE
                modificada: 1 para o primeiro adulto, 0,5 para cada outra pessoa com 14 ou mais anos e 0,3 para cada criança com menos
                de 14. Um casal com dois filhos pequenos conta como 2,1 adultos equivalentes.
              </li>
              <li>
                O inquérito de cada ano pergunta pelos rendimentos do ano anterior: os limites mais recentes, do inquérito de{" "}
                {ultimo.ano}, são os rendimentos de {ultimo.ano - 1}. Como os rendimentos sobem quase todos os anos, quem escrever o
                rendimento de hoje aparece, em geral, num decil um pouco acima do que teria nesse ano.
              </li>
              <li>
                O simulador diz o decil e nada mais: com os limites publicados não é possível saber, com rigor, a posição exata dentro de
                cada decil. Os resultados são indicativos e nada do que escrever sai do seu computador.
              </li>
            </ul>
            <p className="sim-fonte">
              Fonte: <a href={URL_TABELA}>Eurostat, Distribution of income by quantiles (ilc_di01)</a>, limites superiores de cada
              decil e dos percentis 95 e 99, em euros, atualizado a {dataCurta(dados.atualizado.slice(0, 10))}. Reutilização autorizada
              com indicação da fonte. Ver também a <Link href="/indicadores/desigualdade">desigualdade</Link>, o{" "}
              <Link href="/indicadores/limiar-de-pobreza">limiar de pobreza</Link> e o <Link href="/indicadores/risco-de-pobreza">risco de pobreza</Link>.
            </p>
          </div>
        </details>

        <OutrosSimuladores atual="/simuladores/onde-fico" />
      </div>
    </Pagina>
  );
}
