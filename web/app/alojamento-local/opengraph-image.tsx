import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Alojamento local, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Turismo", titulo: "Alojamento local", subtitulo: "As casas registadas para turistas, concelho a concelho e freguesia a freguesia." });
}
