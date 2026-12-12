/**
 * Lista de todos os indicadores sem página própria (catálogo do INE, ver lib/ine.ts e
 * pipeline/pipeline/catalogo_ine.py), com o tema do site de cada subtema e os que já têm página
 * no site, e os do Eurostat e do Banco de Portugal (ver lib/catalogoEurostat.ts e lib/catalogoBPortugal.ts). Gerado na compilação: é um ficheiro estático, pedido pela procura, pela página Todos os
 * indicadores e pela página de cada indicador.
 */
import { catalogoINE, codigosNoSite, explicacoesINE, gruposNoSite, TEMA_POR_CODIGO, temaDoSite } from "@/lib/catalogoIne";
import { itensBPortugal, itensFontes } from "@/lib/catalogoBPortugal";
import { itensEurostat } from "@/lib/catalogoEurostat";

export const dynamic = "force-static";

export function GET() {
  const c = catalogoINE();
  return Response.json({
    ...c,
    temasSite: c.subtemas.map(([tema, sub]) => temaDoSite(tema, sub)),
    temasCodigo: TEMA_POR_CODIGO,
    noSite: Object.fromEntries([...codigosNoSite()].map(([codigo, p]) => [codigo, [p.slug, p.nome]])),
    gruposNoSite: Object.fromEntries([...gruposNoSite()].map(([chave, p]) => [chave, [p.slug, p.nome]])),
    // Indicadores do Eurostat sem página própria (ver lib/catalogoEurostat.ts)
    eurostat: itensEurostat(),
    // ... e os do Banco de Portugal (ver lib/catalogoBPortugal.ts)
    bportugal: itensBPortugal(),
    // ... e os do BCE, da Comissão Europeia, do SNS, da OCDE e do Banco Mundial
    outras: itensFontes(),
    // O que é cada indicador do INE sem página própria (catalogo/ine-explicacoes.json)
    explicacoes: explicacoesINE(),
  });
}
