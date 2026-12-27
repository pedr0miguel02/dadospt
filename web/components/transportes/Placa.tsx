/** O número de uma estrada na cor da sinalização: azul nas autoestradas, verde nos itinerários principais, branco nas outras. */
import type { ClasseEstrada } from "@/lib/transportesTipos";

export const Placa = ({ c, n, grande = false }: { c: ClasseEstrada; n: string; grande?: boolean }) => <span className={`tr-placa${grande ? " tr-placa-grande" : ""}`} data-c={c}>{n}</span>;
export const AVIAO = "M0-10c1 0 1.7 1.3 1.7 3v3.300L10 1.800v2.400L1.700 1.700v4.100L4.300 7.900v1.700L0 8.300l-4.300 1.300V7.900l2.600-2.100V1.700L-10 4.200V1.800l8.300-5.500V-7c0-1.700.700-3 1.700-3z";
export const Aviao = ({ lado = 40 }: { lado?: number }) => <svg className="tr-aviao" viewBox="-14 -14 28 28" width={lado} height={lado} aria-hidden="true"><circle r="14" /><path d={AVIAO} transform="rotate(45)" /></svg>;
