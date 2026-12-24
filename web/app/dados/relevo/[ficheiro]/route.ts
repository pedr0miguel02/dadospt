/** O continente em quadrados de 750 metros (pais.json) e cada pedaço de terreno em três dimensões. Estáticos. */
import { blocos, grelhaPais } from "@/lib/relevoDados";

export const dynamic = "force-static";
export const dynamicParams = false;

export const generateStaticParams = () => [{ ficheiro: "pais.json" }, ...Object.keys(blocos()).map((c) => ({ ficheiro: `${c}.json` }))];

export async function GET(_pedido: Request, { params }: { params: Promise<{ ficheiro: string }> }) {
  const f = (await params).ficheiro.replace(/\.json$/, ""), d = f === "pais" ? grelhaPais() : blocos()[f];
  return d ? Response.json(d) : new Response("Sem dados", { status: 404 });
}
