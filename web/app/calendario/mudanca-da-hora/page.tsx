import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { MudancaHora } from "@/components/calendario/MudancaHora";
import { Pagina } from "@/components/Pagina";
import { anosDoCalendario } from "@/lib/calendarioDados";

import { cartaoMudancaHora } from "@/lib/cartoes/dia";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Mudança da hora",
  description: "Quando mudam os relógios em Portugal: data e hora da mudança no continente, na Madeira e nos Açores.",
  alternates: { canonical: "/calendario/mudanca-da-hora" },
};

export default function PaginaMudancaHora() {
  const cartao = cartaoMudancaHora();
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
          <IconeTema tema="maquina" tamanho={72} classe="tema-icone" />
          <h1>Mudança da hora</h1>
          <p className="tema-resumo">
            A hora de verão começa no último domingo de março e acaba no último domingo de outubro, à mesma hora em toda a União
            Europeia (1h00 UTC). Nos Açores, que estão noutro fuso, a mudança é no mesmo instante, mas os relógios locais marcam menos uma hora.
          </p>
        </header>
        <MudancaHora anos={anosDoCalendario()} />
        <section className="cal-fontes" aria-labelledby="cal-fontes-h">
          <h2 id="cal-fontes-h">De onde vêm as datas</h2>
          <ul>
            <li>
              Hora legal em Portugal: Decreto-Lei n.º 17/96, de 8 de março, e Diretiva 2000/84/CE do Parlamento Europeu e do
              Conselho (hora de verão do último domingo de março ao último domingo de outubro, com a mudança à 1h00 UTC).
            </li>
            <li>
              Horas de cada região: a mudança é à 1h00 UTC em toda a União Europeia. O continente e a Madeira estão em UTC+0 no
              inverno e os Açores em UTC-1, por isso a mudança é às 00:00 locais em março e às 01:00 locais em outubro.
            </li>
            <li>
              A União Europeia tem discutido acabar com a mudança da hora. Enquanto a lei não mudar, as datas seguem esta regra; se
              mudar, esta página muda também.
            </li>
          </ul>
        </section>
      </div>
    </Pagina>
  );
}
