import Link from "@/components/Ligacao";

import { serieMinima, type Resumo } from "@/lib/dados";

import { NumerosVivos } from "./NumerosVivos";
import { Sparkline } from "./Sparkline";

/**
 * Uma linha por indicador: nome, valor, variação e a evolução dos últimos 10 anos.
 * Com `morfar`, o número voa para o topo da página do indicador quando se carrega
 * (só onde cada indicador aparece uma vez na página). Com `europa`, assinala os
 * indicadores que também têm comparação europeia.
 */
export function ListaResumos({ itens, morfar = false, europa }: { itens: Resumo[]; morfar?: boolean; europa?: string[] }) {
  const eur = new Set(europa ?? []);
  return (
    <ul className="lista-resumos">
      {itens.map((r) => {
        return (
          <li key={r.slug}>
            <Link href={`/indicadores/${r.slug}`} className="resumo">
              <span className="resumo-nome">
                {r.nome}
                {eur.has(r.slug) && (
                  <span className="resumo-marcas">
                    <span className="marca-extra">UE</span>
                  </span>
                )}
              </span>
              <NumerosVivos
                tipo="resumo"
                slug={r.slug}
                serie={serieMinima(r.serie)}
                ultimo={r.ultimo}
                variacao={r.variacao}
                morfar={morfar}
                linha={<Sparkline serie={r.serie} largura={300} altura={46} classe="resumo-linha" />}
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
