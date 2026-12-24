import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Do campo à mesa, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Agricultura", titulo: "Do campo à mesa", subtitulo: "O que Portugal consegue produzir do que come, que região dá o quê e o que vai para fora." });
}
