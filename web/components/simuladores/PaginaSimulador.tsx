/** O esqueleto comum das páginas dos simuladores do trabalho e da poupança: caminho, título, simulador, secções, método e os outros simuladores. */
import { MENU_SIMULADORES } from "@/lib/areas";
import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { OutrosSimuladores } from "./Outros";
import { ComPartilha } from "./PartilharResultado";
import { SetaMetodo } from "./SetaMetodo";
import "./trabalho.css";

export function PaginaSimulador({ caminho, titulo, resumo, simulador, metodo, children }: { caminho: string; titulo: string; resumo: React.ReactNode; simulador: React.ReactNode; metodo: React.ReactNode; children?: React.ReactNode }) {
  const cartao = { titulo, endereco: `lusometro.pt/simuladores/${caminho}`, ficheiro: `simulador-${caminho}` };
  return (
    <Pagina>
      <div className="pagina-sim">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link><span aria-hidden="true">/</span>
            <Link href="/simuladores" className="caminho-tema"><IconeTema tema="simuladores" tamanho={16} />Simuladores</Link>
          </nav>
          <PartilharPagina simulador={cartao} />
        </div>
        <header className="tema-cabeca"><IconeTema tema={MENU_SIMULADORES.find((x) => x.href.endsWith(`/${caminho}`))?.icone ?? "simuladores"} tamanho={72} classe="tema-icone" /><h1>{titulo}</h1><p className="tema-resumo">{resumo}</p></header>
        <ComPartilha simulador={cartao}>{simulador}</ComPartilha>
        {children}
        <details className="sim-secao sim-metodo">
          <summary><h2 id="sim-metodo">Método de cálculo</h2><SetaMetodo /></summary>
          <div className="sim-notas-texto">{metodo}</div>
        </details>
        <OutrosSimuladores atual={`/simuladores/${caminho}`} />
      </div>
    </Pagina>
  );
}
