/** A grelha das profundidades do mar, para o mapa da página do mar. Estática. */
import { fundoTexto } from "@/lib/marDados";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => [{ ficheiro: "fundo.json" }];

export async function GET() {
  const d = fundoTexto();
  return d ? Response.json(d) : new Response("Sem dados", { status: 404 });
}
