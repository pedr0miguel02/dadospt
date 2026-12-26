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
  title: "Portugal desde 1960: dados de cada ano",
  description: "População, esperança de vida, fecundidade, inflação, desemprego, salários, dívida e energia em cada ano desde 1960, comparados com o valor mais recente.",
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
          <h1>Portugal desde 1960</h1>
          <p className="tema-resumo">Escolha um ano para ver mais de cem dados sobre a população, os governos, os preços e as condições de vida, comparados com os atuais. <Info sobre="os valores de cada ano">
              Nas séries anuais é apresentado o valor do ano; nas mensais, o de dezembro ou, nas contagens, a soma dos doze meses (nascimentos, exportações, passageiros); nas trimestrais, o do 4.º trimestre; no salário mínimo, o do 1.º semestre. Os níveis de instrução são os dos
              censos. O valor do dinheiro usa a inflação média anual do INE e a taxa fixa de 200,482 escudos por euro. Quando o ano de comparação ainda não tem valor, é apresentado o último publicado, com o ano indicado. População a 1 de janeiro.
            </Info>
          </p>
        </header>
        <MaquinaTempo dados={dados} />
        <p className="parlamento-nota nota-fim">
          Fontes: {dados.fontes.join(", ")}; Ministério da Administração Interna (eleições). Para converter escudos, use o <Link href="/simuladores/escudos">simulador dos escudos</Link>; para o poder de compra por mês, o da <Link href="/simuladores/inflacao">inflação</Link>.
        </p>
      </div>
    </Pagina>
  );
}
