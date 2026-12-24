/** A água da torneira em todos os concelhos, para a página própria. Estático. */
import { dadosAgua } from "@/lib/agua";

export const dynamic = "force-static";

export function GET() {
  const d = dadosAgua();
  return d ? Response.json({ concelhos: d.concelhos, segura: d.segura }) : new Response("Sem dados", { status: 404 });
}
