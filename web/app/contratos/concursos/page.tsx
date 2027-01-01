import { Ambito, NiveisContratos } from "@/components/contratos/Nivel";
import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { Analise } from "@/components/Analise";
import { Concursos, type DiaTipo } from "@/components/contratos/concursos/Concursos";
import { DoAnuncioAoContrato, QuantosConcorrem } from "@/components/contratos/concursos/DoAnuncioAoContrato";
import { PorAno } from "@/components/contratos/concursos/PorAno";
import { Info, Ler } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoConcursos } from "@/lib/cartoes/politica";
import { analiseConcursos, analiseDesfecho, comPrazo, dadosConcursos } from "@/lib/concursos";
import { hojeLisboa } from "@/lib/concursosTipos";
import { dataHora, dataLonga } from "@/lib/periodos";

import "../../parlamento/parlamento.css";
import "../contratos.css";
import "../lupa/lupa.css";
import "../recentes/recentes.css";
import "./concursos.css";

export const metadata: Metadata = {
  title: "Concursos públicos abertos: prazos, preços base e lotes",
  description: "Concursos públicos que ainda aceitam propostas em Portugal, com a entidade, o objeto, o preço base, o prazo, os critérios, os lotes e a ligação às peças.",
  alternates: { canonical: "/contratos/concursos" },
};

