/** Todos os relatórios do Tribunal de Contas, para a parede, o mapa e a procura. Estático. */
import { relatoriosTC } from "@/lib/tribunalContas";

export const dynamic = "force-static";

export async function GET() {
  const d = await relatoriosTC();
  return d ? Response.json(d.linhas) : new Response("Sem dados", { status: 404 });
}
