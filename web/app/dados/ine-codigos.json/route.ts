/**
 * Os códigos do INE que o site mostra (indicadores sem página própria que passam a curadoria: ver
 * lib/curadoriaIne.ts). A recolha das cópias guardadas (pipeline/pipeline/resumos_ine.py) lê este
 * ficheiro no site publicado para saber que indicadores copiar: "lista" são os que aparecem nas
 * listas (copiados primeiro), "todos" inclui as outras versões de cada um ("Ver por").
 * "poucos_valores": os que só ficam de fora por terem menos valores do que o mínimo; a cópia mantém-se e
 * renova-se, para entrarem quando o INE publicar mais valores (e para o número de indicadores não oscilar).
 * "territorio" e "territorio_distritos": os indicadores do INE do site com valores por concelho ou
 * por região NUTS, e os publicados por distrito, para as secções Concelhos, Distritos e Regiões
 * (ver territorioINE em lib/catalogoIne.ts e pipeline/pipeline/mapas_ine.py).
 */
import { codigosComPoucosValores, gruposForaDoSite, territorioINE } from "@/lib/catalogoIne";

export const dynamic = "force-static";

export function GET() {
  const grupos = gruposForaDoSite();
  return Response.json({
    lista: grupos.map((g) => g.versoes[0][0]).sort(),
    todos: [...new Set(grupos.flatMap((g) => g.versoes.map((i) => i[0])))].sort(),
    poucos_valores: codigosComPoucosValores(),
    // Com valores por município ou por região NUTS; à parte, os publicados por distrito. Os códigos novos do INE vão ao lado do
    // antigo, que fica até o novo estar copiado
    territorio: territorioINE().filter((i) => i.nivel !== "distrito").flatMap((i) => (i.porCopiar ? [i.c, i.porCopiar] : [i.c])),
    territorio_distritos: territorioINE().filter((i) => i.nivel === "distrito").flatMap((i) => (i.porCopiar ? [i.c, i.porCopiar] : [i.c])),
  });
}
