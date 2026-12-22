/** Todos os títulos e todas as entidades do Portal da Transparência da ERC, em forma compacta, para a página dos donos dos media. Estático. */
import { dadosMedia } from "@/lib/media";

export const dynamic = "force-static";

export function GET() {
  const d = dadosMedia();
  return d ? Response.json({ meios: d.meios, entidades: d.entidades, distritos: d.distritos }) : new Response("Sem dados", { status: 404 });
}
