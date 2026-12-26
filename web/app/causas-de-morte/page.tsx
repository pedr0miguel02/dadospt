import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { IconeTema } from "@/components/IconeTema";
import Link from "@/components/Ligacao";
import { Aneis } from "@/components/mortalidade/Aneis";
import { FrioCalor } from "@/components/mortalidade/FrioCalor";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { Causas } from "@/components/saude/Causas";
import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoCausas } from "@/lib/cartoes/dinheiro";
import { dadosCausas } from "@/lib/causasMorte";
import { dadosObitos } from "@/lib/obitos";
import { porAno } from "@/lib/obitosTipos";
import { dataLonga } from "@/lib/periodos";

import "@/components/graficos/graficos.css";
import "./mortalidade.css";

export const metadata: Metadata = {
  title: "Mortalidade: óbitos por dia e causas de morte em Portugal",
  description: "Os óbitos registados em cada dia desde 2014, o efeito previsto do frio e do calor e as causas de morte por idade e sexo, com dados do SNS, do INSA e do Eurostat.",
  alternates: { canonical: "/causas-de-morte" },
};

export default function Mortalidade() {
  const d = dadosCausas(), o = dadosObitos();
  if (!d || !o) notFound();
  const u = d.anos.at(-1)!, total = d.total.anos.at(-1)!.toLocaleString("pt-PT", { useGrouping: "always" });
  return (
    <Pagina>
      <div className="pagina-causas">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><Link href="/temas/saude">Saúde</Link></nav>
          <PartilharPagina cartao={cartaoCausas(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="causas-de-morte" tamanho={72} classe="tema-icone" />
          <h1>Mortalidade</h1>
          <p className="tema-resumo">Óbitos registados em cada dia, efeito previsto do frio e do calor e causas de morte por idade e sexo.</p>
        </header>
        <Aneis obitos={o.obitos} anos={porAno(o.obitos)} />
        <section className="mrt-seccao" aria-labelledby="mrt-causas">
          <TituloSeccao id="mrt-causas" fonte="Eurostat, com dados do INE">
            Causas de morte por idade, em {u}
            <Info sobre="as causas de morte"><Ler>Cada coluna é um grupo de idades e reparte os óbitos dessas idades pelas causas. Quanto mais alta a parte de uma cor, maior o peso dessa causa. Escolha uma causa na lista para ver a evolução e as doenças que inclui.</Ler>Morreram {total} residentes em Portugal em {u}. A causa é a que deu origem à cadeia de acontecimentos que levou à morte, tal como consta do certificado de óbito, segundo a Classificação Internacional de Doenças (CID‑10). As alterações na forma de classificar causam saltos em algumas séries: as demências, por exemplo, quase não eram registadas antes de 2014. «Outras causas» é o total menos os grupos mostrados.</Info>
          </TituloSeccao>
          <Causas dados={d} />
        </section>
        <FrioCalor frio={o.frio} calor={o.calor} obitos={o.obitos} hoje={o.lido.slice(0, 10)} />
        <p className="parlamento-nota nota-fim">
          Fontes: <a href={o.urls.obitos}>certificados de óbito</a> (DGS), <a href={o.urls.frio}>índice FRIESA</a> e <a href={o.urls.calor}>índice ÍCARO</a> (INSA), no Portal da Transparência do SNS, lidos a {dataLonga(o.lido.slice(0, 10))}; <a href={d.url}>causas de morte</a> (Eurostat, com dados do INE), lidas a {dataLonga(d.atualizado.slice(0, 10))}. Ver também <Link href="/temas/saude">Saúde</Link>.
        </p>
      </div>
    </Pagina>
  );
}
