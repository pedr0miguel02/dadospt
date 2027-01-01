/**
 * Uma entidade pública ou uma empresa de cada vez: a ficha com os contratos dos três últimos anos, a evolução e, nas entidades, os sinais de
 * alerta; por baixo, em que entidades aparece cada sinal. O endereço guarda a escolha (?nif=…&empresa=1).
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Explorador } from "@/components/contratos/lupa/Explorador";
import { OndeAparece } from "@/components/contratos/lupa/OndeAparece";
import { Ambito, NiveisContratos } from "@/components/contratos/Nivel";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoEntidades } from "@/lib/cartoes/politica";
import { dadosLupa } from "@/lib/lupa";
import { dataHora, dataLonga } from "@/lib/periodos";
import { assinaladas, dadosSinais } from "@/lib/sinais";

import "../../parlamento/parlamento.css";
import "@/components/territorio/territorio.css";
import "@/components/graficos/graficos.css";
import "@/components/graficos/mosaico.css";
import "../contratos.css";
import "../lupa/lupa.css";

export const metadata: Metadata = {
  title: "Contratos de uma entidade pública ou de uma empresa",
  description: "Ficha de cada entidade pública e de cada empresa com contratos públicos: valor, procedimentos, com quem contrata, evolução desde 2012 e, nas entidades públicas, sinais de alerta.",
  alternates: { canonical: "/contratos/entidades" },
};

export default function ContratosDeUmaEntidade() {
  const d = dadosLupa();
  if (!d) notFound();
  const j = d.janela, cartao = cartaoEntidades();
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-contratos pagina-lupa">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/contratos">Contratos públicos</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="contratos-entidades" tamanho={72} classe="tema-icone" />
          <h1>Contratos de uma entidade ou empresa</h1>
          <p className="tema-resumo">A ficha de cada entidade pública e de cada empresa, com os contratos, com quem os fez e a evolução. Nas entidades públicas, que são quem escolhe como comprar, são indicados os sinais que merecem uma segunda leitura.</p>
          <p className="parlamento-nota">{d.publicados_ate && <>Contratos publicados no Portal BASE até {dataLonga(d.publicados_ate.slice(0, 10))}. </>}Valores sem IVA. Lidos a {dataHora(d.atualizado)}.</p>
        </header>
        <NiveisContratos ativo="uma"><b>Aqui vê uma entidade ou empresa de cada vez.</b> Escreva o nome ou o NIF de uma câmara, de um hospital, de uma escola, de outra entidade pública ou de uma empresa.</NiveisContratos>

        <Explorador desde={j.de} ano={String(j.ano)} ate={d.publicados_ate ? dataLonga(d.publicados_ate.slice(0, 10)) : null} />

        {dadosSinais() && (
          <section className="parlamento-seccao" aria-labelledby="lp-sinais">
            <TituloSeccao id="lp-sinais">
              Onde aparece cada sinal de alerta
              <Info sobre="os sinais de alerta"><Ler>Escolha um sinal para ver as entidades públicas com os valores mais altos. O número em cada sinal indica quantas estão assinaladas. Toque num nome para abrir a ficha, com todos os sinais.</Ler>As percentagens são comparadas com as entidades do mesmo tipo. Os sinais são apenas sobre as entidades públicas, porque são elas que escolhem o procedimento, convidam as empresas e publicam os contratos. Ficam assinaladas as que estão entre os 10 % mais altos do grupo, quando a diferença não se explica pelo acaso (intervalo de confiança de 95 % e pelo menos três casos). Os sinais que contam casos ficam assinalados a partir de um. Com poucos contratos, o sinal não é calculado. O tipo de cada entidade é definido pelo nome com que se regista no BASE. Os artigos da lei são os da redação em vigor desde 1 de outubro de 2026.</Info>
            </TituloSeccao>
            <Ambito nivel="uma">Todas as entidades públicas do país, uma a uma, comparadas com as do mesmo tipo</Ambito>
            <p className="lp-intro">Um sinal é um número fora do comum ou um caso em que os registos passam um limite da lei. Não prova uma irregularidade: indica onde vale a pena ler os contratos. Não existe uma nota final que junte vários sinais.</p>
            <OndeAparece quantas={assinaladas()} desde={j.de} ano={String(j.ano)} />
            <p className="parlamento-nota">Fonte: IMPIC, Portal BASE. Contratos celebrados de {j.de} a {j.ano}. As contagens são do Lusómetro, com as regras escritas em cada sinal.</p>
          </section>
        )}

        <p className="lp-aviso"><strong>Constar desta página não significa que exista uma irregularidade.</strong> O ajuste direto é legal abaixo de certos valores e nos casos que a lei prevê, e os registos do BASE podem ter erros. Cada caso tem uma ligação para o contrato.</p>
        <p className="parlamento-fonte">
          <IconeTema tema="fontes" tamanho={18} />
          <span>
            Fonte: <a href={d.url} rel="noopener">IMPIC, Portal BASE, contratos públicos em dados.gov.pt</a> (domínio público). Os mesmos indicadores para o conjunto do país estão em <Link href="/contratos/lupa">Análise dos contratos do país</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
