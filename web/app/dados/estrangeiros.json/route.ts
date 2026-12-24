/** Os estrangeiros de cada concelho por nacionalidade, para o mapa das migrações. Estático. */
import { dadosEstrangeiros } from "@/lib/estrangeiros";

export const dynamic = "force-static";

export function GET() {
  return Response.json(dadosEstrangeiros()?.lugares ?? {});
}
