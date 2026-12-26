/** Os órgãos de comunicação social com registo ativo, as entidades que os detêm e as suas contas. As pessoas singulares não têm nome. Estático. */
import { dadosMedia } from "@/lib/comunicacaoSocialDados";

export const dynamic = "force-static";

export function GET() {
  const d = dadosMedia();
  if (!d) return new Response("Sem dados", { status: 404 });
  return Response.json({ orgaos: d.orgaos, empresas: d.empresas.map(({ n, d: q, c, g, m, p }) => ({ n, d: q, c, g, m, p })) });
}
