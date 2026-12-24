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
  title: "Quando se liga para o 112: chamadas, motivos e meios do INEM, dia a dia",
  description: "As chamadas para o 112 encaminhadas para o INEM em cada dia desde 2016, por prioridade, os motivos mês a mês desde 2013, e as saídas de ambulâncias, viaturas médicas e helicópteros.",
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
          <h1>Quando se liga para o 112</h1>
          <p className="tema-resumo">{/^s[áa]b|^dom/.test(diaSemana(d.fim)) ? "No" : "Na"} {diaSemana(d.fim)}, {extenso(d.fim)}, passaram pelo INEM {t[t.length - 1]!.toLocaleString("pt-PT", { useGrouping: "always" })} chamadas. Os motivos, a gravidade e quem saiu para a rua, desde 2016.</p>
        </header>
        <Emergencia d={d} anos={anos} porAno={Object.fromEntries(MEIOS.map((m) => [m.id, porAno(d, d.meios[m.id], anos)]))} frases={<section aria-labelledby="eme-frases"><TituloSeccao id="eme-frases">O que as chamadas mostram</TituloSeccao><Analise itens={analiseEmergencia(d)} /></section>} />
        <p className="parlamento-nota nota-fim">
          Fonte: Portal da Transparência do SNS, com dados do INEM: {Object.values(d.urls).map((x, i) => <span key={x}>{i === 0 ? "" : i === 2 ? " e " : ", "}<a href={x}>{["ocorrências por prioridade", "acionamentos de meios", "ocorrências por tipologia"][i]}</a></span>)}, lidos a {dataLonga(d.atualizado.slice(0, 10))}. O que acontece à chegada ao hospital está em <Link href="/urgencias">As urgências, dia a dia</Link>.
        </p>
      </div>
    </Pagina>
  );
}
