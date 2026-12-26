import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { OutrosSimuladores } from "@/components/simuladores/Outros";
import { SimuladorRenda } from "@/components/simuladores/Renda";
import { SetaMetodo } from "@/components/simuladores/SetaMetodo";
import { coeficientesRendas } from "@/lib/coeficientesRendas";
import { numero } from "@/lib/formato";

import { PartilharPagina } from "@/components/PartilharPagina";
import { ComPartilha } from "@/components/simuladores/PartilharResultado";
export const metadata: Metadata = {
  title: "Atualização da renda: simulador com o coeficiente legal",
  description: "Nova renda com o coeficiente de atualização fixado em Diário da República, incluindo os coeficientes de anos em que a renda não foi atualizada.",
  alternates: { canonical: "/simuladores/renda" },
};

export default function Renda() {
  const cartao = { titulo: "Atualização da renda", endereco: "lusometro.pt/simuladores/renda", ficheiro: "simulador-renda" };
  const cs = coeficientesRendas();
  if (!cs || !cs.length) notFound();
  const ultimo = cs[cs.length - 1];
  const maxAumento = Math.max(...cs.map((c) => c.coeficiente - 1), 0.0001);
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
          <IconeTema tema="renda" tamanho={72} classe="tema-icone" />
          <h1>Atualização da renda</h1>
          <p className="tema-resumo">Em {ultimo.ano}, as rendas podem subir até {numero((ultimo.coeficiente - 1) * 100, 2)}{" "}%, segundo o coeficiente de atualização publicado no Diário da República. Indique a renda e o ano da última atualização para calcular a nova renda máxima.</p>
        </header>

        <ComPartilha simulador={cartao}><SimuladorRenda coeficientes={cs.map(({ ano, coeficiente, diploma }) => ({ ano, coeficiente, diploma }))} /></ComPartilha>

        <section className="sim-secao" aria-labelledby="rd-hist">
          <h2 id="rd-hist">Coeficiente de cada ano<Info rotulo="Como se lê este gráfico"><Ler>Cada coluna é um ano e o número é o fator de multiplicação da renda: 1,0224 significa mais 2,24 %. A coluna com contorno é a do ano escolhido.</Ler></Info></h2>
          <ol className="rd-historico">
            {cs.map((c) => (
              <li key={c.ano} data-atual={c.ano === ultimo.ano ? "" : undefined} style={{ "--h": Math.max(0, c.coeficiente - 1) / maxAumento } as React.CSSProperties}>
                <span className="rd-historico-valor">{numero(c.coeficiente, 4)}</span>
                <span className="rd-historico-barra" aria-hidden="true" />
                <span className="rd-historico-ano">{c.ano}</span>
              </li>
            ))}
          </ol>
        </section>

        <details className="sim-secao sim-metodo">
          <summary><h2 id="sim-metodo">Método de cálculo</h2><SetaMetodo /></summary>
          <div className="sim-notas-texto">
            <p>
              A nova renda é a renda atual multiplicada pelo coeficiente do ano. O coeficiente resulta da variação média dos
              últimos 12 meses do índice de preços no consumidor sem habitação, disponível a 31 de agosto; o INE publica-o em
              Diário da República até 30 de outubro, para vigorar no ano seguinte.
            </p>
            <ul>
              <li>O coeficiente é um limite e não uma obrigação: o senhorio pode não atualizar, e o contrato pode prever outra forma de atualização.</li>
              <li>A primeira atualização só pode ser feita um ano depois do início do contrato, e as seguintes um ano depois da anterior.</li>
              <li>O senhorio tem de comunicar a nova renda por escrito, com pelo menos 30 dias de antecedência.</li>
              <li>
                Os coeficientes dos anos em que a renda não foi atualizada podem ser aplicados mais tarde, até três anos depois da data em que podiam ter sido aplicados. O simulador acumula-os quando é escolhido um ano anterior.
              </li>
              <li>Em 2023, a Lei n.º 19/2022 limitou o coeficiente a 1,02 nas rendas habitacionais.</li>
            </ul>
            <p className="sim-fonte">
              Fonte: Diário da República, {cs.map((c) => `${c.diploma} (${c.ano})`).join(", ")}. Ver também o indicador{" "}
              <Link href="/indicadores/aumento-das-rendas">Aumento das rendas</Link>.
            </p>
          </div>
        </details>

        <OutrosSimuladores atual="/simuladores/renda" />
      </div>
    </Pagina>
  );
}
