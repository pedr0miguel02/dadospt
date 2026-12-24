/**
 * As contas de cada câmara, rubrica a rubrica (e as de todas juntas em "portugal.json"), para a árvore de
 * decomposição da receita e da despesa. Gerados na compilação (ficheiros estáticos); o navegador só pede o
 * da câmara que está a ver.
 */
import { codigosComDetalhe, detalheDaCamara, detalheDeTodas } from "@/lib/contasDetalhe";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  const codigos = codigosComDetalhe();
  return codigos.length ? [{ ficheiro: "portugal.json" }, ...codigos.map((c) => ({ ficheiro: `${c}.json` }))] : [{ ficheiro: "portugal.json" }];
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ ficheiro: string }> }) {
  const { ficheiro } = await params;
  const codigo = ficheiro.replace(/\.json$/, "");
  const d = codigo === "portugal" ? detalheDeTodas() : detalheDaCamara(codigo);
  if (!d) return new Response("Sem dados", { status: 404 });
  return Response.json(d);
}
