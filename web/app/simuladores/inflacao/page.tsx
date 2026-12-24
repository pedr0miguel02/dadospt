import type { Metadata } from "next";
import Link from "@/components/Ligacao";
import { notFound } from "next/navigation";

import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { SimuladorInflacao } from "@/components/simuladores/Inflacao";
import { OutrosSimuladores } from "@/components/simuladores/Outros";
import { dadosInflacao } from "@/lib/simuladores";
import { SetaMetodo } from "@/components/simuladores/SetaMetodo";

import { PartilharPagina } from "@/components/PartilharPagina";
import { ComPartilha } from "@/components/simuladores/PartilharResultado";
export const metadata: Metadata = {
  title: "Poder de compra: quanto valem hoje os euros de outro ano",
  description: "Simulador do poder de compra com a inflação oficial do INE (IPC): quanto é preciso hoje para comprar o mesmo que um montante comprava noutro ano, desde 2000.",
  alternates: { canonical: "/simuladores/inflacao" },
};

export default function Inflacao() {
  const cartao = { titulo: "O poder de compra do dinheiro em Portugal", endereco: "lusometro.pt/simuladores/inflacao", ficheiro: "simulador-inflacao" };
  const dados = dadosInflacao();
  if (!dados) notFound();
  const primeiro = dados.anos[0].ano;
  const ultimo = dados.anos[dados.anos.length - 1].ano;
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
          <IconeTema tema="inflacao" tamanho={72} classe="tema-icone" />
          <h1>Poder de compra</h1>
          <p className="tema-resumo">
            Quanto vale hoje um montante de outro ano? Escolha o montante e dois anos, de {primeiro} a {ultimo}, para ver quanto
            seria preciso para comprar o mesmo, com a inflação medida pelo INE.
          </p>
        </header>

        <ComPartilha simulador={cartao}><SimuladorInflacao anos={dados.anos} /></ComPartilha>

        <details className="sim-secao sim-metodo">
          <summary><h2 id="sim-metodo">Como se calcula</h2><SetaMetodo /></summary>
          <div className="sim-notas-texto">
            <p>
              O simulador usa a taxa de variação média anual do Índice de Preços no Consumidor (IPC), publicada pelo INE: o nível
              médio dos preços de um ano comparado com o do ano anterior. Para levar um montante de um ano para outro, multiplica-se
              por (1 + taxa) de cada um dos anos seguintes ao de partida, até ao de chegada. Na prática, é o mesmo que comparar o
              nível médio dos preços dos dois anos, com pequenas diferenças de arredondamento, porque o INE publica as taxas com
              duas casas decimais.
            </p>
            <ul>
              <li>
                Usam-se anos completos. O mais recente é {ultimo}; a taxa média de {ultimo + 1} entra no simulador quando o INE a
                publicar, em janeiro de {ultimo + 2}, sem ser preciso mudar nada.
              </li>
              <li>
                O IPC mede os preços do conjunto de bens e serviços que as famílias residentes compram, em média. A inflação de
                cada pessoa depende do que compra: quem gasta mais em habitação, alimentação ou energia pode ter sentido subidas
                diferentes.
              </li>
              <li>
                Até 2001, os preços eram em escudos. Para montantes de 2000 ou 2001 pode escrever o valor em escudos; a conversão usa
                a taxa fixa de 200,482 escudos por euro (ver o <Link href="/simuladores/escudos">conversor de escudos</Link>).
              </li>
              <li>
                Os resultados são indicativos. Não substituem os coeficientes oficiais usados para fins fiscais, como os de
                desvalorização da moeda nas mais-valias, nem o coeficiente de atualização das rendas.
              </li>
            </ul>
            <p className="sim-fonte">
              Fonte: <a href={dados.fonte.url}>INE, Índice de preços no consumidor</a> (taxa de variação média dos últimos 12 meses,
              em dezembro, e taxa de variação homóloga). Ver também a página da <Link href="/indicadores/inflacao">inflação</Link>.
            </p>
          </div>
        </details>

        <OutrosSimuladores atual="/simuladores/inflacao" />
      </div>
    </Pagina>
  );
}
