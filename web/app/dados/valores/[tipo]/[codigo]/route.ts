/**
 * Todos os valores de um território (o mais recente de cada indicador), para as páginas que
 * comparam dois concelhos, dois distritos ou duas regiões. Um ficheiro estático por território,
 * gerado na compilação, compacto:
 * id do indicador → [valor, período, posição, de quantos, valor do país, soma feita pelo Lusómetro].
 */
import { concelhos, DISTRITOS, regioesNuts3, valoresDaRegiao, valoresDoConcelho, valoresDoDistrito, type ValorTerritorio } from "@/lib/territorio";

export const dynamic = "force-static";
export const dynamicParams = false;

export async function generateStaticParams() {
  return [
    ...(await concelhos()).map((c) => ({ tipo: "concelho", codigo: c.codigo })),
    ...DISTRITOS.map((d) => ({ tipo: "distrito", codigo: d.codigo })),
    ...(await regioesNuts3()).map((r) => ({ tipo: "regiao", codigo: r.codigo })),
  ];
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ tipo: string; codigo: string }> }) {
  const { tipo, codigo } = await params;
  const lista: ValorTerritorio[] = tipo === "concelho" ? valoresDoConcelho(codigo) : tipo === "distrito" ? valoresDoDistrito(codigo) : valoresDaRegiao(codigo);
  const valores: Record<string, [number, string, number, number, number | null, 0 | 1]> = {};
  for (const v of lista) valores[v.indicador.id] = [v.valor, v.periodo, v.posicao, v.de, v.total, v.soma ? 1 : 0];
  return Response.json({ tipo, codigo, valores });
}
