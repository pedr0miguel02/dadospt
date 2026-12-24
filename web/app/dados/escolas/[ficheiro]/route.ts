/** As escolas de cada concelho com todos os valores, e os pontos de cada nível de ensino para o desenho. Estáticos. */
import { dadosEscolas, escolasDoConcelho, pontosEscolas } from "@/lib/escolas";
import { NIVEIS_ESCOLA, type NivelEscola } from "@/lib/escolasTipos";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  const d = dadosEscolas();
  return [...NIVEIS_ESCOLA.map((n) => ({ ficheiro: `${n.id}.json` })), ...Object.keys(d?.concelhos ?? {}).map((c) => ({ ficheiro: `${c}.json` }))];
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ ficheiro: string }> }) {
  const f = (await params).ficheiro.replace(/\.json$/, ""), d = dadosEscolas();
  if (!d) return new Response("Sem dados", { status: 404 });
  return Response.json(/^\d{4}$/.test(f) ? escolasDoConcelho(d, f) : pontosEscolas(d, f as NivelEscola));
}
