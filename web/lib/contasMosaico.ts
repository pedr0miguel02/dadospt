/** As cores das contas do Estado, iguais no mosaico, no fluxo e na página inicial. */
import type { CorMosaico } from "@/components/graficos/Mosaico";
import type { GrupoReceita } from "./contasEstadoTipos";

export const COR_FUNCAO_MZ: Record<string, CorMosaico> = { GF10: "azul", GF07: "coral", GF01: "marinho", GF09: "amarelo", GF04: "ceu", GF03: "verde", GF02: "vinho", GF08: "palido", GF05: "relva", GF06: "nuvem" };
export const COR_GRUPO_MZ: Record<GrupoReceita, CorMosaico> = { contribuicoes: "verde", consumo: "amarelo", rendimento: "coral", resto: "marinho" };
