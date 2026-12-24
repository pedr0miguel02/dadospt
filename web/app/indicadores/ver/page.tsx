import type { Metadata } from "next";

import { IndicadorINE } from "@/components/baseDados/IndicadorINE";
import { Pagina } from "@/components/Pagina";

/**
 * Página de qualquer indicador sem página própria no site (/indicadores/ver?c=<código>): uma só
 * página estática, que pede os valores à fonte quando abre (ver components/baseDados/IndicadorINE.tsx).
 */
export const metadata: Metadata = {
  title: "Indicador",
  description: "Valores oficiais mais recentes, gráfico, mapa e ficha técnica do indicador.",
  alternates: { canonical: "/indicadores/ver" },
  robots: { index: false, follow: true },
};

export default function VerIndicador() {
  return (
    <Pagina>
      <IndicadorINE />
    </Pagina>
  );
}
