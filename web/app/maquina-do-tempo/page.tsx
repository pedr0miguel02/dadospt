import type { Metadata } from "next";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { MaquinaTempo } from "@/components/maquina/MaquinaTempo";
import { indicadoresMaquina } from "@/lib/maquina";

import "../parlamento/parlamento.css";
import "./maquina.css";

import { cartaoMaquina } from "@/lib/cartoes/explorar";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Máquina do tempo: Portugal num ano à escolha, ao lado de hoje",
  description: "Escolha um ano desde 1960 e veja como era Portugal nesse ano, ao lado do valor mais recente: população, esperança de vida, filhos, inflação, desemprego, salários, dívida e energia, com dados oficiais.",
  alternates: { canonical: "/maquina-do-tempo" },
};

export default function Maquina() {
  const indicadores = indicadoresMaquina();
  const cartao = cartaoMaquina(indicadores);
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-maquina">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="maquina" tamanho={56} classe="tema-icone" />
          <h1>Máquina do tempo</h1>
          <p className="tema-resumo">
            Escolha um ano e veja Portugal nesse ano ao lado do valor mais recente de cada indicador, com os dados oficiais do site.
          </p>
          <p className="parlamento-nota">
            Arraste a fita dos anos ou carregue num ano marcado.
            <Info sobre="os valores de cada ano">
              Nas séries anuais aparece o valor do ano; nas mensais, o de dezembro; nas trimestrais, o do 4.º trimestre; no salário
              mínimo, o do 1.º semestre. A régua de cada indicador vai do valor mais baixo ao mais alto da série; o ponto vazio é o
              ano escolhido e o cheio, o valor mais recente. Para converter escudos em euros, use o{" "}
              <Link href="/simuladores/escudos">simulador dos escudos</Link>.
            </Info>
          </p>
        </header>
        <MaquinaTempo indicadores={indicadores} />
      </div>
    </Pagina>
  );
}
