import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { Analise } from "@/components/Analise";
import { Entidades, Grelha, MesAMes, Motivos } from "@/components/contratos/alteracoes/Desenhos";
import { Percursos } from "@/components/contratos/alteracoes/Percursos";
import { Procurar } from "@/components/contratos/alteracoes/Procurar";
import { Info, Ler } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { analiseAlteracoes, dadosAlteracoes } from "@/lib/alteracoes";
import { MOTIVOS } from "@/lib/alteracoesTipos";
import { cartaoAlteracoes } from "@/lib/cartoes/politica";
import { dataHora, dataLonga } from "@/lib/periodos";
import { concelhos, DISTRITOS } from "@/lib/territorio";

import "@/components/graficos/graficos.css";
import "../../parlamento/parlamento.css";
import "../contratos.css";
import "../lupa/lupa.css";
import "../recentes/recentes.css";
import "../concursos/concursos.css";
import "./alteracoes.css";

export const metadata: Metadata = {
  title: "Alterações a contratos públicos: o que mudou depois de assinado",
  description: "Os contratos públicos que mudaram de preço ou de prazo depois de assinados: trabalhos a mais, revisões de preços e prorrogações, com o preço inicial, o de agora e o motivo. Com procura e filtros.",
  alternates: { canonical: "/contratos/alteracoes" },
};

