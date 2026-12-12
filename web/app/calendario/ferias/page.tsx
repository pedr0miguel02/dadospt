import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { Planeador } from "@/components/calendario/Planeador";
import { Pagina } from "@/components/Pagina";
import { FERIADOS_MUNICIPAIS, opcoesConcelhos } from "@/lib/calendarioDados";

export const metadata: Metadata = {
  title: "Planeador de férias",
  description: "Escolha um período e quantos dias de férias quer gastar: o Lusómetro junta-os aos fins de semana e feriados e mostra as opções com mais dias seguidos de descanso.",
  alternates: { canonical: "/calendario/ferias" },
};

export default async function PaginaFerias() {
  const concelhos = await opcoesConcelhos();
  return (
    <Pagina>
      <div className="pagina-cal">
        <nav aria-label="Localização" className="caminho">
          <Link href="/">Portugal</Link>
          <Link href="/calendario">Calendário</Link>
        </nav>
        <header className="tema-cabeca">
          <h1>Planeador de férias</h1>
          <p className="tema-resumo">
            Escolha um período e quantos dias de férias quer gastar. O planeador junta-os aos fins de semana e aos feriados de onde
            trabalha e mostra as opções com mais dias seguidos de descanso.
          </p>
        </header>
        <Planeador municipais={FERIADOS_MUNICIPAIS} concelhos={concelhos} />
        <p className="cal-explica">
          Os feriados são os da página <Link href="/calendario/feriados">Feriados</Link>. Tudo é calculado no seu navegador: as
          escolhas não saem do seu computador.
        </p>
      </div>
    </Pagina>
  );
}
