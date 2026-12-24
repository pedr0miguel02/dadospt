/** A evolução dos indicadores da Segurança Social em cada concelho. Estático. */
import { evolucaoSeguranca } from "@/lib/segurancaSocial";

export const dynamic = "force-static";

export async function GET() {
  return Response.json(evolucaoSeguranca());
}
