/**
 * Valores por concelho ou por região de cada indicador, para as páginas Concelhos e Regiões
 * (carregados só quando se escolhe o indicador). Ficheiros estáticos gerados na compilação.
 */
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

import { lerMapa, pastaDados } from "@/lib/dados";
import { indicadoresTerritorio } from "@/lib/territorio";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  // Os das páginas Concelhos e Regiões e todas as cópias do INE (a secção "Por concelho" das páginas
  // dos indicadores abre com elas enquanto o INE não responde)
  const ids = new Set([...indicadoresTerritorio("concelhos"), ...indicadoresTerritorio("regioes")].map((x) => x.id));
  const pasta = path.join(pastaDados(), "mapas");
  if (existsSync(pasta)) for (const f of readdirSync(pasta)) if (/^ine\.[0-9]+(\.regioes)?\.json$/.test(f)) ids.add(f.slice(0, -5));
  return [...ids].map((id) => ({ id }));
}

export async function GET(_pedido: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = lerMapa(id);
  if (!m) return new Response("Indicador não encontrado", { status: 404 });
  return Response.json(m);
}
