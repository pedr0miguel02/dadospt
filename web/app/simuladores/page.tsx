import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";
import { IndiceGrupos } from "@/components/navegacao/IndiceGrupos";
import { MENU_SIMULADORES, SIMULADORES } from "@/lib/areas";
import { Pagina } from "@/components/Pagina";

import { cartaoSimuladores } from "@/lib/cartoes/explorar";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Simuladores",
  description: "Salário líquido, IRS, crédito à habitação, investimento, IMI, IUC, poder de compra e outras contas feitas com as regras e os dados oficiais.",
  alternates: { canonical: "/simuladores" },
};

export default function Simuladores() {
  const cartao = cartaoSimuladores(MENU_SIMULADORES);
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
          <IconeTema tema="simuladores" tamanho={56} classe="tema-icone" />
          <h1>Simuladores</h1>
          <p className="tema-resumo">Contas feitas com as regras e os dados oficiais em vigor. Os valores ficam só no seu navegador.</p>
        </header>
        <IndiceGrupos grupos={SIMULADORES} />
      </div>
    </Pagina>
  );
}
