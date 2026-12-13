import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Albufeiras, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Água", titulo: "Albufeiras", subtitulo: "A água guardada nas barragens, bacia a bacia, semana a semana." });
}
