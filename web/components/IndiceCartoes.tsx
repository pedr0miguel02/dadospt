import type { ItemMenu } from "./MenuTemas";
import { Sumario } from "./Sumario";

/** As páginas de uma parte do site (simuladores, política), num sumário com o pictograma, o resumo e, quando há, quantas. */
export function IndiceCartoes({ itens, unidade = "eleições" }: { itens: ItemMenu[]; unidade?: string }) {
  return <Sumario classe="sumario-indice" itens={itens.map((i) => ({ ...i, dado: i.total ? `${i.total} ${unidade}` : undefined }))} />;
}
