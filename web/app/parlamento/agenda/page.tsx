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
  description: "Reuniões marcadas na Assembleia da República, por semana: Plenário, com a ordem do dia, comissões e Conferência de Líderes, e composição de cada comissão.",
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
          <p className="tema-resumo">Reuniões marcadas na Assembleia da República, por semana: Plenário, com a ordem do dia, comissões e Conferência de Líderes. Inclui a composição de cada comissão parlamentar.</p>
          {a && <p className="parlamento-nota">Agenda publicada pela Assembleia da República, verificada a {dataHora(a.lido ?? a.atualizado)}.</p>}
        </header>
        <AvisoParagem partes={["agenda", "comissoes"]} />

        {a && (
          <section className="parlamento-seccao" aria-labelledby="ag-agenda">
            <TituloSeccao id="ag-agenda">
              Reuniões por semana
              <Info sobre="a agenda">
                É a agenda publicada pela Assembleia nos dados abertos, com as reuniões já marcadas. No Plenário são apresentados os pontos da ordem do dia; das comissões, o nome, a hora e o número da reunião (a ordem de trabalhos está na página de cada comissão, no sítio da
                Assembleia). As horas são as de Lisboa e a agenda pode ser alterada até à véspera.
              </Info>
            </TituloSeccao>
            <AgendaSemana eventos={a.eventos} base={hojeLisboa()} />
            <p className="parlamento-nota"><a href={a.url} rel="noopener">Agenda completa na página da Assembleia da República</a></p>
          </section>
        )}

        {c && (
          <section className="parlamento-seccao" aria-labelledby="ag-comissoes">
            <TituloSeccao id="ag-comissoes">
              Comissões parlamentares
              <Info sobre="as comissões"><Ler>Cada cartão é uma comissão e a barra mostra a distribuição dos seus lugares pelos partidos.</Ler>As comissões discutem e votam as leis na especialidade, realizam audições e acompanham o Governo, cada uma na sua área. Os lugares são distribuídos de acordo com o peso de cada grupo no Plenário. São considerados os membros efetivos (cada grupo tem também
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
