import { deLugar } from "@/lib/lugares";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { Bolhas } from "@/components/seguranca/Bolhas";
import { EmCem } from "@/components/seguranca/EmCem";
import { MapasSeguranca } from "@/components/seguranca/MapasSeguranca";
import { SegurancaConcelho, type ConcelhoSS } from "@/components/seguranca/SegurancaConcelho";
import { dadosSeguranca, emCemSeguranca, prestacoesSeguranca } from "@/lib/segurancaSocial";
import { concelhos as listaConcelhos, DISTRITOS } from "@/lib/territorio";

import "@/app/historias/historias.css";
import "./seguranca.css";

import { cartaoSeguranca } from "@/lib/cartoes/territorio";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
export const metadata: Metadata = {
  title: "Segurança Social em cada concelho",
  description: "Rendimento social de inserção, pensão média, subsídio de desemprego, subsídio de doença, abono de família e licenças parentais em cada um dos 308 concelhos. Dados do INE.",
  alternates: { canonical: "/seguranca-social" },
};

const REGIOES: Record<string, string> = { "20": "Região Autónoma dos Açores", "30": "Região Autónoma da Madeira" };

export default async function SegurancaSocial() {
  const indicadores = dadosSeguranca();
  if (!indicadores.length) notFound();
  const todos = await listaConcelhos();
  const cartao = cartaoSeguranca(new Map(todos.map((c) => [c.codigo, c.nome])));
  const concelhos: ConcelhoSS[] = todos.map((c) => ({
    codigo: c.codigo, nome: c.nome, slug: c.slug,
    distrito: REGIOES[c.distrito] ?? `Distrito ${deLugar(DISTRITOS.find((d) => d.codigo === c.distrito)?.nome ?? "")}`,
  }));
  const taxas = indicadores.filter((i) => i.taxa);
  const ano = indicadores.map((i) => i.periodo).sort().at(-1);
  return (
    <Pagina>
      <div className="pagina-tema pagina-seguranca">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/temas/protecao-social">Proteção social</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="protecao-social" tamanho={72} classe="tema-icone" />
          <h1>Segurança Social</h1>
          <p className="tema-resumo">Beneficiários e valores das pensões, dos subsídios, do abono de família e das licenças parentais pagos pela Segurança Social em cada concelho.</p>
          <p className="ss-nota">Dados de {ano} do INE, com os registos do Instituto de Informática da Segurança Social.</p>
        </header>

        <section aria-labelledby="ss-quem"><Bolhas {...prestacoesSeguranca()} /></section>
        <p className="ss-quem-nota">A área de cada círculo é o número de pessoas que receberam a prestação nesse ano. Uma pessoa pode receber mais do que uma prestação, por isso os valores não devem ser somados.</p>

        <section aria-label="Indicadores por cada cem" className="ss-seccao"><EmCem dados={emCemSeguranca()} /></section>

        <SegurancaConcelho indicadores={indicadores} concelhos={concelhos} />

        <section aria-labelledby="ss-mapas" className="ss-seccao">
          <TituloSeccao id="ss-mapas">
            Mapas por concelho
            <Info sobre="os mapas"><Ler>Quanto mais escuro o concelho, maior o valor. No gráfico ao lado, cada ponto é um concelho, do valor mais baixo, à esquerda, ao mais alto, à direita. O gráfico de baixo mostra o número de concelhos em cada intervalo de valores.</Ler>Inclui apenas as taxas e os valores médios, comparáveis entre concelhos de dimensões diferentes. Os números de beneficiários estão nas páginas de cada indicador.</Info>
          </TituloSeccao>
          <MapasSeguranca opcoes={taxas.map((i) => ({ id: i.id, curto: i.curto, nome: i.nome }))} />
        </section>

        <p className="ss-fonte">
          Fonte: Instituto Nacional de Estatística, com os dados do Instituto de Informática da Segurança Social, por concelho de residência
          das pessoas abrangidas. As fontes e as notas de cada indicador estão na sua página.
        </p>
      </div>
    </Pagina>
  );
}
