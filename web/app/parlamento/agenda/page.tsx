import { IconeTema } from "@/components/IconeTema";
import { AvisoParagem } from "@/components/parlamento/AvisoParagem";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { Info, Ler } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { AgendaSemana } from "@/components/parlamento/AgendaSemana";
import { Comissoes } from "@/components/parlamento/Comissoes";
import { dadosAgendaAR, dadosComissoesAR } from "@/lib/agendaAR";
import { hojeLisboa } from "@/lib/calendario";
import { dataHora } from "@/lib/periodos";

import "../parlamento.css";
import "./agenda.css";

import { cartaoAgendaParlamento } from "@/lib/cartoes/politica";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
export const metadata: Metadata = {
  title: "Agenda do Parlamento e comissões",
  description: "As reuniões marcadas na Assembleia da República, semana a semana: o Plenário com a ordem do dia, as comissões e a Conferência de Líderes. E as comissões parlamentares, com os membros de cada grupo e quem preside.",
  alternates: { canonical: "/parlamento/agenda" },
};

export default function AgendaParlamento() {
  const cartao = cartaoAgendaParlamento(hojeLisboa());
  const a = dadosAgendaAR();
  const c = dadosComissoesAR();
  if (!a && !c) notFound();
  const permanentes = c?.comissoes.filter((x) => x.tipo === "permanente") ?? [];
  const outras = c?.comissoes.filter((x) => x.tipo !== "permanente") ?? [];
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-agenda">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/parlamento">Parlamento</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="agenda" tamanho={72} classe="tema-icone" />
          <h1>Agenda do Parlamento</h1>
          <p className="tema-resumo">
            O que está marcado na Assembleia da República, semana a semana: as sessões do Plenário com a ordem do dia, as reuniões das
            comissões e a Conferência de Líderes. E as comissões parlamentares, com os deputados de cada grupo.
          </p>
          {a && <p className="parlamento-nota">Agenda publicada pela Assembleia da República, verificada a {dataHora(a.atualizado)}.</p>}
        </header>
        <AvisoParagem partes={["agenda", "comissoes"]} />

        {a && (
          <section className="parlamento-seccao" aria-labelledby="ag-agenda">
            <TituloSeccao id="ag-agenda">
              Semana a semana
              <Info sobre="a agenda">
                A agenda que a Assembleia publica nos dados abertos, com as reuniões já marcadas. Do Plenário mostram-se os pontos da ordem
                do dia; das comissões, o nome, a hora e o número da reunião (a ordem de trabalhos está na página de cada comissão, no sítio da
                Assembleia). As horas são as de Lisboa e a agenda pode mudar até à véspera.
              </Info>
            </TituloSeccao>
            <AgendaSemana eventos={a.eventos} base={hojeLisboa()} />
            <p className="parlamento-nota"><a href={a.url} rel="noopener">Agenda completa no sítio da Assembleia da República</a></p>
          </section>
        )}

        {c && (
          <section className="parlamento-seccao" aria-labelledby="ag-comissoes">
            <TituloSeccao id="ag-comissoes">
              As comissões
              <Info sobre="as comissões"><Ler>Cada cartão é uma comissão e a barra são os lugares dela, divididos pelos partidos: quanto mais comprida a cor, mais deputados desse partido.</Ler>Nas comissões discutem-se e votam-se na especialidade as leis, fazem-se audições e acompanha-se o Governo, cada uma na sua
                área. Os lugares de cada grupo seguem o peso que tem no Plenário. Contam-se os membros efetivos (cada grupo tem também
                suplentes) e as reuniões feitas desde o início da {c.legislatura} Legislatura.
              </Info>
            </TituloSeccao>
            <h3 className="cp-subtitulo">Permanentes <span className="cp-conta">{permanentes.length}</span></h3>
            <Comissoes comissoes={permanentes} />
            {outras.length > 0 && (
              <>
                <h3 className="cp-subtitulo">Eventuais e de inquérito <span className="cp-conta">{outras.length}</span></h3>
                <Comissoes comissoes={outras} />
              </>
            )}
          </section>
        )}
        <p className="parlamento-nota ag-fonte">Fonte: Assembleia da República, dados abertos (Agenda Parlamentar e Composição de Órgãos).</p>
      </div>
    </Pagina>
  );
}
