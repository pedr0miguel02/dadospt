import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";
import { IndiceCartoes } from "@/components/IndiceCartoes";
import { MENU_SIMULADORES } from "@/components/Moldura";
import { Pagina } from "@/components/Pagina";

export const metadata: Metadata = {
  title: "Simuladores",
  description: "Salário líquido, IRS, crédito à habitação, investimento, IMI, IUC, poder de compra e outras contas feitas com as regras e os dados oficiais.",
  alternates: { canonical: "/simuladores" },
};

export default function Simuladores() {
  return (
    <Pagina>
      <div className="pagina-tema">
        <nav aria-label="Localização" className="caminho">
          <Link href="/">Portugal</Link>
        </nav>
        <header className="tema-cabeca">
          <IconeTema tema="simuladores" tamanho={56} classe="tema-icone" />
          <h1>Simuladores</h1>
          <p className="tema-resumo">Contas feitas com as regras e os dados oficiais em vigor. Os valores ficam só no seu navegador.</p>
        </header>
        <IndiceCartoes itens={MENU_SIMULADORES} />
      </div>
    </Pagina>
  );
}
