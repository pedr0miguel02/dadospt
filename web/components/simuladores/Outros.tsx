import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";

const TODOS = [
  { href: "/simuladores/salario-liquido", nome: "Salário líquido", icone: "salario" },
  { href: "/simuladores/credito-habitacao", nome: "Crédito à habitação", icone: "credito" },
  { href: "/simuladores/inflacao", nome: "Poder de compra", icone: "inflacao" },
  { href: "/simuladores/onde-fico", nome: "Onde fico eu?", icone: "decis" },
  { href: "/simuladores/dias-para-o-estado", nome: "Dias para o Estado", icone: "dia-fiscal" },
  { href: "/simuladores/investimento", nome: "Investimento", icone: "investimento" },
  { href: "/simuladores/irs", nome: "IRS", icone: "irs" },
  { href: "/simuladores/imi", nome: "IMI", icone: "imi" },
  { href: "/simuladores/iuc", nome: "IUC", icone: "iuc" },
  { href: "/simuladores/escudos", nome: "Escudos e euros", icone: "escudos" },
];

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
