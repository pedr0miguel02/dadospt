import type { Metadata } from "next";

import { IndicadorEurostat } from "@/components/baseDados/IndicadorEurostat";
import { Pagina } from "@/components/Pagina";

/**
 * Página de qualquer indicador do Eurostat sem página própria no site
 * (/indicadores/eurostat?c=<código>): uma só página estática, que mostra a cópia guardada e
 * confirma os valores no Eurostat quando abre (ver components/baseDados/IndicadorEurostat.tsx).
 */
export const metadata: Metadata = {
  title: "Indicador",
  description: "Portugal e os outros países da União Europeia: valores oficiais mais recentes do Eurostat, gráfico e ficha técnica.",
  alternates: { canonical: "/indicadores/eurostat" },
  robots: { index: false, follow: true },
};

export default function VerIndicadorEurostat() {
  return (
    <Pagina>
      <IndicadorEurostat />
    </Pagina>
  );
}
