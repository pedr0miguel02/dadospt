import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Pagina } from "@/components/Pagina";
import { PaginaOrcamento } from "@/components/orcamento/PaginaOrcamento";
import { dadosOrcamento } from "@/lib/orcamento";

import "../parlamento/parlamento.css";
import "../presidente/presidente.css";
import "./orcamento.css";

export function generateMetadata(): Metadata {
  const ano = dadosOrcamento()?.orcamentos[0]?.ano;
  return {
    title: ano ? `Orçamento do Estado para ${ano}: votos de cada partido` : "Orçamento do Estado",
    description: "Votação do Orçamento do Estado na Assembleia da República, propostas de alteração de cada partido e votação das propostas, despesa por área, saldo e dívida previstos.",
    alternates: { canonical: "/orcamento" },
  };
}

export default function Orcamento() {
  const d = dadosOrcamento();
  if (!d) notFound();
  return (
    <Pagina>
      <PaginaOrcamento dados={d} o={d.orcamentos[0]} />
    </Pagina>
  );
}
