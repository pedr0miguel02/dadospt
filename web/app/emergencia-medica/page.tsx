import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Emergencia } from "@/components/emergencia/Emergencia";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoEmergencia } from "@/lib/cartoes/pessoas";
import { diaSemana, extenso } from "@/lib/dias";
import { analiseEmergencia, anosMeios, dadosEmergencia, porAno } from "@/lib/emergencia";
import { MEIOS, totalDia } from "@/lib/emergenciaTipos";
import { dataLonga } from "@/lib/periodos";

import "./emergencia.css";

export const metadata: Metadata = {
  title: "Emergência médica: chamadas para o INEM, motivos e meios enviados",
  description: "Chamadas de emergência encaminhadas para o INEM em cada dia desde 2016, por prioridade, motivos desde 2013 e saídas de ambulâncias, viaturas médicas e helicópteros.",
  alternates: { canonical: "/emergencia-medica" },
};

export default function PaginaEmergencia() {
  const d = dadosEmergencia();
  if (!d) notFound();
  const anos = anosMeios(d), t = totalDia(d);
  return (
    <Pagina>
      <div className="pagina-emergencia">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/saude">Saúde</Link></nav>
          <PartilharPagina cartao={cartaoEmergencia(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="emergencia-medica" tamanho={72} classe="tema-icone" />
          <h1>Emergência médica</h1>
          <p className="tema-resumo">{/^s[áa]b|^dom/.test(diaSemana(d.fim)) ? "No" : "Na"} {diaSemana(d.fim)}, {extenso(d.fim)}, o INEM recebeu {t[t.length - 1]!.toLocaleString("pt-PT", { useGrouping: "always" })} chamadas. Esta página mostra os motivos, a prioridade e os meios de socorro enviados desde 2016.</p>
        </header>
        <Emergencia d={d} anos={anos} porAno={Object.fromEntries(MEIOS.map((m) => [m.id, porAno(d, d.meios[m.id], anos)]))} frases={<section aria-labelledby="eme-frases"><TituloSeccao id="eme-frases">Principais resultados</TituloSeccao><Analise itens={analiseEmergencia(d)} /></section>} />
        <p className="parlamento-nota nota-fim">
          Fonte: Portal da Transparência do SNS, com dados do INEM: {Object.values(d.urls).map((x, i) => <span key={x}>{i === 0 ? "" : i === 2 ? " e " : ", "}<a href={x}>{["ocorrências por prioridade", "acionamentos de meios", "ocorrências por tipologia"][i]}</a></span>)}, lidos a {dataLonga(d.atualizado.slice(0, 10))}. Os dados das urgências estão em <Link href="/urgencias">Urgências hospitalares</Link>.
        </p>
      </div>
    </Pagina>
  );
}
