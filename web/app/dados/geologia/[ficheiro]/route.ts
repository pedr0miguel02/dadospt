/** O mapa geológico, para a página da geologia. Estático. */
import { mapaGeologia } from "@/lib/chaoDados";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => [{ ficheiro: "mapa.json" }];

export async function GET() {
  const d = mapaGeologia();
  return d ? Response.json(d) : new Response("Sem dados", { status: 404 });
}
