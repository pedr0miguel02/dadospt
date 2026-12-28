import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

import type { Metadata } from "next";

import { IndicadorINE } from "@/components/baseDados/IndicadorINE";
import { Pagina } from "@/components/Pagina";
import { lerMapa, pastaDados } from "@/lib/dados";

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

/** Os indicadores com mapa guardado («0012836», «0012836.regioes»): a página só pede ficheiros que existem. */
function mapasGuardados(): string[] {
  const pasta = path.join(pastaDados(), "mapas");
  if (!existsSync(pasta)) return [];
  return readdirSync(pasta).flatMap((f) => (/^ine\.\d{7}(\.regioes)?\.json$/.test(f) && lerMapa(f.slice(0, -5)) ? [f.slice(4, -5)] : [])).sort();
}

export default function VerIndicador() {
  return (
    <Pagina>
      <IndicadorINE mapasGuardados={mapasGuardados()} />
    </Pagina>
  );
}
