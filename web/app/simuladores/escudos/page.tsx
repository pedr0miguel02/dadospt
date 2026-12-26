import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { ConversorEscudos } from "@/components/simuladores/Escudos";
import { OutrosSimuladores } from "@/components/simuladores/Outros";
import { dadosInflacao } from "@/lib/simuladores";

import { PartilharPagina } from "@/components/PartilharPagina";
import { ComPartilha } from "@/components/simuladores/PartilharResultado";
export const metadata: Metadata = {
  title: "Escudos e euros: conversor",
  description: "Conversão entre escudos e euros à taxa fixa de 200,482 escudos por euro, com o cálculo e as regras de arredondamento.",
  alternates: { canonical: "/simuladores/escudos" },
};

export default function Escudos() {
  const cartao = { titulo: "Escudos e euros", endereco: "lusometro.pt/simuladores/escudos", ficheiro: "simulador-escudos" };
  const ipc = dadosInflacao();
  return (
    <Pagina>
      <div className="pagina-sim">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/simuladores" className="caminho-tema"><IconeTema tema="simuladores" tamanho={16} />Simuladores</Link>
          </nav>
          <PartilharPagina simulador={cartao} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="escudos" tamanho={72} classe="tema-icone" />
          <h1>Escudos e euros</h1>
          <p className="tema-resumo">Conversão entre escudos e euros à taxa fixa definida na passagem para o euro: 1 € = 200,482 escudos.</p>
        </header>
        <ComPartilha simulador={cartao}><ConversorEscudos ultimoAnoIpc={ipc ? ipc.anos[ipc.anos.length - 1].ano : null} /></ComPartilha>
        <OutrosSimuladores atual="/simuladores/escudos" />
      </div>
    </Pagina>
  );
}
