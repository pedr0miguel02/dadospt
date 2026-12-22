import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { Pagina } from "@/components/Pagina";

export const metadata: Metadata = {
  title: "Página não encontrada",
  description: "O endereço pedido não existe no Lusómetro.",
};

export default function NaoEncontrada() {
  return (
    <Pagina>
      <div className="pagina-texto" style={{ paddingTop: 48 }}>
        <header className="tema-cabeca">
          <h1>Página não encontrada</h1>
          <p className="tema-resumo">
            O endereço pode ter mudado ou estar incorreto. Consulte a <Link href="/indicadores">lista de todos os indicadores</Link>{" "}
            ou use a procura (tecla &ldquo;/&rdquo;).
          </p>
        </header>
      </div>
    </Pagina>
  );
}
