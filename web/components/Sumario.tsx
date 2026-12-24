import Link from "@/components/Ligacao";

import { IconeTema } from "./IconeTema";

export interface EntradaSumario {
  href: string;
  nome: string;
  resumo: string;
  icone: string;
  /** Um número da própria página, à direita, depois da linha de pontos (como o número da página num sumário). */
  dado?: string;
}

/**
 * Um sumário, como o de um anuário estatístico: o nome de cada página, uma linha de pontos até a um número da
 * própria página (quando há) e o que lá se encontra. Em duas colunas, pela ordem dada (alfabética).
 */
export function Sumario({ itens, classe = "" }: { itens: EntradaSumario[]; classe?: string }) {
  return (
    <ol className={`sumario ${classe}`}>
      {itens.map((i) => (
        <li key={i.href}>
          <Link href={i.href} className="sumario-entrada">
            <IconeTema tema={i.icone} tamanho={44} />
            <span className="sumario-linha">
              <span className="sumario-nome">{i.nome}</span>
              {i.dado && <><span className="sumario-pontos" aria-hidden="true" /><span className="sumario-dado">{i.dado}</span></>}
            </span>
            <span className="sumario-resumo">{i.resumo}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
