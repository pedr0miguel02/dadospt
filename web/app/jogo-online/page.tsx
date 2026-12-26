import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import { Jogo } from "@/components/jogo/Jogo";
import { Mesa } from "@/components/jogo/Mesa";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoJogo } from "@/lib/cartoes/pais";
import { anoDoJogo, nomeT } from "@/lib/jogo";
import { analiseJogo, dadosJogo } from "@/lib/jogoDados";

import "../parlamento/parlamento.css";
import "./jogo.css";

export const metadata: Metadata = {
  title: "Jogo online em Portugal: apostas, perdas e imposto",
  description: "Jogo e apostas online autorizados em Portugal: valor apostado, perdas dos jogadores, receita das casas de jogo, imposto, contas abertas e contas autoexcluídas.",
  alternates: { canonical: "/jogo-online" },
};

export default function PaginaJogo() {
  const d = dadosJogo();
  if (!d) notFound();
  const a = anoDoJogo(d), u = d.trimestres.length - 1;
  return (
    <Pagina>
      <div className="pagina-jogo">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/economia">Economia</Link></nav>
          <PartilharPagina cartao={cartaoJogo(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="jogo-online" tamanho={72} classe="tema-icone" />
          <h1>Jogo online</h1>
          <p className="tema-resumo">Valor apostado nas plataformas autorizadas em Portugal, perdas dos jogadores, receita das casas de jogo e imposto, até ao {nomeT(d.trimestres[u])}. <Info sobre="estes números">São os relatórios trimestrais do regulador, o Serviço de Regulação e Inspeção de Jogos. Incluem apenas o jogo online autorizado. Não estão incluídos os casinos e bingos físicos, os jogos da Santa Casa e as plataformas ilegais, para as quais não existem dados.</Info>
          </p>
        </header>
        <Mesa ano={a.ano} partes={a.partes} imposto={a.imposto} />
        <Jogo d={d} partes={a.partes} />
        <section className="jog-seccao" aria-labelledby="jog-frases"><TituloSeccao id="jog-frases" fonte="SRIJ, Turismo de Portugal">Principais resultados</TituloSeccao><Analise itens={analiseJogo(d)} /></section>
        <p className="parlamento-nota nota-fim">
          Fonte: relatórios da atividade do jogo online do <a href={d.url}>Serviço de Regulação e Inspeção de Jogos</a>, do Turismo de Portugal, do <a href={d.relatorios[0]}>{nomeT(d.trimestres[0])}</a> ao <a href={d.relatorios[u]}>{nomeT(d.trimestres[u])}</a>. Só se pode jogar a partir dos 18 anos.
        </p>
      </div>
    </Pagina>
  );
}
