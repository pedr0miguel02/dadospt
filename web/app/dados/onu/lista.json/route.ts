/** Todas as votações da ONU, para procurar. Estático. */
import { listaDeVotos } from "@/lib/onuVotos";

export const dynamic = "force-static";

export function GET() {
  return Response.json(listaDeVotos());
}
