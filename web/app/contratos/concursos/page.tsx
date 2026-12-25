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
  title: "Concursos públicos abertos, com prazos e especificações",
  description: "Os concursos públicos que ainda recebem propostas em Portugal: o que se compra, quem compra, o preço base, o prazo, os critérios, os lotes e a ligação às peças. Com procura, filtros e um calendário dos prazos.",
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
          <p className="tema-resumo">
            O que o Estado, as câmaras, os hospitais e as empresas públicas querem comprar agora: quem compra, o quê, o preço base, o
            prazo para responder, os critérios e os lotes.
          </p>
          <p className="parlamento-nota">Anúncios do Diário da República até {dataLonga(d.ate)}. O IMPIC atualiza o ficheiro cerca de duas vezes por semana. Valores sem IVA, lidos a {dataHora(d.atualizado)}.</p>
        </header>

        <section className="parlamento-seccao" aria-labelledby="co-abertos">
          <TituloSeccao id="co-abertos">
            A receber propostas
            <Info sobre="os concursos abertos">Os anúncios publicados no Diário da República cujo prazo para entregar propostas ainda não acabou. Quando um anúncio é alterado, só conta o último. O dia é o que o ficheiro indica; a hora está no anúncio e nas peças, e é lá que se deve confirmar o prazo antes de concorrer. A região é a da entidade que compra, e não a do local da obra ou do serviço. Os sistemas de aquisição dinâmicos e de qualificação, que recebem candidaturas durante anos, só entram se os escolher nos filtros.</Info>
          </TituloSeccao>
          <Concursos hojeServidor={hoje} inicial={abertos.slice(0, 12)} calendario={calendario} total={abertos.length} />
        </section>

        <section className="parlamento-seccao" aria-labelledby="co-analise">
          <TituloSeccao id="co-analise">O que está a concurso<Info sobre="esta análise">Frases escritas automaticamente a partir dos anúncios, com regras fixas. Mudam em cada ficheiro novo.</Info></TituloSeccao>
          <Analise itens={analiseConcursos(d)} />
        </section>

        {d.desfecho && (
          <>
            <section className="parlamento-seccao" aria-labelledby="co-desfecho">
              <TituloSeccao id="co-desfecho">
                Do anúncio ao contrato
                <Info sobre="o tempo até ao contrato"><Ler>Cada linha é um tipo de concurso. Lê‑se assim: de cem concursos anunciados, quantos já tinham contrato assinado ao fim de cada mês. Quanto mais depressa sobe, menos demoram. Mova a barra para escolher o mês.</Ler>Os contratos do Portal BASE trazem o número do anúncio de onde vieram. Conta-se, dos concursos anunciados desde janeiro de {Number(d.ate.slice(0, 4)) - 2}, em quantos havia já um contrato assinado ao fim de cada número de dias. Em cada ponto só entram os concursos anunciados há esse tempo ou mais. Um concurso sem contrato pode ter ficado sem propostas, ter sido anulado, continuar em análise ou ter o contrato por publicar.</Info>
              </TituloSeccao>
              <div className="co-tempo"><DoAnuncioAoContrato d={d.desfecho} /><Analise itens={analiseDesfecho(d.desfecho).tempo} /></div>
              <p className="parlamento-nota">Fonte: IMPIC, Portal BASE. {["o", "b", "s"].reduce((t, k) => t + (d.desfecho!.curvas[k]?.n ?? 0), 0).toLocaleString("pt-PT")} concursos anunciados desde {Number(d.ate.slice(0, 4)) - 2}.</p>
            </section>

            <section className="parlamento-seccao" aria-labelledby="co-preco">
              <TituloSeccao id="co-preco">
                Quantos mais concorrem, menos custa
                <Info sobre="o preço e os concorrentes"><Ler>Para a direita há mais empresas a concorrer; a altura é o preço final, em percentagem do preço que a entidade estava disposta a pagar. A linha é o concurso do meio e a mancha tem a metade dos concursos que fica ao centro.</Ler>O preço do contrato dividido pelo preço base do concurso, conforme o número de concorrentes registados. Entram os concursos públicos dos três últimos anos que deram um só contrato, com preço base e lista de concorrentes. A linha passa no contrato do meio; a faixa tem metade dos contratos. Ficam de fora os contratos acima do preço base ou abaixo de 5 % dele, que costumam ser enganos de registo.</Info>
              </TituloSeccao>
              <div className="co-precos">
                <figure><figcaption>Preço do contrato, em % do preço base, pelo número de concorrentes</figcaption><QuantosConcorrem linhas={d.desfecho.concorrentes} /></figure>
                <Analise itens={analiseDesfecho(d.desfecho).preco} />
              </div>
              <p className="parlamento-nota">Fonte: IMPIC, Portal BASE. {d.desfecho.concorrentes.reduce((t, l) => t + l[1], 0).toLocaleString("pt-PT")} concursos públicos.</p>
            </section>
          </>
        )}

        <section className="parlamento-seccao" aria-labelledby="co-anos">
          <TituloSeccao id="co-anos">Ano a ano<Info sobre="os concursos de cada ano"><Ler>A altura de cada cor é o número de concursos abertos em cada ano para esse tipo de compra. A altura toda é o total.</Ler>Os anúncios que abrem um concurso, sem contar os que só alteram um anterior. O último ano vai até {dataLonga(d.ate)}. O «prazo do meio» é a mediana dos dias dados para responder: metade dos concursos deu menos, a outra metade deu mais.</Info></TituloSeccao>
          <PorAno anos={d.anos} />
          <p className="parlamento-nota">Fonte: IMPIC, anúncios publicados no Diário da República.</p>
        </section>

        <p className="parlamento-fonte">
          <span>
            Fonte: <a href={d.url} rel="noopener">IMPIC, anúncios do Portal BASE, em dados.gov.pt</a>. Cada concurso liga ao anúncio no Diário da
            República e às peças na plataforma eletrónica. O que já foi contratado está em <Link href="/contratos/recentes">Contratos recentes</Link>, e
            o que mudou depois de assinado em <Link href="/contratos/alteracoes">Alterações a contratos</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
