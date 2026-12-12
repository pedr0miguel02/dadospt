import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Pagina } from "@/components/Pagina";
import { PaginaOrcamento } from "@/components/orcamento/PaginaOrcamento";
import { dadosOrcamento } from "@/lib/orcamento";

import "../../parlamento/parlamento.css";
import "../../presidente/presidente.css";
import "../orcamento.css";

export const dynamicParams = false;

/** Os Orçamentos anteriores ao último (o último está em /orcamento). */
export function generateStaticParams(): { ano: string }[] {
  const lista = dadosOrcamento()?.orcamentos.slice(1) ?? [];
  return lista.length ? lista.map((o) => ({ ano: String(o.ano) })) : [{ ano: "0" }];
}

export async function generateMetadata({ params }: { params: Promise<{ ano: string }> }): Promise<Metadata> {
  const { ano } = await params;
  return {
    title: `Orçamento do Estado para ${ano}: como vota cada partido`,
    description: `A votação do Orçamento do Estado para ${ano} e das propostas de alteração de cada partido na Assembleia da República.`,
    alternates: { canonical: `/orcamento/${ano}` },
  };
}

export default async function OrcamentoAno({ params }: { params: Promise<{ ano: string }> }) {
  const { ano } = await params;
  const d = dadosOrcamento();
  const o = d?.orcamentos.slice(1).find((x) => String(x.ano) === ano);
  if (!d || !o) notFound();
  return (
    <Pagina>
      <PaginaOrcamento dados={d} o={o} />
    </Pagina>
  );
}
