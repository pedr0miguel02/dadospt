import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { Glossario, type TermoPronto } from "@/components/Glossario";
import { Pagina } from "@/components/Pagina";
import { paginas } from "@/lib/dados";
import { TERMOS } from "@/lib/glossario";
import { URL_SITE } from "@/lib/site";
import { semJuntor } from "@/lib/texto";

import { cartaoGlossario } from "@/lib/cartoes/explorar";
import { PartilharPagina } from "@/components/PartilharPagina";
export const metadata: Metadata = {
  title: "Glossário",
  description:
    "O que querem dizer os termos usados nos indicadores: variação homóloga, pontos percentuais, valores provisórios, PIB, inflação, Euribor, risco de pobreza e outros.",
  alternates: { canonical: "/glossario" },
};

export default function PaginaGlossario() {
  const cartao = cartaoGlossario(TERMOS);
  const nomes = new Map(paginas().map((p) => [p.slug, p.ficheiro.nome]));
  const porId = new Map(TERMOS.map((x) => [x.id, x]));
  const termos: TermoPronto[] = TERMOS.map((x) => ({
    id: x.id,
    termo: x.termo,
    area: x.area,
    texto: x.texto,
    tambem: x.tambem ?? [],
    ver: (x.ver ?? []).flatMap((id) => {
      const v = porId.get(id);
      return v ? [{ id, termo: v.termo }] : [];
    }),
    indicadores: (x.indicadores ?? []).flatMap((slug) => {
      const nome = nomes.get(slug);
      return nome ? [{ slug, nome }] : [];
    }),
    diagrama: x.diagrama ?? null,
  }));

  const dados = {
    "@context": "https://schema.org",
    "@type": "DefinedTermSet",
    name: "Glossário do Lusómetro",
    url: `${URL_SITE}/glossario`,
    hasDefinedTerm: TERMOS.map((x) => ({
      "@type": "DefinedTerm",
      name: x.termo,
      description: semJuntor(x.texto),
      url: `${URL_SITE}/glossario#${x.id}`,
    })),
  };

  return (
    <Pagina>
      <div className="pagina-glossario">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dados).replace(/</g, "\\u003c") }} />
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="glossario" tamanho={72} classe="tema-icone" />
          <h1>Glossário</h1>
          <p className="tema-resumo">
            {TERMOS.length} termos que aparecem nos indicadores, explicados em linguagem simples: da forma de ler os números à
            economia, ao emprego, às finanças públicas, à saúde e ao ambiente. Cada termo leva aos indicadores do site em que se aplica.
          </p>
        </header>

        <Glossario termos={termos} />

        <p className="glossario-fim">
          As perguntas mais comuns sobre os números e o site têm resposta nas <Link href="/faq">FAQs</Link>, e a forma como os
          dados são recolhidos e tratados está em <Link href="/fontes">Fontes e metodologia</Link>.
        </p>
      </div>
    </Pagina>
  );
}
