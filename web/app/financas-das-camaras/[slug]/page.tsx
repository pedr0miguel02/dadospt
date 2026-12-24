import { deLugar } from "@/lib/lugares";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PaginaContasCamara } from "@/components/autarquias/PaginaContasCamara";
import { Pagina } from "@/components/Pagina";
import { anosLongos, codigosComContas } from "@/lib/contasLongas";
import { concelhos } from "@/lib/territorio";

import "@/components/eleicoes/eleicoes.css";
import "../../parlamento/parlamento.css";
import "../../orcamento/orcamento.css";
import "../../contratos/contratos.css";
import "../camaras.css";
import "../contas.css";

export const dynamicParams = false;

export async function generateStaticParams() {
  const com = new Set(codigosComContas());
  return (await concelhos()).filter((c) => com.has(c.codigo)).map((c) => ({ slug: c.slug }));
}

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const c = (await concelhos()).find((x) => x.slug === slug);
  if (!c) return {};
  const anos = anosLongos();
  return {
    title: `${c.nome}: as contas da câmara municipal`,
    description: `Receitas, despesas e investimento da câmara municipal ${deLugar(c.nome)} em cada ano, de ${anos[0]} a ${anos.at(-1)}: rubrica a rubrica, por tipo de obra, com o balanço, a dívida, o prazo de pagamentos e o que o Orçamento do Estado transfere.`,
    alternates: { canonical: `/financas-das-camaras/${slug}` },
  };
}

export default async function ContasDaCamara({ params }: Params) {
  const { slug } = await params;
  const c = (await concelhos()).find((x) => x.slug === slug);
  if (!c) notFound();
  return (
    <Pagina>
      <PaginaContasCamara concelho={c} />
    </Pagina>
  );
}
