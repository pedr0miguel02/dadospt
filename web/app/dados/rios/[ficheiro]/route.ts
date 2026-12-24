/** A rede dos rios e o estado das águas, para os mapas da página dos rios. Estáticos. */
import { estado, redeTexto } from "@/lib/riosDados";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => [{ ficheiro: "rede.json" }, { ficheiro: "estado.json" }];

export async function GET(_pedido: Request, { params }: { params: Promise<{ ficheiro: string }> }) {
  const d = (await params).ficheiro === "rede.json" ? redeTexto() : estado();
  return d ? Response.json(d) : new Response("Sem dados", { status: 404 });
}
