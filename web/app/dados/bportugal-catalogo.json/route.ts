/**
 * Catálogo dos indicadores do Banco de Portugal sem página própria
 * (catalogo/bportugal-indicadores.json, só os que entram no site). Ficheiro estático, pedido pela
 * página de cada indicador e pelas listas. Ver lib/bportugal.ts.
 */
import { catalogoBPortugal } from "@/lib/catalogoBPortugal";

export const dynamic = "force-static";

export function GET() {
  return Response.json(catalogoBPortugal());
}
