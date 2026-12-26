import type { Metadata } from "next";

import Link from "@/components/Ligacao";
import { Democracia } from "@/components/eleicoes/Democracia";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { dadosDemocracia } from "@/lib/democracia";

import "../../parlamento/parlamento.css";
import "./democracia.css";

import { cartaoDemocracia } from "@/lib/cartoes/politica";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Democracia desde 1974: Presidentes, governos e Assembleia",
  description: "Presidentes da República, chefes do Governo e composição da Assembleia em cada dia desde o 25 de Abril de 1974, numa linha do tempo.",
  alternates: { canonical: "/eleicoes/democracia" },
};

export default function Pagina25Abril() {
  const cartao = cartaoDemocracia();
  const d = dadosDemocracia();
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-democracia">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <Link href="/eleicoes">Política</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="cravo" tamanho={72} classe="tema-icone" />
          <h1>Democracia desde 1974</h1>
          <p className="tema-resumo">Presidente da República, chefe do Governo e composição da Assembleia em cada dia desde 1974. Arraste a linha do tempo ou avance entre acontecimentos.</p>
          <p className="parlamento-nota">
            {d.governos.length} governos, {d.presidentes.filter((p) => !p.nome.startsWith("Junta")).length} Presidentes da República e{" "}
            {d.eleicoes.length} eleições para a Assembleia.
            <Info sobre="as fontes desta página">
              As datas de posse dos governos são as do Portal do Governo e as dos Presidentes, as da Presidência da República. Os
              partidos de cada Governo são os que tinham membros nesse Governo; os seis governos provisórios (1974 a 1976) e os
              três de iniciativa presidencial (1978 e 1979) não são atribuídos a nenhum partido. Os deputados de cada partido são
              os dos resultados oficiais do Ministério da Administração Interna, como nas páginas das legislativas: uma coligação
              tem a cor do partido que a lidera. Os totais são calculados até ao dia escolhido. As fotografias são da Wikimedia Commons, com licenças livres, e foram recortadas; as pessoas sem fotografia com licença livre são identificadas pelas iniciais. O autor e a licença de cada uma aparecem ao passar o rato ou ao tocar na fotografia, e
              estão todos nas <Link href="/fontes#fotografias">fontes</Link>.
            </Info>
          </p>
        </header>

        <Democracia d={d} />

        <p className="parlamento-fonte">
          <IconeTema tema="fontes" tamanho={18} />
          <span>
            Fontes: <a href="https://www.portugal.gov.pt/pt/gc25/governo/governos-anteriores/chefes-do-governo-desde-1821" rel="noopener">Portal do
            Governo, chefes do Governo desde 1821</a>; Presidência da República; Ministério da Administração Interna, resultados
            eleitorais; fotografias da Wikimedia Commons (<Link href="/fontes#fotografias">autores e licenças</Link>). Os resultados de cada eleição estão em <Link href="/eleicoes/legislativas">Legislativas</Link> e em{" "}
            <Link href="/eleicoes/presidenciais">Presidenciais</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
