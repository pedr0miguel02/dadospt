/** O mapa do site: as áreas do menu, cada uma com os seus grupos de páginas (ver lib/areas.ts). */
export interface ItemMenu {
  href: string;
  nome: string;
  resumo: string;
  icone: string;
  total?: number;
}
export interface GrupoArea { titulo: string; itens: ItemMenu[] }
export interface Area {
  id: string;
  nome: string;
  /** Página principal da área, quando a tem. */
  href?: string;
  resumo: string;
  icone: string;
  grupos: GrupoArea[];
}

/** A área e o grupo de uma página: a entrada do menu com o endereço mais comprido que seja início do dela. */
export function lugarDe(areas: Area[], caminho: string): { area: Area; grupo: GrupoArea; item: ItemMenu } | null {
  let melhor: { area: Area; grupo: GrupoArea; item: ItemMenu } | null = null;
  for (const area of areas) for (const grupo of area.grupos) for (const item of grupo.itens) {
    if (item.href.includes("#")) continue;
    if ((caminho === item.href || caminho.startsWith(`${item.href}/`)) && item.href.length > (melhor?.item.href.length ?? 0)) melhor = { area, grupo, item };
  }
  return melhor;
}
