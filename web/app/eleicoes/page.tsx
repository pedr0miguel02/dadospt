import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";
import { IndiceGrupos } from "@/components/navegacao/IndiceGrupos";
import { areas } from "@/lib/areas";
import { Pagina } from "@/components/Pagina";

import { cartaoPolitica } from "@/lib/cartoes/politica";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Política: eleições, Parlamento e contas públicas",
  description: "Resultados de todas as eleições, o Parlamento, o Presidente da República, o Orçamento do Estado, os contratos públicos, os fundos europeus e as finanças das câmaras.",
  alternates: { canonical: "/eleicoes" },
};

export default function Politica() {
  const cartao = cartaoPolitica();
  return (
    <Pagina>
      <div className="pagina-tema">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="eleicoes" tamanho={72} classe="tema-icone" />
          <h1>Política</h1>
          <p className="tema-resumo">Os resultados de todas as eleições, o Parlamento e o Presidente da República, e o destino do dinheiro público.</p>
        </header>
        <IndiceGrupos grupos={areas().find((a) => a.id === "politica")!.grupos} />
      </div>
    </Pagina>
  );
}
