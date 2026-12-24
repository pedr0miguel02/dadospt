import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Pagina } from "@/components/Pagina";
import { PaginaContratos } from "@/components/contratos/PaginaContratos";
import { dadosContratos } from "@/lib/contratos";
import { concelhos } from "@/lib/territorio";

import "../parlamento/parlamento.css";
import "../presidente/presidente.css";
import "../orcamento/orcamento.css";
import "./contratos.css";
import "./lupa/lupa.css";
import "@/components/territorio/territorio.css";

export function generateMetadata(): Metadata {
  const ano = dadosContratos()?.anos.at(-1)?.ano;
  return {
    title: ano ? `Contratos públicos em ${ano}` : "Contratos públicos",
    description: "Os contratos públicos registados no Portal BASE: o valor, o ajuste direto, as entidades que mais contratam, as empresas que mais recebem, os maiores contratos e cada câmara municipal, desde 2012.",
    alternates: { canonical: "/contratos" },
  };
}

export default async function Contratos() {
  const d = dadosContratos();
  if (!d) notFound();
  return (
    <Pagina>
      <PaginaContratos dados={d} a={d.anos[d.anos.length - 1]} concelhos={await concelhos()} />
    </Pagina>
  );
}
