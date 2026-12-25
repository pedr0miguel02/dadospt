import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Eletricidade } from "@/components/eletricidade/Eletricidade";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoEletricidade } from "@/lib/cartoes/dinheiro";
import { analiseEletricidade, dadosEletricidade } from "@/lib/eletricidade";
import { PAISES_UE } from "@/lib/paisesUE";
import { dataLonga } from "@/lib/periodos";

import "@/components/graficos/graficos.css";
import "./eletricidade.css";

export const metadata: Metadata = {
  title: "Eletricidade: de onde vem, mês a mês",
  description: "A eletricidade produzida em Portugal com água, vento, sol, gás e as outras fontes, mês a mês desde 2017, as importações e exportações e a comparação com os outros países da União Europeia.",
  alternates: { canonical: "/eletricidade" },
};

export default function PaginaEletricidade() {
  const d = dadosEletricidade();
  if (!d) notFound();
  const nomes = Object.fromEntries(PAISES_UE.map((p) => [p.codigo, p.nome]));
  return (
    <Pagina>
      <div className="pagina-eletricidade">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link></nav>
          <PartilharPagina cartao={cartaoEletricidade(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="eletricidade" tamanho={72} classe="tema-icone" />
          <h1>De onde vem a eletricidade</h1>
          <p className="tema-resumo">
            A água, o vento, o sol e o gás de cada ano e de cada mês desde {d.meses[0].slice(0, 4)}, e o que se compra e vende lá fora.
            <Info sobre="estes valores">
              É a produção líquida: o que as centrais entregam depois de descontado o que elas próprias gastam. A água inclui a que foi bombeada para voltar a passar nas turbinas.
              A percentagem é sobre a eletricidade produzida em Portugal, sem a importada. Os valores de um ano juntam os meses já publicados. Os últimos meses podem ser revistos. Começa em 2017 porque antes a tabela do Eurostat não tem todas as fontes por mês.
            </Info>
          </p>
        </header>
        <Eletricidade
          dados={d} nomes={nomes}
          frases={(
            <section aria-labelledby="elt-frases">
              <TituloSeccao id="elt-frases">O que os números dizem</TituloSeccao>
              <Analise itens={analiseEletricidade(d, nomes)} />
            </section>
          )}
        />
        <p className="parlamento-nota nota-fim">
          Fonte: Eurostat, <a href={d.urls.nrg_cb_pem}>produção por fonte</a> e <a href={d.urls.nrg_cb_em}>importações, exportações e consumo</a>. Lido a {dataLonga(d.atualizado.slice(0, 10))}. As barragens estão em{" "}
          <Link href="/albufeiras">Albufeiras</Link>, o preço médio da luz em <Link href="/temas/energia-e-ambiente">Energia e ambiente</Link> e a conta de cada casa em <Link href="/simuladores/conta-da-luz">Conta da luz</Link>.
        </p>
      </div>
    </Pagina>
  );
}
