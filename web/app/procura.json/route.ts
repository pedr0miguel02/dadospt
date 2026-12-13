/** O índice da caixa «Procurar» (ver lib/procura.ts). Gerado na compilação: é um ficheiro estático. */
import { indiceProcura } from "@/lib/procura";

export const dynamic = "force-static";

export async function GET() {
  return Response.json(await indiceProcura());
}
