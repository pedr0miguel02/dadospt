/** O cimo de uma página de tema: o caminho, o botão de partilha, o ícone, o título e o resumo. */
import type { CartaoPartilha } from "@/lib/cartaoPartilha";

import { IconeTema } from "./IconeTema";
import Link from "./Ligacao";
import { PartilharPagina } from "./PartilharPagina";

import "@/app/parlamento/parlamento.css";
import "./graficos/painel.css";

export function CabecaTema({ area, icone, titulo, resumo, cartao }: { area: [string, string]; icone: string; titulo: string; resumo: React.ReactNode; cartao: CartaoPartilha }) {
  return (
    <>
      <div className="caminho-linha">
        <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href={area[0]}>{area[1]}</Link></nav>
        <PartilharPagina cartao={cartao} />
      </div>
      <header className="tema-cabeca">
        <IconeTema tema={icone} tamanho={72} classe="tema-icone" />
        <h1>{titulo}</h1>
        <p className="tema-resumo">{resumo}</p>
      </header>
    </>
  );
}
