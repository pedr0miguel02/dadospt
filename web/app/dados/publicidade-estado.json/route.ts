/** Os planos de meios de cada campanha de publicidade do Estado: entidade, mês, valor e quanto recebeu cada meio. Estático. */
import { lerDados } from "@/lib/estradasDados";
import type { DadosPublicidade } from "@/lib/publicidade";

export const dynamic = "force-static";

export function GET() {
  const d = lerDados<DadosPublicidade>("temas/publicidade-estado.json");
  return d ? Response.json({ entidades: d.entidades, orgaos: d.orgaos, campanhas: d.campanhas }) : new Response("Sem dados", { status: 404 });
}
