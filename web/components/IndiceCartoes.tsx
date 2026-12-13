import Link from "@/components/Ligacao";

import { IconeTema } from "./IconeTema";
import type { ItemMenu } from "./MenuTemas";

/** As páginas de uma parte do site (simuladores, política), em cartões com o pictograma e o resumo. */
export function IndiceCartoes({ itens }: { itens: ItemMenu[] }) {
  return (
    <ul className="indice-cartoes">
      {itens.map((i) => (
        <li key={i.href}>
          <Link href={i.href} className="indice-cartao">
            <IconeTema tema={i.icone} tamanho={28} />
            <span className="indice-cartao-nome">{i.nome}</span>
            <span className="indice-cartao-resumo">{i.resumo}</span>
            {i.total ? <span className="indice-cartao-total">{i.total} eleições</span> : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}
