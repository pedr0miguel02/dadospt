import type { Metadata } from "next";

import { IndicadorBPortugal } from "@/components/baseDados/IndicadorBPortugal";
import { Pagina } from "@/components/Pagina";

/**
 * Página de qualquer indicador do Banco de Portugal sem página própria no site
 * (/indicadores/bportugal?c=<série>): uma só página estática, que mostra a cópia guardada e
 * confirma os valores no BPstat quando abre (ver components/baseDados/IndicadorBPortugal.tsx).
 */
export const metadata: Metadata = {
  title: "Indicador",
  description: "Valores oficiais mais recentes do Banco de Portugal, gráfico e ficha técnica.",
  alternates: { canonical: "/indicadores/bportugal" },
  robots: { index: false, follow: true },
};

export default function VerIndicadorBPortugal() {
  return (
    <Pagina>
      <IndicadorBPortugal />
    </Pagina>
  );
}
