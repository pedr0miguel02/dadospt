import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Passagem } from "@/components/contratos/passagem/Passagem";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoPassagem } from "@/lib/cartoes/politica";
import { analisePassagem, dadosPassagem } from "@/lib/passagem";
import type { VistaPassagem } from "@/lib/passagemTipos";
import type { DadosNatal } from "@/lib/natal";
import { dataLonga } from "@/lib/periodos";
import { concelhos } from "@/lib/territorio";

import "../../parlamento/parlamento.css";
import "../contratos.css";
import "./passagem.css";

export const metadata: Metadata = {
  title: "Quanto custa a passagem de ano: fogo de artifício e concertos nos contratos públicos",
  description: "O que o Estado e as autarquias contratam para a noite de 31 de dezembro desde 2012: fogo de artifício, concertos, palcos e segurança, em cada concelho, com a entidade, a empresa, o valor e a ligação a cada contrato.",
  alternates: { canonical: "/contratos/passagem-de-ano" },
};

export default async function ContratosPassagem() {
  const d = await dadosPassagem();
  if (!d || !d.so.n) notFound();
  const lista = await concelhos(), cartao = await cartaoPassagem(), u = d.epocas.length - 1, vista = (x: DadosNatal): VistaPassagem => ({ totais: x.totais, inicial: x.pais.epocas[d.epocas[u]], desde: x.pais.desde, dias: x.dias, comDia: x.comDia });
  const nomes = lista.filter((c) => d.tudo.porConcelho[c.codigo]).map((c) => [c.codigo, c.nome] as [string, string]).sort((a, b) => a[1].localeCompare(b[1], "pt"));
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-contratos pagina-passagem">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/contratos">Contratos públicos</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <h1>Quanto custa a meia-noite</h1>
          <p className="tema-resumo">O fogo de artifício, os concertos, os palcos e a segurança: o que o Estado e as autarquias contratam para a passagem de ano, desde 2012.</p>
          <p className="parlamento-nota">Contratos publicados no Portal BASE até {dataLonga(d.ate)}. Valores sem IVA. As luzes, as festas e os cabazes estão em <Link href="/contratos/natal">Quanto custa o Natal</Link>.</p>
        </header>

        <Passagem epocas={d.epocas} vistas={{ so: vista(d.so), tudo: vista(d.tudo) }} nomes={nomes} ate={d.ate} />

        <section className="parlamento-seccao" aria-labelledby="psg-analise">
          <TituloSeccao id="psg-analise">Em resumo<Info sobre="esta análise">Frases escritas automaticamente a partir dos registos do BASE, com regras fixas.</Info></TituloSeccao>
          <Analise itens={await analisePassagem(d)} />
          <p className="parlamento-nota">Fonte: IMPIC, Portal BASE.</p>
        </section>

        <p className="parlamento-fonte">
          <span>
            Fonte: <a href={d.url} rel="noopener">IMPIC, contratos públicos do Portal BASE, em dados.gov.pt</a>. Entram os contratos que falam da passagem de ano, do réveillon, da festa de fim de ano ou do Ano Novo no objeto,
            sem as campanhas de segurança rodoviária, as viagens e as corridas. Os que juntam o Natal também estão na página do Natal: os dois totais não se somam. As compras mais pequenas, por ajuste direto simplificado, não têm de ser publicadas. Cada linha abre o contrato no BASE.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
