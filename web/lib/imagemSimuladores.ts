/**
 * Ajudas para as imagens dos simuladores (useImagemSimulador, em components/simuladores/PartilharResultado.tsx):
 * as cores das partes, as mesmas da página no tema claro, e as fatias de um total.
 */
import type { Fatia } from "./cartaoPartilha";
import { numero } from "./formato";

/** As cores das fatias no tema claro (.sim-fatias e .pagina-sim em components/simuladores/simuladores.css). */
export const COR_FATIA: Record<string, string> = {
  capital: "#2443b5", energia: "#2443b5", juros: "#c8452c", outros: "#c8452c", selo: "#9a3420", iuc: "#9a3420",
  comissoes: "#f2a48e", inspecao: "#f2a48e", seguro: "#6f7a96", credito: "#8fa6ea", manutencao: "#1a9e77",
};

/** Cores para partes sem cor própria na página. */
export const CORES_PARTES = ["#2443b5", "#c8452c", "#1a9e77", "#8a3ccf", "#9a3420", "#6f7a96"];

/** As partes de um total (como na barra «Para onde vai o dinheiro»): o valor em euros, a percentagem do total e, dentro da barra, a percentagem arredondada. */
export function fatiasDe(partes: { id: string; nome: string; valor: number }[], total: number, unidade = "€"): Fatia[] {
  return partes
    .filter((p) => p.valor > 0.004)
    .map((p) => ({
      rotulo: p.nome,
      valor: p.valor,
      texto: `${numero(p.valor, 2)} ${unidade}`,
      detalhe: `${numero(total > 0 ? (p.valor / total) * 100 : 0, 1)} %`,
      // Dentro da barra, a percentagem sem casas, como na página (components/simuladores/Fatias.tsx)
      dentro: `${numero(total > 0 ? (p.valor / total) * 100 : 0, 0)} %`,
      cor: COR_FATIA[p.id] ?? CORES_PARTES[0],
    }));
}
