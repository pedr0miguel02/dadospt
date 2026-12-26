import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { Feriados } from "@/components/calendario/Feriados";
import { Pagina } from "@/components/Pagina";
import { anosDoCalendario, FERIADOS_MUNICIPAIS, opcoesConcelhos } from "@/lib/calendarioDados";

import { cartaoFeriados } from "@/lib/cartoes/dia";
import { hojeLisboa } from "@/lib/calendario";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Feriados",
  description: "Feriados nacionais, regionais e municipais de 2026 em diante: o próximo feriado, os fins de semana prolongados, as pontes e os dias úteis de cada mês.",
  alternates: { canonical: "/calendario/feriados" },
};

export default async function PaginaFeriados() {
  const cartao = cartaoFeriados(Number(hojeLisboa().slice(0, 4)));
  const concelhos = await opcoesConcelhos();
  return (
    <Pagina>
      <div className="pagina-cal">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <Link href="/calendario">Calendário</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="calendario" tamanho={72} classe="tema-icone" />
          <h1>Feriados</h1>
          <p className="tema-resumo">
            Feriados de cada ano, com os do continente, dos Açores ou da Madeira e o feriado municipal do concelho que escolher.
          </p>
        </header>
        <Feriados municipais={FERIADOS_MUNICIPAIS} concelhos={concelhos} anos={anosDoCalendario()} />
        <section className="cal-fontes" aria-labelledby="cal-fontes">
          <h2 id="cal-fontes">Origem das datas</h2>
          <ul>
            <li>
              Feriados nacionais: Código do Trabalho (Lei n.º 7/2009), artigo 234.º
              (13 feriados obrigatórios). A Sexta-feira Santa pode ser observada noutro dia com significado local no período da Páscoa.
            </li>
            <li>
              Carnaval e feriado municipal: Código do Trabalho, artigo 235.º.
              São feriados facultativos: só são dia de descanso quando a convenção coletiva, o contrato de trabalho ou o empregador o
              preveem. No setor privado, o feriado municipal é o do concelho onde se trabalha.
            </li>
            <li>
              Açores: Dia da Região Autónoma dos Açores, na Segunda-feira do Espírito Santo (Decreto Regional n.º 13/80/A). Madeira:
              Dia da Autonomia, 2 de abril (Decreto Legislativo Regional n.º 17/2024/M, desde 2025), Dia da Região, 1 de julho, e
              Primeira Oitava, 26 de dezembro (Decreto Legislativo Regional n.º 18/2002/M).
            </li>
            <li>
              Feriados municipais: fixados por cada assembleia municipal, que os pode alterar.
            </li>
            <li>As datas que dependem da Páscoa (Carnaval, Sexta-feira Santa, Corpo de Deus e outras) são calculadas a partir da data da Páscoa.</li>
          </ul>
        </section>
      </div>
    </Pagina>
  );
}
