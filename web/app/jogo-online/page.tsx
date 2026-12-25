import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { IconeTema } from "@/components/IconeTema";
import { Info } from "@/components/Info";
import { Jogo } from "@/components/jogo/Jogo";
import { Roda } from "@/components/jogo/Roda";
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
  title: "Jogo online: quanto se aposta, quanto volta e quanto fica",
  description: "O jogo e as apostas online autorizados em Portugal: de cada 100 euros apostados, quantos ficam, a receita e o imposto por trimestre, as contas abertas e as autoexcluídas.",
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
          <p className="tema-resumo">
            Quanto se aposta nos sítios autorizados em Portugal, quanto volta em prémios e quanto fica, até ao {nomeT(d.trimestres[u])}.
            <Info sobre="estes números">São os relatórios trimestrais do regulador, o Serviço de Regulação e Inspeção de Jogos. Só entra o jogo online autorizado: ficam de fora os casinos e os bingos com porta para a rua, os jogos da Santa Casa e os sítios ilegais, de que não há contas.</Info>
          </p>
        </header>
        <Roda ano={a.ano} partes={a.partes} imposto={a.imposto} />
        <Jogo d={d} partes={a.partes} />
        <section className="jog-seccao" aria-labelledby="jog-frases"><TituloSeccao id="jog-frases" fonte="SRIJ, Turismo de Portugal">O que os números mostram</TituloSeccao><Analise itens={analiseJogo(d)} /></section>
        <p className="parlamento-nota nota-fim">
          Fonte: relatórios da atividade do jogo online do <a href={d.url}>Serviço de Regulação e Inspeção de Jogos</a>, do Turismo de Portugal, do <a href={d.relatorios[0]}>{nomeT(d.trimestres[0])}</a> ao <a href={d.relatorios[u]}>{nomeT(d.trimestres[u])}</a>. Só se pode jogar a partir dos 18 anos.
        </p>
      </div>
    </Pagina>
  );
}
