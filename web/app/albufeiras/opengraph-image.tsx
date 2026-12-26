import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Albufeiras, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Água", titulo: "Albufeiras", subtitulo: "Volume de água armazenado nas albufeiras, por bacia hidrográfica, todas as semanas." });
}
