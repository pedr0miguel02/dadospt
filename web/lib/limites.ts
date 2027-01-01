/**
 * O limite dos ajustes diretos escolhidos pelo valor: 75 000 € (150 000 € nas obras) até 2017, 20 000 € (30 000 €) de 2018 a
 * setembro de 2026 e outra vez 75 000 € (150 000 €) desde 1 de outubro de 2026. Os contratos desde essa data vêm à parte, em
 * `limites_nova`: 2026 tem dois períodos, e de 2027 em diante estão lá todos.
 */
import type { AnoLupa, Tipo } from "./lupaTipos";

export interface Periodo { nota: string; bens: number[]; obras: number[]; limite: Record<Tipo, number> }
const ALTOS = { bens: 75000, obras: 150000 }, BAIXOS = { bens: 20000, obras: 30000 };
const somar = (a: number[], b?: number[]) => (b ? Array.from({ length: Math.max(a.length, b.length) }, (_, i) => (a[i] ?? 0) + (b[i] ?? 0)) : a);

/** Os contratos de um ano por preço, de mil em mil euros (dois mil nas obras), separados quando o limite mudou a meio. */
export function periodos(a: Pick<AnoLupa, "ano" | "limites" | "limites_nova">): Periodo[] {
  const nova = a.limites_nova;
  if (a.ano > 2026) return [{ nota: "", bens: somar(a.limites.bens, nova?.bens), obras: somar(a.limites.obras, nova?.obras), limite: ALTOS }];
  if (a.ano < 2018) return [{ nota: "", ...a.limites, limite: ALTOS }];
  return nova ? [{ nota: "até set.", ...a.limites, limite: BAIXOS }, { nota: "desde out.", ...nova, limite: ALTOS }] : [{ nota: "", ...a.limites, limite: BAIXOS }];
}

/** Todos os ajustes diretos de bens e serviços desde 1 de outubro de 2026, por preço. */
export const desdeOutubro = (anos: Pick<AnoLupa, "limites_nova">[]): number[] => anos.reduce<number[]>((t, a) => (a.limites_nova ? somar(a.limites_nova.bens, t) : t), []);
