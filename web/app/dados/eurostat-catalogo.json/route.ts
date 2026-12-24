/**
 * Catálogo dos indicadores do Eurostat sem página própria (catalogo/eurostat-indicadores.json, só
 * os que têm cópia guardada), com os nomes em português. Ficheiro estático, pedido pela página de
 * cada indicador e pelas listas. Ver lib/eurostat.ts.
 */
import { catalogoEurostat } from "@/lib/catalogoEurostat";
import { territorioDoEurostat } from "@/lib/catalogoIne";
import { codigosEurostatBase } from "@/lib/filtrosFonte";

export const dynamic = "force-static";

export function GET() {
  // Com o indicador do INE que tem os valores por região de cada um, quando o há
  return Response.json({ ...catalogoEurostat(), territorio: territorioDoEurostat(), comFiltros: codigosEurostatBase() });
}
