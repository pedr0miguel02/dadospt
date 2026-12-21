/** As fichas das entidades e das empresas de «Contratos à lupa», em partes, e o índice da procura. */
import { dadosRede, fichasEmpresas, fichasEntidades } from "@/lib/lupa";
import { FATIAS, fatiaDe } from "@/lib/lupaTipos";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return ["indice", "rede", ...(["e", "m"] as const).flatMap((t) => Array.from({ length: FATIAS[t] }, (_, k) => `${t}-${k}`))].map((x) => ({ fatia: `${x}.json` }));
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ fatia: string }> }) {
  const nome = (await params).fatia.replace(/\.json$/, "");
  if (nome === "rede") return Response.json(dadosRede());
  if (nome === "indice") {
    // [chave, nome, contratos]: primeiro as entidades, depois as empresas
    const lista = (o: Record<string, { n: string; t: [number, number] }>) => Object.entries(o).sort((a, b) => b[1].t[0] - a[1].t[0]).map(([k, f]) => [k, f.n, f.t[0]]);
    return Response.json({ e: lista(fichasEntidades()), m: lista(fichasEmpresas()) });
  }
  const [t, k] = nome.split("-") as ["e" | "m", string];
  const todas: Record<string, unknown> = t === "e" ? fichasEntidades() : fichasEmpresas();
  return Response.json(Object.fromEntries(Object.entries(todas).filter(([c]) => fatiaDe(c, FATIAS[t]) === Number(k))));
}
