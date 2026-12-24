import type { Metadata } from "next";

import Link from "@/components/Ligacao";
import { PaginaSimulador } from "@/components/simuladores/PaginaSimulador";
import { SimuladorRecibos } from "@/components/simuladores/RecibosVerdes";

export const metadata: Metadata = {
  title: "Simulador de recibos verdes: quanto fica depois do IRS, do IVA e da Segurança Social",
  description: "Quanto ganha quem passa recibos verdes em 2026: retenção na fonte, IVA, contribuições para a Segurança Social, IRS do ano e o que entra na conta.",
  alternates: { canonical: "/simuladores/recibos-verdes" },
};

export default function Recibos() {
  return (
    <PaginaSimulador caminho="recibos-verdes" titulo="Recibos verdes" simulador={<SimuladorRecibos />}
      resumo="Do valor passado num recibo saem a Segurança Social, o IRS e, acima de 15 000 € por ano, o IVA que o cliente paga. O simulador mostra o que fica, no recibo e no ano."
      metodo={<>
        <ul>
          <li><strong>IVA.</strong> Quem fatura até 15 000 € por ano está isento (artigo 53.º do Código do IVA). Acima, a taxa normal é 23 % no continente, 22 % na Madeira e 16 % nos Açores.</li>
          <li><strong>Retenção na fonte.</strong> 23 % nas profissões da lista do artigo 151.º do Código do IRS e 11,5 % nos outros serviços (artigo 101.º). Dispensada a quem prevê faturar até 15 000 € no ano.</li>
          <li><strong>Segurança Social.</strong> 21,4 % sobre 70 % do valor dos serviços, com o mínimo de 20 € por mês e a base máxima de 12 IAS (6 445,56 €). Nada nos primeiros 12 meses de atividade. Com ordenado de pelo menos um IAS, só paga pela parte do rendimento relevante acima de quatro IAS (2 148,52 €).</li>
          <li><strong>IRS.</strong> No regime simplificado são tributados 75 % dos rendimentos das profissões da lista e 35 % dos outros serviços (artigo 31.º), metade disso no primeiro ano e três quartos no segundo, se não houver ordenado nem pensão. Aplicam-se os escalões de 2026, o mínimo de existência e a dedução de 250 € das despesas gerais.</li>
          <li><strong>Despesas.</strong> É preciso justificar 15 % do que se fatura; 4 587,09 € contam sem documentos.</li>
        </ul>
        <p>A conta não inclui o acerto trimestral da Segurança Social: as contribuições de cada trimestre calculam-se com o que se faturou no trimestre anterior.</p>
        <p className="sim-fonte">Fontes: <a href="https://info.portaldasfinancas.gov.pt/pt/informacao_fiscal/codigos_tributarios/cirs_rep/Pages/irs101.aspx" rel="external">Autoridade Tributária, Código do IRS</a>, <a href="https://www.gov.pt/guias/trabalhar-por-conta-propria-guia-para-trabalhadores-independentes/obrigacoes-fiscais-e-pagamentos-impostos-e-contribuicoes" rel="external">gov.pt, guia do trabalhador independente</a> e Segurança Social. Ver também o <Link href="/simuladores/irs">simulador do IRS</Link>.</p>
      </>} />
  );
}
