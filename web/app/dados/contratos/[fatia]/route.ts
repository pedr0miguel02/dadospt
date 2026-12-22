/** As fichas das entidades e das empresas de «Contratos à lupa», em partes, o índice da procura, os concursos e as alterações. */
import { dadosAlteracoes, trimestreAlteracoes } from "@/lib/alteracoes";
import { dadosConcursos, lotesDosConcursos } from "@/lib/concursos";
import { dadosRede, fichasEmpresas, fichasEntidades } from "@/lib/lupa";
import { FATIAS, fatiaDe } from "@/lib/lupaTipos";
import { dadosRecentes, doConcelho, dosUltimosDias, recorte } from "@/lib/recentes";
import { concelhos } from "@/lib/territorio";

export const dynamic = "force-static";
export const dynamicParams = false;

export async function generateStaticParams() {
  return ["indice", "rede", "recentes", "concursos", "concursos-lotes", ...(dadosAlteracoes()?.trimestres ?? []).map(([t]) => `alteracoes-${t}`), ...(await concelhos()).map((c) => `concelho-${c.codigo}`), ...(["e", "m"] as const).flatMap((t) => Array.from({ length: FATIAS[t] }, (_, k) => `${t}-${k}`))].map((x) => ({ fatia: `${x}.json` }));
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ fatia: string }> }) {
  const nome = (await params).fatia.replace(/\.json$/, "");
  if (nome === "recentes" || nome.startsWith("concelho-")) {
    const d = await dadosRecentes();
    return Response.json(d ? recorte(d, nome === "recentes" ? dosUltimosDias(d) : doConcelho(d, nome.slice(9))) : { nomes: [], contratos: [] });
  }
  if (nome === "concursos") return Response.json(dadosConcursos()?.abertos ?? []);
  if (nome === "concursos-lotes") return Response.json(lotesDosConcursos());
  if (nome.startsWith("alteracoes-")) return Response.json(await trimestreAlteracoes(nome.slice(11)));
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
