/** As páginas de uma área, por grupos: o nome do grupo à esquerda e as páginas à direita, com o que cada uma responde. */
import { IconeTema } from "@/components/IconeTema";
import Link from "@/components/Ligacao";
import type { GrupoArea } from "@/lib/areasTipos";

import "./navegacao.css";

export function IndiceGrupos({ grupos, exemplos = {} }: {
  grupos: GrupoArea[];
  /** Um número vivo por página (ex.: o líquido de um salário médio), no lugar do resumo. */
  exemplos?: Record<string, { valor: string; texto: string } | undefined>;
}) {
  return (
    <div className="igr">
      {grupos.map((g) => (
        <section key={g.titulo} aria-labelledby={`g-${g.titulo.replace(/\W+/g, "-")}`}>
          <h2 id={`g-${g.titulo.replace(/\W+/g, "-")}`}>{g.titulo}</h2>
          <ul>
            {g.itens.map((i) => {
              const e = exemplos[i.href];
              return (
                <li key={i.href}>
                  <Link href={i.href}>
                    <IconeTema tema={i.icone} tamanho={28} />
                    <span className="igr-nome">{i.nome}</span>
                    <span className="igr-resumo">{i.resumo}</span>
                    {e && <span className="igr-exemplo"><b>{e.valor}</b> {e.texto}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
