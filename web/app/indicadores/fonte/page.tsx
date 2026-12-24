import type { Metadata } from "next";

import { IndicadorBPortugal } from "@/components/baseDados/IndicadorBPortugal";
import { Pagina } from "@/components/Pagina";

/**
 * Página de qualquer indicador do BCE, da Comissão Europeia, do SNS, da OCDE ou do Banco Mundial
 * sem página própria no site (/indicadores/fonte?c=<id>): uma só página estática, que mostra a
 * cópia guardada (ver components/baseDados/IndicadorBPortugal.tsx).
 */
export const metadata: Metadata = {
  title: "Indicador",
  description: "Valores oficiais mais recentes, gráfico e ficha técnica do indicador.",
  alternates: { canonical: "/indicadores/fonte" },
  robots: { index: false, follow: true },
};

export default function VerIndicadorFonte() {
  return (
    <Pagina>
      <IndicadorBPortugal fonte="fontes" />
    </Pagina>
  );
}
