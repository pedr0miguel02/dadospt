import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Alertas } from "@/components/alertas/Alertas";
import { Analise } from "@/components/Analise";
import { IconeTema } from "@/components/IconeTema";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { analiseAlertas, dadosAlertas, magra, nomesPaises, umAnoAntes } from "@/lib/alertas";
import { cartaoAlertas } from "@/lib/cartoes/pais";
import { dataLonga } from "@/lib/periodos";

import "../parlamento/parlamento.css";
import "./alertas.css";

export const metadata: Metadata = {
  title: "Alertas alimentares: produtos com risco distribuídos em Portugal",
  description: "Notificações da rede europeia de alerta rápido (RASFF) sobre alimentos distribuídos em Portugal ou de origem portuguesa: produto, motivo, risco e país de origem.",
  alternates: { canonical: "/alertas-alimentares" },
};

export default function PaginaAlertas() {
  const d = dadosAlertas();
  if (!d) notFound();
  const hoje = d.lido.slice(0, 10), desde = umAnoAntes(hoje), nomes = nomesPaises(d.notificacoes), conta = (papel: number) => { const m = new Map(d.ue.meses.map((x) => [x, 0])); for (const n of d.notificacoes) if (n.pt & papel) m.set(n.d.slice(0, 7), (m.get(n.d.slice(0, 7)) ?? 0) + 1); return d.ue.meses.map((x) => m.get(x) ?? 0); };
  return (
    <Pagina>
      <div className="pagina-alertas">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/temas/saude">Saúde</Link></nav>
          <PartilharPagina cartao={cartaoAlertas(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="alertas-alimentares" tamanho={72} classe="tema-icone" />
          <h1>Alertas alimentares</h1>
          <p className="tema-resumo">Alimentos e embalagens com risco para a saúde, comunicados na rede europeia de alerta rápido (RASFF), que envolvem Portugal.</p>
        </header>
        <Alertas recentes={d.notificacoes.filter((n) => n.d > desde).map(magra)} nomes={nomes} meses={{ m: d.ue.meses, pt: { 1: conta(1), 2: conta(2), 4: conta(4) }, ue: d.ue.numero }} />
        <section className="ral-seccao" aria-labelledby="ral-frases"><TituloSeccao id="ral-frases" fonte="Comissão Europeia, RASFF Window">Resumo dos últimos doze meses</TituloSeccao><Analise itens={analiseAlertas(d, nomes)} /></section>
        <p className="parlamento-nota nota-fim">
          Fonte: Comissão Europeia, <a href={d.url}>RASFF Window</a>, lida a {dataLonga(hoje)}. Em Portugal, a rede é acompanhada pela Direção‑Geral de Alimentação e Veterinária (DGAV). As retiradas de produtos do mercado são anunciadas pelas autoridades nacionais e pelos fabricantes.
        </p>
      </div>
    </Pagina>
  );
}
