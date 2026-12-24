import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { Info } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { MaquinaTempo } from "@/components/maquina/MaquinaTempo";
import { dadosMaquina, indicadoresMaquina } from "@/lib/maquina";

import "@/components/eleicoes/eleicoes.css";
import "./maquina.css";

import { cartaoMaquina } from "@/lib/cartoes/explorar";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Máquina do tempo: Portugal num ano à escolha, ao lado de hoje",
  description: "Escolha um ano desde 1960 e veja como era Portugal nesse ano, ao lado do valor mais recente: população, esperança de vida, filhos, inflação, desemprego, salários, dívida e energia, com dados oficiais.",
  alternates: { canonical: "/maquina-do-tempo" },
};

export default function Maquina() {
  const dados = dadosMaquina();
  if (!dados) notFound();
  const cartao = cartaoMaquina(indicadoresMaquina());
  return (
    <Pagina>
      <div className="pagina-maquina">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="maquina" tamanho={72} classe="tema-icone" />
          <h1>Máquina do tempo</h1>
          <p className="tema-resumo">
            Arraste a fita dos anos e veja o país mudar: quem cá vivia, quem governava, quanto valia o dinheiro e mais de cem números de cada ano.
            <Info sobre="os valores de cada ano">
              Nas séries anuais aparece o valor do ano; nas mensais, o de dezembro, ou a soma dos doze meses nas que contam acontecimentos (nascimentos, exportações, passageiros); nas trimestrais, o do 4.º trimestre; no salário mínimo, o do 1.º semestre. Os níveis de instrução são os dos
              censos. O valor do dinheiro usa a inflação média anual do INE e a taxa fixa de 200,482 escudos por euro. Quando o ano de comparação ainda não tem valor, mostra-se o último publicado, com o ano ao lado. População a 1 de janeiro.
            </Info>
          </p>
        </header>
        <MaquinaTempo dados={dados} />
        <p className="parlamento-nota nota-fim">
          Fontes: {dados.fontes.join(", ")}; Ministério da Administração Interna (eleições). Para converter escudos, use o <Link href="/simuladores/escudos">simulador dos escudos</Link>; para o poder de compra mês a mês, o da <Link href="/simuladores/inflacao">inflação</Link>.
        </p>
      </div>
    </Pagina>
  );
}
