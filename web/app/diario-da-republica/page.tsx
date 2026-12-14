import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { DiarioRepublica } from "@/components/diario/DiarioRepublica";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { dadosDR, grupoDe, GRUPOS_DR } from "@/lib/diarioRepublica";
import { dataHora } from "@/lib/periodos";

import "./diario.css";

import { cartaoDiario } from "@/lib/cartoes/dia";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "As leis da semana",
  description: "As leis, os decretos-leis, as portarias e as resoluções publicados na 1.ª série do Diário da República nos últimos dias, com o sumário oficial de cada um.",
  alternates: { canonical: "/diario-da-republica" },
};

export default function PaginaDR() {
  const cartao = cartaoDiario();
  const d = dadosDR();
  if (!d) notFound();
  const atos = d.atos.map((a) => ({ ...a, grupo: grupoDe(a.tipo) }));
  const grupos = GRUPOS_DR.map((g) => ({ id: g.id, nome: g.nome, n: atos.filter((a) => a.grupo === g.id).length }));
  const outros = atos.filter((a) => a.grupo === "outros").length;
  if (outros) grupos.push({ id: "outros", nome: "Outros", n: outros });
  const dias = new Set(atos.map((a) => a.data)).size;
  return (
    <Pagina>
      <div className="pagina-tema pagina-dr">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/parlamento">Parlamento</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="parlamento" tamanho={56} classe="tema-icone" />
          <h1>As leis da semana</h1>
          <p className="tema-resumo">
            O que saiu na 1.ª série do Diário da República: leis, decretos-leis, portarias, resoluções e decretos do Presidente da
            República, com o sumário oficial de cada um e a ligação para o texto completo.
          </p>
          <p className="dr-nota">
            {atos.length} atos de {dias} {dias === 1 ? "dia" : "dias"} de publicação, verificados a {dataHora(d.atualizado)}.
            <Info sobre="os atos">
              A 1.ª série do Diário da República publica os atos com força de lei e os de interesse geral. O sumário é o do próprio
              Diário da República; o texto que conta é o do ato, na ligação de cada um. Ficam os atos dos últimos 60 dias.
            </Info>
          </p>
        </header>
        <DiarioRepublica atos={atos} grupos={grupos} />
        <p className="dr-fonte">
          Fonte: <a href={d.url} rel="noopener">{d.fonte}</a>. Os sumários são os oficiais, publicados com cada ato. Ver também a{" "}
          <Link href="/parlamento/agenda">agenda do Parlamento</Link> e as <Link href="/parlamento">votações</Link>.
        </p>
      </div>
    </Pagina>
  );
}
