import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Analise } from "@/components/Analise";
import { Carteira, Esforco, Evolucao } from "@/components/empresas-estado/Estado";
import { Lista } from "@/components/empresas-estado/Lista";
import { Retrato } from "@/components/empresas-estado/Retrato";
import { IconeTema } from "@/components/IconeTema";
import Link from "@/components/Ligacao";
import { Pagina } from "@/components/Pagina";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoEmpresasEstado } from "@/lib/cartoes/novas";
import { analiseEmpresasEstado, bolhas, dadosEmpresasEstado } from "@/lib/empresasEstadoDados";
import { dataLonga } from "@/lib/periodos";

import "../parlamento/parlamento.css";
import "@/components/empresas-estado/lista.css";
import "./empresasEstado.css";

export const metadata: Metadata = {
  title: "Empresas do Estado",
  description: "Lucros e prejuízos, trabalhadores, dívidas e dinheiro recebido do Estado de cada uma das empresas públicas portuguesas, como a CP, a TAP, a RTP, a Caixa Geral de Depósitos e os hospitais, desde 2020.",
  alternates: { canonical: "/empresas-do-estado" },
};

export default function PaginaEmpresasEstado() {
  const d = dadosEmpresasEstado();
  if (!d) notFound();
  const b = bolhas(d), CFP = "Conselho das Finanças Públicas", nomes = Object.fromEntries(d.empresas.map((e) => [e.id, e.curto])), ult = d.relatorios.at(-1)!;
  return (
    <Pagina>
      <div className="pagina-ees">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho"><Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/eleicoes">Política</Link></nav>
          <PartilharPagina cartao={cartaoEmpresasEstado(d)} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="empresas-do-estado" tamanho={72} classe="tema-icone" />
          <h1>Empresas do Estado</h1>
          <p className="tema-resumo">Contas, trabalhadores e dinheiro recebido do Estado de cada uma das {d.empresas.length} empresas e grupos do Estado, com uma ficha por empresa.</p>
        </header>
        <Retrato anos={d.anos} setores={d.setores} empresas={b} fonte={CFP} />
        <Lista anos={d.anos} setores={d.setores} empresas={b} fonte={CFP} />
        <Evolucao ev={d.evolucao} fonte={CFP} provisorio={d.intercalar.ano} />
        <Esforco d={{ esforco: d.esforco, destino: d.destino }} nomes={nomes} fonte={`${CFP}, com dados do Ministério das Finanças`} />
        <Carteira c={d.carteira} data={dataLonga(d.carteira.data)} fonte="Entidade do Tesouro e Finanças" />
        <section className="ees-seccao" aria-labelledby="ees-frases"><TituloSeccao id="ees-frases" fonte={CFP}>Principais resultados</TituloSeccao><Analise itens={analiseEmpresasEstado(d)} /></section>
        <p className="parlamento-nota nota-fim">
          Fontes: Conselho das Finanças Públicas, relatórios do setor empresarial do Estado de {d.relatorios.map((r, i) => <span key={r.url}>{i ? (i === d.relatorios.length - 1 ? " e " : ", ") : ""}<a href={r.url}>{r.anos[0]}‑{r.anos.at(-1)}</a></span>)} e <a href={d.intercalar.url}>relatório intercalar de {d.intercalar.ano}</a>; Entidade do Tesouro e Finanças, <a href="https://dados.gov.pt/pt/datasets/carteira-de-participacoes-do-estado/">carteira de participações do Estado</a>. As contas de cada empresa vão até {ult.anos.at(-1)}: as de {d.intercalar.ano} só foram publicadas por setor. Lidos a {dataLonga(d.atualizado.slice(0, 10))}.
        </p>
      </div>
    </Pagina>
  );
}
