import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PaginaPais } from "@/components/europa/PaginaPais";
import { Pagina } from "@/components/Pagina";
import { fichaPais } from "@/lib/paises";
import { PAISES_UE, paisPorSlug } from "@/lib/paisesUE";

import "../pais.css";

type Params = { params: Promise<{ pais: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return PAISES_UE.map((p) => ({ pais: p.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { pais } = await params;
  const p = paisPorSlug(pais);
  if (!p) return {};
  const f = fichaPais(p.codigo);
  return {
    title: `${p.nome} na União Europeia`,
    description: `${p.nome}: bandeira, território, capital${f?.capital ? ` (${f.capital})` : ""}, moeda, adesão à UE e o lugar ${p.de} em cada indicador europeu, com Portugal e a média da UE.`,
    alternates: { canonical: `/europa/${p.slug}` },
  };
}

export default async function PaginaDoPais({ params }: Params) {
  const { pais } = await params;
  const p = paisPorSlug(pais);
  if (!p) notFound();
  return (
    <Pagina>
      <PaginaPais pais={p} />
    </Pagina>
  );
}
