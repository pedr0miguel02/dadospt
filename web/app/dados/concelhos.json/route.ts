/**
 * A lista dos 308 concelhos para a caixa «Outro concelho» das páginas de cada concelho. Gerada na
 * compilação (ficheiro estático) e pedida só quando se abre a caixa, para não ir dentro de cada página.
 * Serve também "Os meus concelhos" (components/MeusConcelhos.tsx): leva o código e se há brasão.
 */
import { comBrasao } from "@/lib/brasoes";
import { compararNomes } from "@/lib/ordem";
import { concelhos, DISTRITOS } from "@/lib/territorio";

export const dynamic = "force-static";

export async function GET() {
  const nomeDistrito = new Map(DISTRITOS.map((d) => [d.codigo, d.nome]));
  const brasoes = comBrasao();
  const lista = (await concelhos())
    .map((c) => ({ valor: c.slug, rotulo: c.nome, grupo: nomeDistrito.get(c.distrito) ?? "", codigo: c.codigo, brasao: brasoes.has(c.codigo) }))
    .sort((a, b) => compararNomes(a.grupo, b.grupo) || compararNomes(a.rotulo, b.rotulo));
  return Response.json(lista);
}
