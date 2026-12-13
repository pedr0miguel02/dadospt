import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Incêndios rurais, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Ambiente", titulo: "Incêndios rurais", subtitulo: "Quanto ardeu em cada ano desde 2001 e em cada distrito." });
}
