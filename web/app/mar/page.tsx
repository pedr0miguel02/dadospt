import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Banca } from "@/components/mar/Banca";
import { Cardume } from "@/components/mar/Cardume";
import { Frota } from "@/components/mar/Frota";
import { Fundo } from "@/components/mar/Fundo";
import { Mergulho } from "@/components/mar/Mergulho";
import { Orcas } from "@/components/mar/Orcas";
import { Portos } from "@/components/mar/Portos";
import { Zonas } from "@/components/mar/Zonas";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoMar } from "@/lib/cartoes/terra";
import { analiseMar, dadosMar, orcas, pesca } from "@/lib/marDados";

import "@/app/historias/historias.css";
import "../parlamento/parlamento.css";
import "./mar.css";

export const metadata: Metadata = {
  title: "Mar português: zona económica exclusiva, fundo do mar e pesca",
  description: "Mapa do fundo do mar português, ponto mais profundo, espécies desembarcadas nos portos, preço do peixe na lota, zonas de pesca e avistamentos de orcas.",
  alternates: { canonical: "/mar" },
};
/** Lugares do fundo do mar para o mergulho, com a profundidade do modelo no ponto mais alto. */
const MARCOS = ["Banco D. João de Castro", "Menez Gwen", "Lucky Strike", "Montanha Tore", "Falha da Glória", "Planície Abissal do Tejo"];

export default function PaginaMar() {
  const m = dadosMar(), p = pesca(), o = orcas();
  if (!m || !p) notFound();
  const marcos = MARCOS.flatMap((n) => { const x = m.nomes.find((y) => y[0] === n); return x?.[5] != null ? [[n, x[5]] as [string, number]] : []; }).sort((a, b) => a[1] - b[1]);
  return (
    <Pagina>
      <div className="pagina-mar">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/agricultura-e-pescas">Agricultura e pescas</Link></nav>
          <PartilharPagina cartao={cartaoMar(p.especies, p.anosEsp)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="oceano" tamanho={72} classe="tema-icone" />
          <h1>Mar português</h1>
          <p className="tema-resumo">Fundo do mar, zona económica exclusiva, pesca, portos e avistamentos de orcas. <Info sobre="estes dados">O fundo do mar é o do Instituto Hidrográfico e os limites são os da Direção-Geral de Recursos Naturais, Segurança e Serviços Marítimos. Os dados da pesca são do INE e do Eurostat e são atualizados uma vez por ano. Os avisos de orcas são atualizados todos os dias.</Info>
          </p>
        </header>
        <Fundo d={m} />
        <Mergulho d={m} marcos={marcos} />
        <Cardume anos={p.anosEsp} especies={p.especies} totais={p.anosEsp.map((a) => { const i = p.anos.indexOf(a); return p.total.continente[i] + p.total.acores[i] + p.total.madeira[i]; })} />
        <Banca anos={p.anosEsp} especies={p.especies} />
        <Portos portos={p.portos} anos={p.anosPortos} especies={p.especies} portugal={m.portugal} />
        <Zonas zonas={p.zonas} anos={p.anosZonas} globo={m.globo} />
        <Frota anos={p.anos} total={p.total} barcos={p.barcos} anosBarcos={p.anosBarcos} pescadores={p.pescadores} aqua={p.aqua} />
        {o && <Orcas lista={o.lista} portugal={m.portugal} outros={m.outros} />}
        <section aria-labelledby="oce-frases"><TituloSeccao id="oce-frases" fonte="INE, Eurostat, DGRM e Instituto Hidrográfico">Principais resultados</TituloSeccao><Analise itens={analiseMar(m, p)} /></section>
        <p className="parlamento-nota nota-fim">
          Fontes: <a href="https://www.hidrografico.pt">Instituto Hidrográfico</a>, modelo batimétrico da zona económica exclusiva, nomes do relevo submarino e avisos à navegação; <a href="https://www.dgrm.pt">Direção-Geral de Recursos Naturais, Segurança e Serviços Marítimos</a>, limites das zonas marítimas e proposta de extensão da plataforma continental; <a href="https://www.ine.pt">INE</a>, estatísticas da pesca; <a href="https://ec.europa.eu/eurostat">Eurostat</a>, capturas por zona de pesca; Governo de Portugal, Estratégia Nacional para o Mar 2021-2030. As ondas e a temperatura da água de hoje estão na <Link href="/meteorologia/mar">meteorologia</Link>, e a água das <Link href="/praias">praias</Link> na respetiva página.
        </p>
      </div>
    </Pagina>
  );
}
