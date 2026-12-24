/** O banco de perguntas do «Acha que sabe?». Estático. */
import { perguntas } from "@/lib/acha";

export const dynamic = "force-static";

export async function GET() {
  return Response.json(await perguntas());
}
