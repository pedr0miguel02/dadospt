import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { Pagina } from "@/components/Pagina";
import { Perguntas } from "@/components/Perguntas";
import { FAQ, textoDaResposta } from "@/lib/faq";
import { CONTACTO } from "@/lib/site";

import { cartaoFaq } from "@/lib/cartoes/explorar";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "FAQs",
  description:
    "Respostas às perguntas mais comuns sobre os indicadores do Lusómetro: diferenças face às notícias, revisões, leitura dos gráficos, comparações europeias, atualização e reutilização dos dados.",
  alternates: { canonical: "/faq" },
};

export default function Faq() {
  const cartao = cartaoFaq();
  const total = FAQ.reduce((s, c) => s + c.perguntas.length, 0);
  const dados = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.flatMap((c) =>
      c.perguntas.map((p) => ({
        "@type": "Question",
        name: p.pergunta,
        acceptedAnswer: { "@type": "Answer", text: textoDaResposta(p.resposta) },
      })),
    ),
  };

  return (
    <Pagina>
      <div className="pagina-faq">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dados).replace(/</g, "\\u003c") }} />
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="faq" tamanho={72} classe="tema-icone" />
          <h1>FAQs</h1>
          <p className="tema-resumo">
            {total} respostas às perguntas mais comuns sobre os números, os gráficos, as comparações europeias e o próprio site.
          </p>
        </header>

        <Perguntas categorias={FAQ} />

        <section className="fecho-escuro faq-fecho" aria-labelledby="faq-fecho-titulo">
          <div>
            <h2 id="faq-fecho-titulo">Não encontrou a resposta?</h2>
            <p>
              Os termos técnicos estão explicados no <Link href="/glossario">glossário</Link>, e a forma como os dados são
              recolhidos e tratados está em <Link href="/fontes">Fontes e metodologia</Link>. Para qualquer outra questão, use o
              endereço de contacto do site.
            </p>
          </div>
          <div className="fecho-escuro-acoes">
            <a href={`mailto:${CONTACTO}`} className="fecho-escuro-email">{CONTACTO}</a>
          </div>
        </section>
      </div>
    </Pagina>
  );
}
