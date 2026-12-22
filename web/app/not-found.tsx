import type { Metadata } from "next";

import { CaixaProcura } from "@/components/CaixaProcura";
import { IconeTema } from "@/components/IconeTema";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { areas } from "@/lib/areas";

import "./nao-encontrada.css";

export const metadata: Metadata = {
  title: "Página não encontrada",
  description: "O endereço pedido não existe no Lusómetro.",
};

export default function NaoEncontrada() {
  return (
    <Pagina>
      <div className="nao-ha">
        <header>
          <h1>Esta página não existe</h1>
          <p>O endereço pode ter mudado ou estar incorreto. Procure o que queria ver ou entre por uma das áreas.</p>
          <CaixaProcura />
        </header>
        <ul>
          {areas().map((a) => {
            const itens = a.grupos.flatMap((g) => g.itens), href = a.href ?? itens[0]?.href ?? "/";
            return (
              <li key={a.id}>
                <h2><IconeTema tema={a.icone} tamanho={22} /><Link href={href}>{a.nome}</Link></h2>
                <p>{itens.filter((i) => i.href !== href).slice(0, 4).map((i) => <Link key={i.href} href={i.href}>{i.nome}</Link>)}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </Pagina>
  );
}
