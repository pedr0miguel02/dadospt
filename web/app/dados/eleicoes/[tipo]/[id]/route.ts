/**
 * Resultados por concelho de cada eleição, para as páginas das eleições: só se carregam quando
 * fazem falta (mapa dos concelhos, um concelho escolhido, outro ano das autárquicas). Ficheiros
 * estáticos gerados na compilação.
 */
import { autarquicas, nacionais, TIPOS, type TipoNacional } from "@/lib/eleicoes";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return TIPOS.flatMap((tipo) =>
    (tipo === "autarquicas" ? autarquicas().eleicoes : nacionais(tipo).eleicoes).map((e) => ({ tipo, id: e.id })),
  );
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ tipo: string; id: string }> }) {
  const { tipo, id } = await params;
  if (tipo === "autarquicas") {
    const e = autarquicas().eleicoes.find((x) => x.id === id);
    if (!e) return new Response("Eleição não encontrada", { status: 404 });
    return Response.json({ id: e.id, data: e.data, pagina: e.pagina, CM: e.orgaos.CM.concelhos, AM: e.orgaos.AM.concelhos });
  }
  const e = nacionais(tipo as TipoNacional).eleicoes.find((x) => x.id === id);
  if (!e) return new Response("Eleição não encontrada", { status: 404 });
  return Response.json({ concelhos: e.concelhos });
}
