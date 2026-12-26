import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Doacoes } from "@/components/doacoes/Doacoes";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoDoacoes } from "@/lib/cartoes/pessoas";
import { analiseDoacoes, dadosDoacoes } from "@/lib/doacoes";
import { dataLonga } from "@/lib/periodos";

import "./doacoes.css";

export const metadata: Metadata = {
  title: "Património público doado: bens, beneficiários e valores",
  description: "Terrenos, edifícios, viaturas e equipamento doados por câmaras, hospitais e outras entidades públicas a associações, bombeiros e pessoas desde 2020.",
  alternates: { canonical: "/patrimonio-doado" },
};

export default function PatrimonioDoado() {
  const d = dadosDoacoes();
  if (!d) notFound();
  const a = d.doacoes.map((x) => x.ano);
  return (
    <Pagina>
      <div className="pagina-doacoes">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/apoios-publicos">Apoios públicos</Link></nav>
          <PartilharPagina cartao={cartaoDoacoes(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="patrimonio-doado" tamanho={72} classe="tema-icone" />
          <h1>Património público doado</h1>
          <p className="tema-resumo">{d.doacoes.length} doações de terrenos, edifícios, viaturas e equipamento declaradas pelas entidades públicas entre {Math.min(...a)} e {Math.max(...a)}. <Info sobre="esta lista">
              A lei obriga as entidades públicas a comunicar o património doado. A Inspeção-Geral de Finanças publica a lista tal como a recebe, sem corrigir erros ou omissões. O valor é o estimado pela entidade; muitos bens usados estão avaliados em um cêntimo ou um euro. Algumas doações são de anos anteriores e só foram comunicadas depois. O tipo de bem não consta da lista: é atribuído pelo Lusómetro a partir do texto da finalidade. As pessoas singulares não são identificadas.
            </Info>
          </p>
        </header>
        <Doacoes doacoes={d.doacoes} frases={<section aria-labelledby="doa-frases"><TituloSeccao id="doa-frases">Principais resultados</TituloSeccao><Analise itens={analiseDoacoes(d)} /></section>} />
        <p className="parlamento-nota nota-fim">Fonte: <a href={d.pagina}>Inspeção-Geral de Finanças</a>, em dados.gov.pt. Lido a {dataLonga(d.atualizado.slice(0, 10))}. Os apoios em dinheiro estão em <Link href="/apoios-publicos">Apoios públicos</Link>.</p>
      </div>
    </Pagina>
  );
}
