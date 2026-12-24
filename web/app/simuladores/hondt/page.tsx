import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { SimuladorHondt } from "@/components/simuladores/Hondt";
import { OutrosSimuladores } from "@/components/simuladores/Outros";
import { SetaMetodo } from "@/components/simuladores/SetaMetodo";
import { dadosHondt } from "@/lib/hondt";
import { cssCores } from "@/lib/partidos";

import "@/components/eleicoes/eleicoes.css";
import "./hondt.css";

import { PartilharPagina } from "@/components/PartilharPagina";
import { ComPartilha } from "@/components/simuladores/PartilharResultado";
export const metadata: Metadata = {
  title: "Simulador do método de Hondt",
  description: "E se os votos tivessem sido outros? Mude os resultados das legislativas, junte listas ou experimente um círculo nacional e veja quantos deputados teria cada partido, com o método de Hondt da lei eleitoral.",
  alternates: { canonical: "/simuladores/hondt" },
};

export default function Hondt() {
  const cartao = { titulo: "Método de Hondt: a Assembleia simulada", endereco: "lusometro.pt/simuladores/hondt", ficheiro: "simulador-hondt" };
  const { eleicoes, fonte } = dadosHondt();
  if (!eleicoes.length) notFound();
  return (
    <Pagina>
      <style>{cssCores()}</style>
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
          <IconeTema tema="legislativas" tamanho={72} classe="tema-icone" />
          <h1>Simulador do método de Hondt</h1>
          <p className="tema-resumo">
            E se os votos tivessem sido outros? Parta dos resultados oficiais das legislativas, passe votos de uma lista para outra, junte
            listas ou experimente um círculo nacional, e veja quantos deputados teria cada uma.
          </p>
        </header>

        <ComPartilha simulador={cartao}><SimuladorHondt eleicoes={eleicoes} /></ComPartilha>

        <details className="sim-secao sim-metodo">
          <summary><h2 id="sim-metodo">Como se calcula</h2><SetaMetodo /></summary>
          <div className="sim-notas-texto">
            <p>
              Os 230 deputados da Assembleia da República elegem-se em 22 círculos: os 18 distritos do continente, os Açores, a Madeira,
              a Europa e Fora da Europa. Cada círculo elege um número de deputados que depende dos eleitores inscritos (os dois da
              emigração elegem dois cada um). Dentro de cada círculo, os lugares dividem-se pelo método de Hondt, como manda a lei
              eleitoral (Lei n.º 14/79, artigo 16.º):
            </p>
            <ul>
              <li>os votos de cada lista dividem-se por 1, 2, 3, 4 e assim por diante, até ao número de deputados do círculo;</li>
              <li>os quocientes ordenam-se do maior para o menor, e os deputados vão para as listas dos maiores quocientes;</li>
              <li>se o último lugar couber a quocientes iguais de listas diferentes, fica com a lista que teve menos votos.</li>
            </ul>
            <p>
              Sem mudanças, o simulador dá exatamente os deputados oficiais de cada eleição. As mudanças são só contas: passar votos de
              uma lista para outra faz-se na mesma percentagem em todos os círculos, e juntar listas soma os votos de cada uma. Os votos
              em branco e os nulos não elegem ninguém, mas contam nas percentagens, como nos resultados oficiais (sobre os votantes).
              Entram as eleições com resultados de todos os círculos, incluindo os da emigração.
            </p>
            <p className="sim-fonte">
              Fonte: <a href={fonte.pagina}>{fonte.entidade}, resultados eleitorais</a>. Ver também as{" "}
              <Link href="/eleicoes/legislativas">eleições legislativas</Link> e o <Link href="/parlamento">Parlamento</Link>.
            </p>
          </div>
        </details>

        <OutrosSimuladores atual="/simuladores/hondt" />
      </div>
    </Pagina>
  );
}