export default function PaginaConcursos() {
  const d = dadosConcursos();
  if (!d || !d.abertos.length) notFound();
  const cartao = cartaoConcursos();
  const hoje = hojeLisboa();
  const abertos = d.abertos.filter(comPrazo);
  const calendario: DiaTipo[] = Object.entries(abertos.reduce<Record<string, number>>((m, c) => { m[`${c.l}|${c.t}`] = (m[`${c.l}|${c.t}`] ?? 0) + 1; return m; }, {})).map(([k, q]) => [...k.split("|"), q] as DiaTipo);
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-contratos pagina-concursos">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/contratos">Contratos públicos</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="concursos" tamanho={72} classe="tema-icone" />
          <h1>Concursos públicos abertos</h1>
          <p className="tema-resumo">Concursos do Estado, das câmaras, dos hospitais e das empresas públicas que ainda aceitam propostas, com o objeto, o preço base, o prazo, os critérios de escolha e os lotes.</p>
          <p className="parlamento-nota">Anúncios do Diário da República até {dataLonga(d.ate)}, lidos a {dataHora(d.atualizado)}. Valores sem IVA.</p>
        </header>
        <NiveisContratos ativo="pais"><b>Estes concursos são de todo o país</b>, de todas as entidades públicas. Nos filtros pode escolher uma região ou procurar uma entidade.</NiveisContratos>

        <section className="parlamento-seccao" aria-labelledby="co-abertos">
          <TituloSeccao id="co-abertos">
            Concursos abertos
            <Info sobre="os concursos abertos">A lista inclui os anúncios publicados no Diário da República com o prazo de entrega de propostas ainda a decorrer. Quando um anúncio é alterado, é considerado apenas o último. O ficheiro indica o dia; a hora está no anúncio e nas peças, que devem ser consultados para confirmar o prazo antes de concorrer. A região é a da entidade que compra, e não a do local da obra ou do serviço. Os sistemas de aquisição dinâmicos e de qualificação, que recebem candidaturas durante anos, só são apresentados se forem escolhidos nos filtros.</Info>
          </TituloSeccao>
          <Ambito nivel="pais" />
          <Concursos hojeServidor={hoje} inicial={abertos.slice(0, 12)} calendario={calendario} total={abertos.length} />
        </section>

        <section className="parlamento-seccao" aria-labelledby="co-analise">
          <TituloSeccao id="co-analise">Resumo dos concursos abertos<Info sobre="esta análise">Textos gerados automaticamente a partir dos anúncios, com regras fixas. São atualizadas com cada novo ficheiro.</Info></TituloSeccao>
          <Ambito nivel="pais" />
          <Analise itens={analiseConcursos(d)} />
        </section>

        {d.desfecho && (
          <>
            <section className="parlamento-seccao" aria-labelledby="co-desfecho">
              <TituloSeccao id="co-desfecho">
                Tempo entre o anúncio e o contrato
                <Info sobre="o tempo até ao contrato"><Ler>Cada linha é um tipo de concurso e mostra a percentagem de concursos com contrato assinado ao fim de cada mês. Quanto mais rápida a subida, menor a demora. Mova a barra para escolher o mês.</Ler>Os contratos do Portal BASE indicam o número do anúncio de origem. O cálculo considera, dos concursos anunciados desde janeiro de {Number(d.ate.slice(0, 4)) - 2}, os que tinham um contrato assinado ao fim de cada número de dias. Em cada ponto são incluídos apenas os concursos anunciados há esse tempo ou mais. Um concurso sem contrato pode ter ficado sem propostas, ter sido anulado, continuar em análise ou ter o contrato por publicar.</Info>
              </TituloSeccao>
              <Ambito nivel="pais" />
              <div className="co-tempo"><DoAnuncioAoContrato d={d.desfecho} /><Analise itens={analiseDesfecho(d.desfecho).tempo} /></div>
              <p className="parlamento-nota">Fonte: IMPIC, Portal BASE. {["o", "b", "s"].reduce((t, k) => t + (d.desfecho!.curvas[k]?.n ?? 0), 0).toLocaleString("pt-PT", { useGrouping: "always" })} concursos anunciados desde {Number(d.ate.slice(0, 4)) - 2}.</p>
            </section>

            <section className="parlamento-seccao" aria-labelledby="co-preco">
              <TituloSeccao id="co-preco">
                Preço final por número de concorrentes
                <Info sobre="o preço e os concorrentes"><Ler>O eixo horizontal é o número de concorrentes e a altura é o preço final, em percentagem do preço máximo definido pela entidade. A linha é a mediana e a área contém a metade central dos concursos.</Ler>O preço do contrato dividido pelo preço base do concurso, conforme o número de concorrentes registados. São considerados os concursos públicos dos três últimos anos com um único contrato, preço base e lista de concorrentes. Não estão incluídos os contratos com preço superior ao preço base ou inferior a 5 % desse valor, habitualmente erros de registo.</Info>
              </TituloSeccao>
              <Ambito nivel="pais" />
              <div className="co-precos">
                <figure><figcaption>Preço do contrato, em % do preço base, pelo número de concorrentes</figcaption><QuantosConcorrem linhas={d.desfecho.concorrentes} /></figure>
                <Analise itens={analiseDesfecho(d.desfecho).preco} />
              </div>
              <p className="parlamento-nota">Fonte: IMPIC, Portal BASE. {d.desfecho.concorrentes.reduce((t, l) => t + l[1], 0).toLocaleString("pt-PT", { useGrouping: "always" })} concursos públicos.</p>
            </section>
          </>
        )}

        <section className="parlamento-seccao" aria-labelledby="co-anos">
          <TituloSeccao id="co-anos">Concursos por ano<Info sobre="os concursos de cada ano"><Ler>A altura de cada cor é o número de concursos abertos em cada ano para esse tipo de compra. A altura total é a soma.</Ler>São considerados os anúncios de abertura de concurso, sem os que apenas alteram um anterior. O último ano vai até {dataLonga(d.ate)}. O «prazo mediano» é o valor central dos prazos de resposta: metade dos concursos teve um prazo menor e metade um prazo maior.</Info></TituloSeccao>
          <Ambito nivel="pais" />
          <PorAno anos={d.anos} />
          <p className="parlamento-nota">Fonte: IMPIC, anúncios publicados no Diário da República.</p>
        </section>

        <p className="parlamento-fonte">
          <span>
            Fonte: <a href={d.url} rel="noopener">IMPIC, anúncios do Portal BASE, em dados.gov.pt</a>. Cada concurso liga ao anúncio no Diário da
            República e às peças na plataforma eletrónica. Os contratos já celebrados estão em <Link href="/contratos/recentes">Contratos recentes</Link> e as alterações posteriores em <Link href="/contratos/alteracoes">Alterações a contratos</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
