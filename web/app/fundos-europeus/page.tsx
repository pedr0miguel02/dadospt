import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Pagina } from "@/components/Pagina";
import { PaginaFundos } from "@/components/fundos/PaginaFundos";
import { dadosFundos } from "@/lib/fundos";
import { concelhos } from "@/lib/territorio";

import "../parlamento/parlamento.css";
import "../orcamento/orcamento.css";
import "../contratos/contratos.css";
import "./fundos.css";

export const metadata: Metadata = {
  title: "Fundos europeus: PRR e Portugal 2030",
  description: "Valores aprovados e pagos pelo Plano de Recuperação e Resiliência e pelo Portugal 2030, por área, por programa e em cada um dos 308 concelhos.",
  alternates: { canonical: "/fundos-europeus" },
};

export default async function FundosEuropeus() {
  const d = dadosFundos();
  if (!d) notFound();
  return (
    <Pagina>
      <PaginaFundos dados={d} concelhos={await concelhos()} />
    </Pagina>
  );
}
