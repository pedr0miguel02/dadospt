import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Concentracao } from "@/components/dinheiro/Concentracao";
import { BlocosBeneficios } from "@/components/dinheiro/BlocosBeneficios";
import { ProcurarNome } from "@/components/dinheiro/ProcurarNome";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoBeneficios } from "@/lib/cartoes/dinheiro";
import { dadosBeneficios } from "@/lib/dinheiroPublico";
import { euros, porExtenso } from "@/lib/euros";
import { dataLonga } from "@/lib/periodos";

import "@/components/graficos/graficos.css";
import "@/components/dinheiro/dinheiro.css";

export const metadata: Metadata = {
  title: "Benefícios fiscais das empresas e de outras entidades",
  description: "Imposto que empresas, associações e entidades públicas deixam de pagar em cada ano, por tipo de benefício, e entidades com os valores mais altos, segundo a Autoridade Tributária.",
  alternates: { canonical: "/beneficios-fiscais" },
};

export default function BeneficiosFiscais() {
  const d = dadosBeneficios();
  if (!d) notFound();
  return (
    <Pagina>
      <div className="pagina-beneficios">
        <div>
          <div className="caminho-linha">
            <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link></nav>
            <PartilharPagina cartao={cartaoBeneficios(d)} />
          </div>
          <header className="tema-cabeca">
            <IconeTema tema="beneficios-fiscais" tamanho={72} classe="tema-icone" />
            <h1>Benefícios fiscais</h1>
            <p className="tema-resumo">
              Em {d.ano}, {d.n.toLocaleString("pt-PT", { useGrouping: "always" })} empresas, associações e outras entidades deixaram de pagar {porExtenso(euros(d.total))} de imposto.
              <Info sobre="estes valores">
                A Autoridade Tributária publica todos os anos o benefício de cada pessoa coletiva em cada imposto. A lista não inclui pessoas singulares. Os benefícios por tipo constam de um segundo quadro da mesma publicação; no IRC, os totais dos dois quadros diferem ligeiramente.
              </Info>
            </p>
          </header>
        </div>
        <section aria-labelledby="bnf-blocos">
          <TituloSeccao id="bnf-blocos" ler={<>Cada cor é um imposto e cada retângulo é um tipo de benefício. A área é o valor de imposto não cobrado.</>}>Benefícios por imposto e tipo</TituloSeccao>
          <BlocosBeneficios dados={d} />
        </section>
        <section aria-labelledby="bnf-conc">
          <TituloSeccao id="bnf-conc" ler={<>Os cem quadrados representam o valor total. As cores distinguem as entidades com os valores mais altos das restantes: quanto mais quadrados ocupam poucas entidades, maior a concentração.</>}>Concentração dos benefícios</TituloSeccao>
          <Concentracao partes={d.concentracao} total={d.n} frase="As 100 maiores beneficiárias representam {p} do valor." />
        </section>
        <section aria-labelledby="bnf-procura">
          <TituloSeccao id="bnf-procura" ler={<>Cada barra é uma entidade e o comprimento é o imposto que deixou de pagar nesse ano.</>}>Entidades com os maiores benefícios</TituloSeccao>
          <ProcurarNome ficheiro="beneficios-lista.json" exemplo="Nome da empresa ou associação" unidade={["imposto", "impostos"]} nomes={d.nomes} principal="O maior" />
        </section>
        <p className="parlamento-nota nota-fim">Fonte: Autoridade Tributária e Aduaneira, <a href={d.pagina}>benefícios fiscais das pessoas coletivas</a>. Lido a {dataLonga(d.atualizado.slice(0, 10))}. Os valores entregues pelo Estado estão nos <Link href="/apoios-publicos">apoios públicos</Link>.</p>
      </div>
    </Pagina>
  );
}
