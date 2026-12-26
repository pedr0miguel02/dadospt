import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { IconeTema } from "@/components/IconeTema";
import Link from "@/components/Ligacao";
import { Caixa } from "@/components/pagamentos/Caixa";
import { CartoesAtivos, CartoesPorNota, Evolucao, MesesDoAno } from "@/components/pagamentos/Pagamentos";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoPagamentos } from "@/lib/cartoes/pais";
import { analisePagamentos, dadosPagamentos } from "@/lib/pagamentosDados";
import { nomeMes } from "@/lib/pagamentos";
import { dataLonga } from "@/lib/periodos";

import "../parlamento/parlamento.css";
import "./pagamentos.css";

export const metadata: Metadata = {
  title: "Meios de pagamento: cartões, levantamentos e transferências",
  description: "Compras com cartão, levantamentos em numerário, transferências e débitos diretos em Portugal, por mês desde 2000, com dados do Banco de Portugal.",
  alternates: { canonical: "/meios-de-pagamento" },
};

export default function PaginaPagamentos() {
  const d = dadosPagamentos();
  if (!d) notFound();
  const fonte = "Banco de Portugal, BPstat";
  return (
    <Pagina>
      <div className="pagina-pagamentos">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/banca-e-credito">Banca e crédito</Link></nav>
          <PartilharPagina cartao={cartaoPagamentos(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="meios-de-pagamento" tamanho={72} classe="tema-icone" />
          <h1>Meios de pagamento</h1>
          <p className="tema-resumo">Compras com cartão, levantamentos em numerário, transferências e débitos diretos em Portugal, até {nomeMes(d.meses.at(-1)!)}.</p>
        </header>
        <Caixa d={d} fonte={fonte} />
        <CartoesPorNota d={d} fonte={fonte} />
        <Evolucao d={d} fonte={fonte} />
        <MesesDoAno d={d} fonte={fonte} />
        <CartoesAtivos d={d} fonte={fonte} />
        <section className="mpg-seccao" aria-labelledby="mpg-frases"><TituloSeccao id="mpg-frases" fonte={fonte}>Principais resultados</TituloSeccao><Analise itens={analisePagamentos(d)} /></section>
        <p className="parlamento-nota nota-fim">Fonte: Banco de Portugal, <a href={d.url}>BPstat, sistemas e instrumentos de pagamento</a>, lido a {dataLonga(d.lido.slice(0, 10))}.</p>
      </div>
    </Pagina>
  );
}
