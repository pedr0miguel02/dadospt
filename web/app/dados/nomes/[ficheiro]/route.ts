/** A lista completa dos nomes, para a procura da página dos nomes. Estática. */
import { dadosNomes } from "@/lib/nomesDados";

export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => [{ ficheiro: "nomes.json" }];

export async function GET() {
  const d = dadosNomes();
  return d ? Response.json(d) : new Response("Sem dados", { status: 404 });
}
