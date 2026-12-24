import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { VistaRegional } from "@/components/eleicoes/Regional";
import { Pagina } from "@/components/Pagina";
import { regionais } from "@/lib/eleicoes";
import { concelhos } from "@/lib/territorio";

import { cartaoRegionais } from "@/lib/cartoes/politica";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Eleições regionais",
  description: "Resultados das eleições para as assembleias legislativas da Madeira (desde 2007) e dos Açores (2024): votos, percentagens, mandatos e participação, por círculo e por concelho.",
  alternates: { canonical: "/eleicoes/regionais" },
};

export default async function PaginaRegionais() {
  const cartao = cartaoRegionais();
  const { fonte, eleicoes } = regionais();
  const lista = await concelhos();
  return (
    <Pagina>
      <div className="pagina-ele">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/eleicoes">Política</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="regionais" tamanho={72} classe="tema-icone" />
          <h1>Eleições regionais</h1>
          <p className="tema-resumo">
            As eleições para as assembleias legislativas das regiões autónomas: a Madeira desde 2007 e os Açores em 2024, com os votos,
            as percentagens e os deputados de cada lista, por círculo e por concelho.
          </p>
        </header>
        {eleicoes.length > 0 && (
          <VistaRegional
            eleicoes={eleicoes}
            concelhos={lista.map(({ codigo, nome, slug, distrito }) => ({ codigo, nome, slug, distrito }))}
            fonte={fonte}
          />
        )}
      </div>
    </Pagina>
  );
}
