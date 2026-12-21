import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Pagina } from "@/components/Pagina";
import { PaginaContratos } from "@/components/contratos/PaginaContratos";
import { dadosContratos } from "@/lib/contratos";
import { numero } from "@/lib/formato";
import { concelhos } from "@/lib/territorio";

import "../../parlamento/parlamento.css";
import "../../presidente/presidente.css";
import "../../orcamento/orcamento.css";
import "../contratos.css";
import "../lupa/lupa.css";
import "@/components/territorio/territorio.css";

export const dynamicParams = false;

/** Os anos anteriores ao último (o último está em /contratos). */
export function generateStaticParams(): { ano: string }[] {
  const lista = dadosContratos()?.anos.slice(0, -1) ?? [];
  return lista.length ? lista.map((a) => ({ ano: String(a.ano) })) : [{ ano: "0" }];
}

export async function generateMetadata({ params }: { params: Promise<{ ano: string }> }): Promise<Metadata> {
  const { ano } = await params;
  // Os números do próprio ano na descrição, para cada ano ter uma descrição sua nos resultados da pesquisa
  const a = dadosContratos()?.anos.find((x) => String(x.ano) === ano);
  const valor = (v: number) => (v >= 1e9 ? `${numero(v / 1e9, 1)} mil milhões de euros` : `${numero(v / 1e6, 1)} milhões de euros`);
  return {
    title: `Contratos públicos em ${ano}`,
    description: a && a.n > 0
      ? `Em ${ano}, ${numero(a.n, 0)} contratos públicos registados no Portal BASE, no valor de ${valor(a.valor)} sem IVA, ${numero((a.ajuste_n / a.n) * 100, 0)} % por ajuste direto. As entidades que mais contratam, as empresas que mais recebem, os maiores contratos e cada câmara municipal.`
      : `Os contratos públicos registados no Portal BASE em ${ano}: valor, ajuste direto, entidades, empresas, maiores contratos e câmaras municipais.`,
    alternates: { canonical: `/contratos/${ano}` },
  };
}

export default async function ContratosAno({ params }: { params: Promise<{ ano: string }> }) {
  const { ano } = await params;
  const d = dadosContratos();
  const a = d?.anos.slice(0, -1).find((x) => String(x.ano) === ano);
  if (!d || !a) notFound();
  return (
    <Pagina>
      <PaginaContratos dados={d} a={a} concelhos={await concelhos()} />
    </Pagina>
  );
}
