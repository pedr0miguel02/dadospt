import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";
import { MENU_SIMULADORES } from "@/components/Moldura";

const TODOS = MENU_SIMULADORES;

/** Ligações para os outros simuladores, no fim de cada um. */
export function OutrosSimuladores({ atual }: { atual: string }) {
  return (
    <nav className="sim-secao" aria-labelledby="sim-outros">
      <h2 id="sim-outros">Outros simuladores</h2>
      <div className="sim-outros">
        {TODOS.filter((s) => s.href !== atual).map((s) => (
          <Link key={s.href} href={s.href}>
            <IconeTema tema={s.icone} tamanho={22} />
            {s.nome}
          </Link>
        ))}
      </div>
    </nav>
  );
}
