import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Pagina } from "@/components/Pagina";
import { PaginaFinancas } from "@/components/autarquias/PaginaFinancas";
import { dadosAutarquias, dadosContas, dadosFfd, dadosTrabalhadores } from "@/lib/autarquias";
import { concelhos } from "@/lib/territorio";

import "../parlamento/parlamento.css";
import "../orcamento/orcamento.css";
import "../contratos/contratos.css";
import "./camaras.css";
import "./contas.css";

export const metadata: Metadata = {
  title: "Finanças das câmaras: receitas, despesas, dívida e trabalhadores",
  description: "De onde vem e para onde vai o dinheiro de cada câmara municipal, os impostos municipais, a dívida, o prazo de pagamentos, os trabalhadores e o Fundo de Financiamento da Descentralização.",
  alternates: { canonical: "/financas-das-camaras" },
};

export default async function FinancasDasCamaras() {
  const d = dadosAutarquias();
  if (!d) notFound();
  return (
    <Pagina>
      <PaginaFinancas dados={d} concelhos={await concelhos()} trabalhadores={dadosTrabalhadores()} contas={dadosContas()} ffd={dadosFfd()} />
    </Pagina>
  );
}
