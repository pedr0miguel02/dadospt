/**
 * Catálogo dos indicadores do BCE, da Comissão Europeia, do SNS, da OCDE e do Banco Mundial sem
 * página própria (catalogo/fontes-indicadores.json, só os que entram no site). Ficheiro estático,
 * pedido pela página de cada indicador e pelas listas. Ver lib/bportugal.ts.
 */
import { catalogoFontes } from "@/lib/catalogoBPortugal";

export const dynamic = "force-static";

export function GET() {
  return Response.json(catalogoFontes());
}
