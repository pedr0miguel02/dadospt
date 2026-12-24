import type { Metadata } from "next";

import { IconeTema } from "@/components/IconeTema";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { Capa } from "@/components/historias/Capas";
import { cartaoHistorias } from "@/lib/cartoes/explorar";
import { historias } from "@/lib/historias";

import "../parlamento/parlamento.css";
import "./historias.css";

export const metadata: Metadata = {
  title: "Histórias com dados",
  description: "Histórias sobre Portugal contadas com os dados oficiais: a casa, a escola, a idade, quem parte e quem chega, os ordenados, a saúde, a estrada, os incêndios e mais.",
  alternates: { canonical: "/historias" },
};

export default function Historias() {
  const lista = historias(), cartao = cartaoHistorias(lista);
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-historias">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link></nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="historias" tamanho={72} classe="tema-icone" />
          <h1>Histórias com dados</h1>
          <p className="tema-resumo">{lista.length} histórias sobre Portugal, contadas com os dados oficiais do site. Lê-se a descer, e a cada cena os números correm do primeiro ano ao último.</p>
        </header>
        <ul className="hcn-estante">
          {lista.map((h) => (
            <li key={h.slug}>
              <Link href={`/historias/${h.slug}`} className="hcn-livro" data-fundo={h.fundo}>
                <strong>{h.titulo}</strong>
                <span>{h.subtitulo}</span>
                <Capa capa={h.capa} pontos={h.miniatura} />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Pagina>
  );
}
