import type { Metadata } from "next";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { Jogo } from "@/components/acha/Jogo";
import { perguntas } from "@/lib/acha";

import "../historias/historias.css";
import "./acha.css";

import { cartaoAcha } from "@/lib/cartoes/explorar";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Teste de conhecimentos sobre Portugal",
  description: "Dez perguntas sobre os números de Portugal, escolhidas aleatoriamente em cada visita, com respostas baseadas nos valores oficiais mais recentes.",
  alternates: { canonical: "/acha-que-sabe" },
};

export default async function AchaQueSabe() {
  const ps = await perguntas(), cartao = cartaoAcha(ps.filter((_, i) => i % Math.floor(ps.length / 8) === 3));
  return (
    <Pagina>
      <div className="pagina-acha">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca aq-cabeca">
          <IconeTema tema="acha" tamanho={72} classe="tema-icone" />
          <h1>Teste de conhecimentos</h1>
          <p className="tema-resumo">Dez perguntas sobre Portugal, escolhidas aleatoriamente entre {ps.length} em cada visita. As respostas são os valores oficiais mais recentes.</p>
        </header>
        <Jogo total={ps.length} />
        <p className="aq-rodape">Cada resposta vale até 100 pontos, conforme a distância ao valor certo. As respostas não são guardadas e são eliminadas ao fechar a página.</p>
      </div>
    </Pagina>
  );
}
