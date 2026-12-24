import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { Planeador } from "@/components/calendario/Planeador";
import { Pagina } from "@/components/Pagina";
import { FERIADOS_MUNICIPAIS, opcoesConcelhos } from "@/lib/calendarioDados";

import { cartaoFeriados } from "@/lib/cartoes/dia";
import { hojeLisboa } from "@/lib/calendario";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Planeador de férias",
  description: "Escolha um período e quantos dias de férias quer gastar: o Lusómetro junta-os aos fins de semana e feriados e mostra as opções com mais dias seguidos de descanso.",
  alternates: { canonical: "/calendario/ferias" },
};

export default async function PaginaFerias() {
  const cartao = { ...cartaoFeriados(Number(hojeLisboa().slice(0, 4))), titulo: `Os feriados de ${hojeLisboa().slice(0, 4)} para planear as férias`, endereco: "lusometro.pt/calendario/ferias", ficheiro: `ferias-${hojeLisboa().slice(0, 4)}` };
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
          <IconeTema tema="ferias" tamanho={72} classe="tema-icone" />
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
