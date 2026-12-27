/** Consumo, autoconsumo, postos de carregamento e interrupções de cada concelho do continente. Estático. */
import { dadosEnergia } from "@/lib/energiaConcelhos";

export const dynamic = "force-static";

export function GET() {
  const d = dadosEnergia();
  return d ? Response.json(d.lugares) : new Response("Sem dados", { status: 404 });
}
