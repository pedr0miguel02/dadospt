import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { MinhaInflacao } from "@/components/simuladores/MinhaInflacao";
import { OutrosSimuladores } from "@/components/simuladores/Outros";
import { SetaMetodo } from "@/components/simuladores/SetaMetodo";
import { dadosInflacaoClasses } from "@/lib/inflacaoClasses";
import { numero } from "@/lib/formato";

import { PartilharPagina } from "@/components/PartilharPagina";
import { ComPartilha } from "@/components/simuladores/PartilharResultado";
export const metadata: Metadata = {
  title: "A minha inflação: a subida de preços do seu cabaz",
  description: "Simulador da inflação pessoal: escreva quanto gasta por mês em cada tipo de despesa e veja quanto subiram os preços do seu cabaz num ano, com a inflação de cada classe do IHPC (Eurostat).",
  alternates: { canonical: "/simuladores/a-minha-inflacao" },
};

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export default function AMinhaInflacao() {
  const cartao = { titulo: "A minha inflação: a simulação", endereco: "lusometro.pt/simuladores/a-minha-inflacao", ficheiro: "simulador-a-minha-inflacao" };
  const d = dadosInflacaoClasses();
  if (!d) notFound();
  const mes = `${MESES[Number(d.mes.slice(5, 7)) - 1]} de ${d.mes.slice(0, 4)}`;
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
          <IconeTema tema="cabaz" tamanho={72} classe="tema-icone" />
          <h1>A minha inflação</h1>
          <p className="tema-resumo">
            A inflação oficial é a subida dos preços do cabaz médio das famílias. A de cada pessoa depende do que compra: quem
            gasta mais em transportes ou em restaurantes sentiu uma subida diferente de quem gasta mais em roupa ou em
            telecomunicações. Em {mes}, os preços em Portugal estavam {numero(d.total, 1)}{" "}% acima de um ano antes.
          </p>
        </header>

        <ComPartilha simulador={cartao}><MinhaInflacao classes={d.classes} total={d.total} mes={mes} /></ComPartilha>

        <details className="sim-secao sim-metodo">
          <summary><h2 id="sim-metodo">Como se calcula</h2><SetaMetodo /></summary>
          <div className="sim-notas-texto">
            <p>
              Cada classe de despesa tem a sua taxa de variação homóloga: quanto os preços dessa classe subiram (ou desceram) entre
              o mesmo mês de dois anos seguidos. A sua inflação é a média dessas taxas, pesada pelo que gasta em cada classe. Com
              o cabaz médio, dá a inflação oficial, a menos de arredondamentos.
            </p>
            <ul>
              <li>
                O cabaz médio são os pesos de {d.ano_pesos} do Índice Harmonizado de Preços no Consumidor (IHPC) para Portugal:
                em cada 1000{" "}€ de despesa das famílias, quanto vai para cada classe. Os valores iniciais são esses pesos,
                arredondados ao euro.
              </li>
              <li>
                As classes são as 13 divisões da classificação europeia do consumo (COICOP 2018). A habitação inclui as rendas,
                a água, a eletricidade e o gás, mas não a prestação do crédito à habitação, que não é um preço de consumo.
              </li>
              <li>
                Usa-se o mês mais recente com todas as classes publicadas; a estimativa rápida do mês seguinte, que só tem o
                total, fica de fora. O IHPC é o índice que permite comparar os países da União Europeia; o IPC do INE mede o
                mesmo com pequenas diferenças de cobertura.
              </li>
              <li>
                As mesmas compras há um ano: quanto custavam, a menos, as compras que escreveu, com os preços de cada classe
                de um ano antes.
              </li>
            </ul>
            <p className="sim-fonte">
              Fonte: Eurostat, <a href={d.urls.taxas}>IHPC, taxas de variação homólogas por classe</a> e{" "}
              <a href={d.urls.pesos}>pesos das classes</a> (COICOP 2018). Ver também a página da{" "}
              <Link href="/indicadores/inflacao">inflação</Link> e o simulador do <Link href="/simuladores/inflacao">poder de compra</Link>.
            </p>
          </div>
        </details>

        <OutrosSimuladores atual="/simuladores/a-minha-inflacao" />
      </div>
    </Pagina>
  );
}
