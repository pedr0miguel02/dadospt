import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Turistas e dormidas, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Turismo", titulo: "Turistas e dormidas", subtitulo: "Países de origem dos turistas, dormidas por mês e por concelho e tipo de alojamento." });
}