export default async function PaginaAlteracoes() {
  const d = dadosAlteracoes();
  if (!d) notFound();
  const cartao = cartaoAlteracoes();
  const lista = await concelhos();
  const grupo = (c: { codigo: string; distrito: string }) => (c.codigo.startsWith("3") ? "Madeira" : c.codigo.startsWith("4") ? "Açores" : DISTRITOS.find((x) => x.codigo === c.distrito)?.nome ?? "");
  const opcoes = lista.map((c) => ({ codigo: c.codigo, nome: c.nome, grupo: grupo(c) })).sort((a, b) => a.grupo.localeCompare(b.grupo, "pt") || a.nome.localeCompare(b.nome, "pt"));
  const periodo = `${dataLonga(d.desde)} a ${dataLonga(d.ate)}`;
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-contratos pagina-alteracoes">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/contratos">Contratos públicos</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="alteracoes" tamanho={72} classe="tema-icone" />
          <h1>Alterações a contratos públicos</h1>
          <p className="tema-resumo">
            O que mudou depois de o contrato estar assinado: quanto custava e quanto passou a custar, mais ou menos prazo, e a razão que a
            entidade registou.
          </p>
          <p className="parlamento-nota">Alterações publicadas no Portal BASE até {dataLonga(d.ate)}. Valores sem IVA, lidos a {dataHora(d.atualizado)}. Uma alteração não é uma irregularidade: a lei prevê-as e fixa-lhes limites.</p>
        </header>

        <section className="parlamento-seccao" aria-labelledby="al-analise">
          <TituloSeccao id="al-analise">Em doze meses<Info sobre="esta análise">Frases escritas automaticamente a partir dos registos publicados de {periodo}, com regras fixas. O preço de cada alteração é o novo total do contrato; a diferença conta-se para o preço que ele tinha antes. Um preço dez vezes acima ou abaixo do anterior é quase sempre um engano de registo e não entra nas contas: foram {d.doze.duvida.toLocaleString("pt-PT")}.</Info></TituloSeccao>
          <Analise itens={analiseAlteracoes(d)} />
        </section>

        <section className="parlamento-seccao" aria-labelledby="al-percursos">
          <TituloSeccao id="al-percursos">
            Os contratos que mais mudaram
            <Info sobre="os contratos que mais mudaram"><Ler>O círculo azul é o preço com que o contrato foi assinado e o vermelho, à volta, o preço de agora. Quanto mais vermelho se vê, mais subiu. Toque num para ver, ao lado, quando o preço mudou.</Ler>Os contratos com alterações publicadas de {periodo}. O círculo de dentro é o preço com que o contrato foi assinado e o de fora o que tem agora, contando todas as alterações, também as mais antigas. Na lista por percentagem só entram contratos de 20 mil euros ou mais. O gráfico mostra o caminho do contrato escolhido, desde a assinatura.</Info>
          </TituloSeccao>
          <Percursos listas={{ maiores: d.maiores.slice(0, 12), vezes: d.vezes.slice(0, 12), seguidas: d.seguidas.slice(0, 12) }} nomes={d.nomes} ate={d.ate} />
        </section>

        <div className="al-duas">
          <section className="parlamento-seccao" aria-labelledby="al-grelha">
            <TituloSeccao id="al-grelha">Quanto mudam<Info sobre="a grelha"><Ler>Cada quadrado junta contratos parecidos: para a direita, os mais caros; para cima, os que mais subiram de preço. A cor mais forte é onde há mais. Abaixo do zero, a verde, estão os que ficaram mais baratos.</Ler>Cada quadrado junta os contratos com o mesmo preço inicial (para a direita, mais caros) e a mesma mudança (para cima, mais aumento). Quanto mais forte a cor, mais contratos. Só entram os que mudaram de preço. A linha tracejada marca mais 50 %.</Info></TituloSeccao>
            <Grelha grelha={d.grelha} />
            <p className="cos-nota">Preço inicial, da esquerda para a direita; mudança até agora, de baixo para cima.</p>
          </section>
          <section className="parlamento-seccao" aria-labelledby="al-motivos">
            <TituloSeccao id="al-motivos">Porque mudam<Info sobre="os motivos"><Ler>Cada linha é um motivo e liga duas contas: à esquerda, a parte das alterações em que foi usado; à direita, a parte do dinheiro a mais. Uma linha que sobe é um motivo que aparece pouco mas custa muito.</Ler><>O motivo é o fundamento legal que a entidade escolheu ao registar a alteração, junto por assunto. {Object.values(MOTIVOS).filter((m) => m.nome !== "Outros motivos").map((m) => `${m.nome}: ${m.texto}`).join(". ")}. A soma dos euros a mais conta só as alterações que subiram o preço.</></Info></TituloSeccao>
            <Motivos grupos={d.grupos} />
          </section>
          <section className="parlamento-seccao" aria-labelledby="al-meses">
            <TituloSeccao id="al-meses">Mês a mês<Info sobre="os meses"><Ler>Para cima, a vermelho, o dinheiro que as alterações somaram aos contratos em cada mês; para baixo, a verde, o que lhes tiraram.</Ler>A soma, em cada mês de publicação, dos euros que as alterações acrescentaram (para cima) e dos que retiraram (para baixo). O último mês vai até {dataLonga(d.ate)}.</Info></TituloSeccao>
            <MesAMes meses={d.meses} />
          </section>
          <section className="parlamento-seccao" aria-labelledby="al-entidades">
            <TituloSeccao id="al-entidades">Quem mais acrescentou<Info sobre="esta lista"><Ler>Quanto maior o círculo, mais dinheiro foi acrescentado aos contratos da entidade. O valor está à direita.</Ler>As entidades pela soma dos aumentos publicados de {periodo}. As que têm mais obras e contratos maiores aparecem naturalmente em cima.</Info></TituloSeccao>
            <Entidades d={d} />
          </section>
        </div>

        <section className="parlamento-seccao" aria-labelledby="al-procurar">
          <TituloSeccao id="al-procurar">
            Procurar uma alteração
            <Info sobre="a procura">Todas as alterações publicadas desde janeiro de 2024. Cada linha compara o preço que o contrato tinha antes com o que passou a ter e abre o contrato no Portal BASE. Quando o contrato é com uma pessoa singular, o nome não aparece e, em vez do texto do contrato, está a descrição do tipo de compra. Os filtros ficam no endereço: pode copiá-lo para partilhar a lista.</Info>
          </TituloSeccao>
          <Procurar trimestres={d.trimestres} ate={d.ate} concelhos={opcoes} />
        </section>

        <p className="parlamento-fonte">
          <span>
            Fonte: <a href={d.url} rel="noopener">IMPIC, modificações contratuais do Portal BASE, em dados.gov.pt</a>. O preço que se acabou por
            pagar nos contratos fechados está em <Link href="/contratos/lupa">Contratos à lupa</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
