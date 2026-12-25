import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { VistaAutarquicas } from "@/components/eleicoes/Autarquicas";
import { MudancasCamaras } from "@/components/eleicoes/Mudancas";
import { Pagina } from "@/components/Pagina";
import { autarquicas, idsComFreguesias, resumoAutarquicas } from "@/lib/eleicoes";
import { concelhos, DISTRITOS } from "@/lib/territorio";

import { cartaoAutarquicas } from "@/lib/cartoes/politica";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
export const metadata: Metadata = {
  title: "Eleições autárquicas",
  description: "Resultados de todas as eleições autárquicas, desde 1976, em cada concelho e freguesia: Câmara, Assembleia Municipal e Assembleia de Freguesia, votos, percentagens, mandatos e participação, com mapa e câmaras ganhas por força política.",
  alternates: { canonical: "/eleicoes/autarquicas" },
};

export default async function PaginaAutarquicas() {
  const cartao = cartaoAutarquicas();
  const { fonte, eleicoes } = autarquicas();
  const ultima = eleicoes[eleicoes.length - 1];
  const penultima = eleicoes[eleicoes.length - 2];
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
          <IconeTema tema="autarquicas" tamanho={72} classe="tema-icone" />
          <h1>Eleições autárquicas</h1>
          <p className="tema-resumo">
            Quem ganhou cada Câmara, cada Assembleia Municipal e cada Assembleia de Freguesia, em todas as eleições desde{" "}
            {eleicoes[0]?.data.slice(0, 4)}: votos, percentagens, mandatos e participação.
          </p>
        </header>
        {ultima && (
          <VistaAutarquicas
            inicial={{ id: ultima.id, data: ultima.data, pagina: ultima.pagina, CM: ultima.orgaos.CM.concelhos, AM: ultima.orgaos.AM.concelhos }}
            anos={eleicoes.map((e) => e.id)}
            resumos={eleicoes.map(resumoAutarquicas)}
            concelhos={lista.map(({ codigo, nome, slug, distrito }) => ({ codigo, nome, slug, distrito }))}
            distritos={DISTRITOS.map(({ codigo, nome }) => ({ codigo, nome }))}
            fonte={fonte}
            comFreguesias={idsComFreguesias("autarquicas")}
          />
        )}
        {ultima && penultima && (
          <section className="ele-seccao mud-seccao" aria-labelledby="ele-mudancas">
            <TituloSeccao base="" id="ele-mudancas" ler={<>Cada linha é uma passagem: o partido que tinha a câmara, a seta e o que a ganhou. O número são as câmaras em que isso aconteceu, com os nomes ao lado.</>}>As câmaras que mudaram de mãos em {ultima.data.slice(0, 4)}</TituloSeccao>
            <MudancasCamaras antes={penultima} agora={ultima} concelhos={lista} />
          </section>
        )}
      </div>
    </Pagina>
  );
}
