import type { Metadata } from "next";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { EncontrarConcelhos } from "@/components/concelho/EncontrarConcelhos";

import "./encontrar.css";

import { cartaoEncontrar } from "@/lib/cartoes/territorio";
import { concelhos as todosOsConcelhos } from "@/lib/territorio";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Encontrar concelhos",
  description: "Escolha o que conta para si (rendas, salários, médicos, escolas, segurança…) e veja os concelhos que ficam entre os melhores em tudo, com os dados do INE.",
  alternates: { canonical: "/concelhos/encontrar" },
};

export default async function Encontrar() {
  const cartao = cartaoEncontrar(await todosOsConcelhos());
  return (
    <Pagina>
      <div className="pagina-tema pagina-encontrar">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/concelhos">Concelhos</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="encontrar" tamanho={56} classe="tema-icone" />
          <h1>Encontrar concelhos</h1>
          <p className="tema-resumo">
            Escolha o que conta para si e veja os concelhos que ficam entre os melhores em tudo. Não há notas nem pesos: só o lugar de
            cada concelho nos valores que o INE publica.
          </p>
        </header>
        <EncontrarConcelhos />
      </div>
    </Pagina>
  );
}
