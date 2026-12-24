/**
 * Valores por distrito de cada indicador, para a página Distritos (carregados só quando se escolhe
 * o indicador). Ficheiros estáticos gerados na compilação.
 */
import { lerDistritos } from "@/lib/dados";
import { indicadoresTerritorio } from "@/lib/territorio";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return indicadoresTerritorio("distritos").map((x) => ({ id: x.id }));
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = lerDistritos(id);
  if (!d) return new Response("Indicador não encontrado", { status: 404 });
  return Response.json(d);
}
