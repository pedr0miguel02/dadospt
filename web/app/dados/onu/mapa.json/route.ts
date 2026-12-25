/** O mundo visto do Polo Norte, para pintar uma votação. Estático. */
import { mapaPolar } from "@/lib/onuVotos";

export const dynamic = "force-static";

export function GET() {
  return Response.json(mapaPolar());
}
