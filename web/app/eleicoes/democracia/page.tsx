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
  title: "Desde o 25 de Abril: Presidentes, governos e a Assembleia, dia a dia",
  description: "Quem foi Presidente da República e quem chefiou o Governo em cada dia desde 1974, com os partidos de cada Governo e os deputados de cada partido na Assembleia, numa régua do tempo que se percorre ou se vê passar.",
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
          <h1>Desde o 25 de Abril</h1>
          <p className="tema-resumo">
            Quem foi Presidente da República, quem chefiou o Governo e como estava a Assembleia em cada dia desde 1974. Puxe a
            fita dos anos para a frente e para trás, ande de acontecimento em acontecimento ou veja-os passar, um de cada vez.
          </p>
          <p className="parlamento-nota">
            {d.governos.length} governos, {d.presidentes.filter((p) => !p.nome.startsWith("Junta")).length} Presidentes da República e{" "}
            {d.eleicoes.length} eleições para a Assembleia.
            <Info sobre="as fontes desta página">
              As datas de posse dos governos são as do Portal do Governo e as dos Presidentes, as da Presidência da República. Os
              partidos de cada Governo são os que tinham membros nesse Governo; os seis governos provisórios (1974 a 1976) e os
              três de iniciativa presidencial (1978 e 1979) não se contam como de nenhum partido. Os deputados de cada partido são
              os dos resultados oficiais do Ministério da Administração Interna, como nas páginas das legislativas: uma coligação
              tem a cor do partido que a lidera. Os dias e as contas vão até ao dia escolhido. As fotografias vêm da Wikimedia
              Commons, com licenças livres, e foram recortadas à volta do rosto; quem não tem uma fotografia de licença clara
              aparece com as iniciais. O autor e a licença de cada uma aparecem ao passar o rato ou ao tocar na fotografia, e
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
