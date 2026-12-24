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
  title: "Acha que sabe? Adivinhe os números de Portugal",
  description: "Um questionário diferente de cada vez que abre a página: dez perguntas sobre Portugal tiradas à sorte, com os valores oficiais mais recentes. Desenhe linhas, ordene países, encontre concelhos no mapa.",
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
          <h1>Acha que sabe?</h1>
          <p className="tema-resumo">Dez perguntas sobre Portugal, tiradas à sorte entre {ps.length} de cada vez que a página abre. As respostas são os valores oficiais mais recentes.</p>
        </header>
        <Jogo total={ps.length} />
        <p className="aq-rodape">Cada resposta vale até 100 pontos, conforme a distância ao valor certo. Nada fica guardado: as respostas desaparecem ao fechar a página.</p>
      </div>
    </Pagina>
  );
}
