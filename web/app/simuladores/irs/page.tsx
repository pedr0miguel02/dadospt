import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { SimuladorIrs } from "@/components/simuladores/Irs";
import { OutrosSimuladores } from "@/components/simuladores/Outros";
import { numero } from "@/lib/formato";
import { PARAMETROS } from "@/lib/irsCalc";
import { SetaMetodo } from "@/components/simuladores/SetaMetodo";

import { PartilharPagina } from "@/components/PartilharPagina";
import { ComPartilha } from "@/components/simuladores/PartilharResultado";
export const metadata: Metadata = {
  title: "Simulador do IRS 2025 (entrega em 2026) e 2026",
  description:
    "Calcule o IRS dos rendimentos de 2025, a entregar em 2026, e de 2026: rendimento coletável, escalão, deduções à coleta, IRS Jovem, mínimo de existência e o reembolso, com a tributação conjunta e a separada lado a lado.",
  alternates: { canonical: "/simuladores/irs" },
};

const CIRS = "https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/cirs_rep/Pages/codigo-do-irs-indice.aspx";

export default function Irs() {
  const cartao = { titulo: "IRS: reembolso ou pagamento", endereco: "lusometro.pt/simuladores/irs", ficheiro: "simulador-irs" };
  const a = PARAMETROS[2025];
  const b = PARAMETROS[2026];
  return (
    <Pagina>
      <div className="pagina-sim">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/simuladores" className="caminho-tema"><IconeTema tema="simuladores" tamanho={16} />Simuladores</Link>
          </nav>
          <PartilharPagina simulador={cartao} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="irs" tamanho={72} classe="tema-icone" />
          <h1>IRS</h1>
          <p className="tema-resumo">
            O IRS dos rendimentos de 2025, a entregar entre abril e junho de 2026, e já o de 2026: o imposto do ano, as deduções e
            quanto vem de reembolso (ou falta pagar), com as regras do Código do IRS.
          </p>
        </header>

        <ComPartilha simulador={cartao}><SimuladorIrs /></ComPartilha>

        <details className="sim-secao sim-metodo">
          <summary><h2 id="sim-metodo">Como se calcula</h2><SetaMetodo /></summary>
          <div className="sim-notas-texto">
            <ul>
              <li>
                <strong>Rendimento coletável.</strong> Ao rendimento bruto tira-se a dedução específica de cada titular: 8,54 vezes o
                IAS ({numero(8.54 * a.ias, 2)} € em 2025, {numero(8.54 * b.ias, 2)} € em 2026), ou as contribuições para a Segurança
                Social, se forem maiores (artigos 25.º e 53.º). A parte isenta pelo IRS Jovem não entra, mas conta para a taxa.
              </li>
              <li>
                <strong>Mínimo de existência.</strong> Para quem ganha pouco, abate-se ainda um montante que vai descendo com o
                rendimento, para que o salário mínimo não pague IRS. O valor de referência é de {numero(a.minimoExistencia, 0)} € em
                2025 e {numero(b.minimoExistencia, 0)} € em 2026 (artigo 70.º).
              </li>
              <li>
                <strong>Coleta.</strong> A parte do rendimento coletável até ao fim do maior escalão que nele cabe paga a taxa média
                desse escalão; o resto paga a taxa do escalão seguinte (artigo 68.º). Na tributação conjunta, a conta faz-se com
                metade do rendimento do casal e multiplica-se por dois. Acima de 80 000 € há a taxa adicional de solidariedade.
              </li>
              <li>
                <strong>Deduções à coleta.</strong> Dependentes (600 € cada; 726 € até 3 anos; 900 € do segundo em diante até 6
                anos), ascendentes, despesas gerais familiares e, com um limite global que desce com o rendimento, saúde, educação,
                renda da casa, lares, IVA das faturas e PPR (artigos 78.º a 78.º-F e 84.º; artigo 21.º do Estatuto dos Benefícios
                Fiscais). A renda da casa sobe por fases até 2027: até {a.rendaLimite} € em 2025 e {b.rendaLimite} € em 2026, e mais
                para rendimentos baixos (Lei n.º 36/2024).
              </li>
              <li>
                <strong>Tributação separada.</strong> Cada um entrega a sua declaração; as deduções do agregado dividem-se ao meio,
                com metade dos limites. O simulador reparte as despesas do agregado em partes iguais.
              </li>
              <li>
                Ficam de fora os rendimentos de trabalho independente, de rendas e de capitais, as pessoas com deficiência, os
                residentes nos Açores e na Madeira (com taxas próprias) e algumas deduções menos comuns (juros da casa de contratos
                até 2011, pensões de alimentos, despesas de educação no interior, entre outras). O valor exato é o da liquidação da
                AT.
              </li>
              <li>
                Em 2026, as taxas são as que a AT publica para 2026 (artigo 68.º na redação do Decreto-Lei n.º 212/2026), com os
                escalões atualizados em 3,51 %. Como os rendimentos de 2026 só se declaram em 2027, a lei ainda pode mudar.
              </li>
            </ul>
            <p className="sim-fonte">
              Fontes: <a href={a.fonte}>Autoridade Tributária e Aduaneira, {a.fonteNome}</a>;{" "}
              <a href={b.fonte}>{b.fonteNome}</a>; <a href={CIRS}>Código do IRS no Portal das Finanças</a>.
            </p>
          </div>
        </details>

        <OutrosSimuladores atual="/simuladores/irs" />
      </div>
    </Pagina>
  );
}
