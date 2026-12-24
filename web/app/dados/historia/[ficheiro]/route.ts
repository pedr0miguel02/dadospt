/** Os imóveis classificados e o contorno do mundo, para a página da história. Estáticos. */
import { monumentos, mundoLinhas } from "@/lib/historiaDados";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => [{ ficheiro: "monumentos.json" }, { ficheiro: "mundo.json" }];

export async function GET(_pedido: Request, { params }: { params: Promise<{ ficheiro: string }> }) {
  const d = (await params).ficheiro === "mundo.json" ? mundoLinhas() : monumentos();
  return d ? Response.json(d) : new Response("Sem dados", { status: 404 });
}
