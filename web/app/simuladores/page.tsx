import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";
import { IndiceGrupos } from "@/components/navegacao/IndiceGrupos";
import { MENU_SIMULADORES, SIMULADORES } from "@/lib/areas";
import { Pagina } from "@/components/Pagina";
import { ContasSalario } from "@/components/simuladores/ContasSalario";
import { TituloSeccao } from "@/components/TituloSeccao";
import { dadosCredito } from "@/lib/simuladores";
import { taxasLegais } from "@/lib/taxasLegais";

import { cartaoSimuladores } from "@/lib/cartoes/explorar";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Simuladores",
  description: "Simuladores de salário líquido, IRS, crédito à habitação, investimento, IMI, IUC, poder de compra e outros, com as regras e os dados oficiais em vigor.",
  alternates: { canonical: "/simuladores" },
};

export default function Simuladores() {
  const cartao = cartaoSimuladores(MENU_SIMULADORES);
  const { referencia } = dadosCredito();
  const taxas = taxasLegais();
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
          <IconeTema tema="simuladores" tamanho={72} classe="tema-icone" />
          <h1>Simuladores</h1>
          <p className="tema-resumo">Cálculos com as regras e os dados oficiais em vigor. Os valores escritos ficam apenas no navegador.</p>
        </header>
        {referencia && taxas && (
          <section className="seccao-tema" aria-labelledby="t-contas">
            <TituloSeccao id="t-contas">Do salário bruto ao líquido</TituloSeccao>
            <ContasSalario perfil={{ situacao: "nao-casado", dependentes: 0, regiao: "continente", deficiencia: false, dependentesDeficiencia: 0, conjugeDeficiencia: false }}
              taxa={referencia.valor} mesTaxa={referencia.periodo} imt={taxas.imt} selo={taxas.selo} />
          </section>
        )}
        <IndiceGrupos grupos={SIMULADORES} />
      </div>
    </Pagina>
  );
}
