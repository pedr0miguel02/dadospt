/**
 * As fotografias oficiais dos deputados e dos membros do Governo, já reduzidas pelo pipeline: as da
 * Assembleia da República (data/parlamento/fotos/<cadastro>.webp) e, para quem não tem fotografia na
 * AR mas foi deputado ao Parlamento Europeu, a do PE (pe-<número>.webp), e as do Portal do Governo
 * (gov-<identificador>.webp). Ficheiros estáticos no site,
 * sem pedidos a outros servidores a partir do navegador de quem visita.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export const dynamic = "force-static";
export const dynamicParams = false;

const PASTA = path.join(process.cwd(), "..", "data", "parlamento", "fotos");
const NOME = /^(pe-\d+|gov-[0-9a-f]{32}|\d+)\.webp$/;

export function generateStaticParams(): { ficheiro: string }[] {
  if (!existsSync(PASTA)) return [{ ficheiro: "0.webp" }];
  const lista = readdirSync(PASTA).filter((f) => NOME.test(f));
  return lista.length ? lista.map((ficheiro) => ({ ficheiro })) : [{ ficheiro: "0.webp" }];
}

export async function GET(_: Request, { params }: { params: Promise<{ ficheiro: string }> }): Promise<Response> {
  const { ficheiro } = await params;
  const f = path.join(PASTA, ficheiro);
  if (!NOME.test(ficheiro) || !existsSync(f)) return new Response("", { status: 404 });
  return new Response(new Uint8Array(readFileSync(f)), { headers: { "Content-Type": "image/webp" } });
}
