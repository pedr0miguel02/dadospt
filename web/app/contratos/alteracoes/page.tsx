import { Ambito, NiveisContratos } from "@/components/contratos/Nivel";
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
  title: "Alterações a contratos públicos: preço e prazo",
  description: "Contratos públicos com preço ou prazo alterado depois da assinatura: trabalhos complementares, revisões de preços e prorrogações, com o preço inicial, o preço atual e o motivo.",
  alternates: { canonical: "/contratos/alteracoes" },
};

export default async function PaginaAlteracoes() {
  const d = dadosAlteracoes();
  if (!d) notFound();
  const cartao = cartaoAlteracoes();
  const lista = await concelhos();
  const grupo = (c: { codigo: string; distrito: string }) => (c.codigo.startsWith("3") ? "Madeira" : c.codigo.startsWith("4") ? "Açores" : DISTRITOS.find((x) => x.codigo === c.distrito)?.nome ?? "");
  const opcoes = lista.map((c) => ({ codigo: c.codigo, nome: c.nome, slug: c.slug, grupo: grupo(c) })).sort((a, b) => a.grupo.localeCompare(b.grupo, "pt") || a.nome.localeCompare(b.nome, "pt"));
  const periodo = `${dataLonga(d.desde)} a ${dataLonga(d.ate)}`;
  // Depois do último ficheiro do IMPIC, o Portal BASE só mostra as alterações que mudaram o preço: entram na lista, mas não nas contas
  const listaAte = d.preco_ate && d.preco_ate > d.ate ? d.preco_ate : d.ate, depois = listaAte > d.ate;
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
          <p className="tema-resumo">Contratos públicos com preço ou prazo alterado depois da assinatura, com o valor inicial, o valor atual e o motivo registado pela entidade.</p>
          <p className="parlamento-nota">Alterações publicadas no Portal BASE até {dataLonga(d.ate)}.{depois && <> A <a href="#al-procurar">lista</a> tem também as alterações ao preço publicadas até {dataLonga(listaAte)}.</>} Valores sem IVA, lidos a {dataHora(d.atualizado)}. Uma alteração não é uma irregularidade: a lei prevê-as e fixa os respetivos limites.</p>
        </header>
        <NiveisContratos ativo="pais"><b>Estes números são de todo o país</b>, com os contratos de todas as entidades públicas.</NiveisContratos>

        <section className="parlamento-seccao" aria-labelledby="al-analise">
          <TituloSeccao id="al-analise">Resumo dos últimos doze meses<Info sobre="esta análise">Textos gerados automaticamente a partir dos registos publicados de {periodo}, com regras fixas. O preço de cada alteração é o novo total do contrato; a diferença é calculada em relação ao preço anterior. Um preço dez vezes superior ou inferior ao anterior é quase sempre um erro de registo e não é considerado nos cálculos: foram {d.doze.duvida.toLocaleString("pt-PT", { useGrouping: "always" })}.</Info></TituloSeccao>
          <Ambito nivel="pais" />
          <Analise itens={analiseAlteracoes(d)} />
        </section>

        <section className="parlamento-seccao" aria-labelledby="al-percursos">
          <TituloSeccao id="al-percursos">
            Contratos com maiores alterações
            <Info sobre="os contratos que mais mudaram"><Ler>O círculo azul é o preço inicial do contrato e o vermelho, à volta, é o preço atual. Quanto maior a parte vermelha, maior o aumento. Toque num contrato para ver a evolução do preço.</Ler>Os contratos com alterações publicadas de {periodo}. O preço atual inclui todas as alterações, mesmo as anteriores a este período. A lista por percentagem inclui apenas contratos de 20 mil euros ou mais. O gráfico mostra a evolução do contrato escolhido desde a assinatura.</Info>
          </TituloSeccao>
          <Ambito nivel="pais">Todo o país: cada linha é um contrato</Ambito>
          <Percursos listas={{ maiores: d.maiores.slice(0, 12), vezes: d.vezes.slice(0, 12), seguidas: d.seguidas.slice(0, 12) }} nomes={d.nomes} ate={d.ate} />
        </section>

        <div className="al-duas">
          <section className="parlamento-seccao" aria-labelledby="al-grelha">
            <TituloSeccao id="al-grelha">Variação do preço por valor do contrato<Info sobre="a grelha"><Ler>Cada quadrado reúne contratos semelhantes: quanto mais à direita, maior o preço inicial; quanto mais acima, maior o aumento. A cor mais forte indica mais contratos. Abaixo de zero, a verde, estão os contratos com redução do preço.</Ler>Inclui apenas os contratos com alteração do preço. A linha tracejada marca mais 50 %.</Info></TituloSeccao>
            <Ambito nivel="pais" />
            <Grelha grelha={d.grelha} />
            <p className="cos-nota">Eixo horizontal: preço inicial. Eixo vertical: variação até à data.</p>
          </section>
          <section className="parlamento-seccao" aria-labelledby="al-motivos">
            <TituloSeccao id="al-motivos">Motivos das alterações<Info sobre="os motivos"><Ler>Cada linha é um motivo e liga dois valores: à esquerda, a percentagem das alterações; à direita, a percentagem do aumento em euros. Uma linha ascendente indica um motivo pouco frequente mas com um valor elevado.</Ler><>O motivo é o fundamento legal que a entidade escolheu ao registar a alteração, agrupado por assunto. {Object.values(MOTIVOS).filter((m) => m.nome !== "Outros motivos").map((m) => `${m.nome}: ${m.texto}`).join(". ")}. O aumento em euros inclui apenas as alterações que subiram o preço.</></Info></TituloSeccao>
            <Ambito nivel="pais" />
            <Motivos grupos={d.grupos} />
          </section>
          <section className="parlamento-seccao" aria-labelledby="al-meses">
            <TituloSeccao id="al-meses">Alterações por mês<Info sobre="os meses"><Ler>Para cima, a vermelho, está o valor acrescentado aos contratos em cada mês; para baixo, a verde, o valor reduzido.</Ler>Os valores são a soma das alterações publicadas em cada mês. O último mês vai até {dataLonga(d.ate)}.</Info></TituloSeccao>
            <Ambito nivel="pais" />
            <MesAMes meses={d.meses} />
          </section>
          <section className="parlamento-seccao" aria-labelledby="al-entidades">
            <TituloSeccao id="al-entidades">Entidades com maiores aumentos<Info sobre="esta lista"><Ler>Quanto maior o círculo, maior o valor acrescentado aos contratos da entidade. O valor está indicado à direita.</Ler>Entidades pela soma dos aumentos publicados de {periodo}. As entidades com mais obras e contratos de maior valor tendem a estar no topo.</Info></TituloSeccao>
            <Ambito nivel="pais">Todo o país: cada linha é uma entidade pública</Ambito>
            <Entidades d={d} />
          </section>
        </div>

        <section className="parlamento-seccao" aria-labelledby="al-procurar">
          <TituloSeccao id="al-procurar">
            Procurar uma alteração
            <Info sobre="a procura">Todas as alterações publicadas desde janeiro de 2024.{depois && <> Depois de {dataLonga(d.ate)}, a lista só tem as alterações que mudaram o preço: as que mudam apenas o prazo aparecem quando o IMPIC publicar o ficheiro seguinte.</>} Cada linha compara o preço anterior com o novo preço e tem uma ligação para o contrato no Portal BASE. Quando o contrato é com uma pessoa singular, o nome não aparece e, em vez do texto do contrato, está a descrição do tipo de compra. Os filtros ficam no endereço: pode copiá-lo para partilhar a lista.</Info>
          </TituloSeccao>
          <Ambito nivel="pais">Todo o país, com procura por entidade ou empresa</Ambito>
          <Procurar trimestres={d.trimestres} ate={listaAte} concelhos={opcoes} />
        </section>

        <p className="parlamento-fonte">
          <span>
            Fonte: <a href={d.url} rel="noopener">IMPIC, modificações contratuais do Portal BASE, em dados.gov.pt</a>{depois && <>, e pesquisa do <a href="https://www.base.gov.pt/Base4/pt/pesquisa/?type=incrementos" rel="noopener">Portal BASE</a></>}. O preço final dos contratos concluídos está em <Link href="/contratos/lupa">Análise dos contratos do país</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
