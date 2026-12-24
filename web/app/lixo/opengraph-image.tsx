import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "O lixo que fazemos, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Ambiente", titulo: "O lixo que fazemos", subtitulo: "Quanto lixo faz cada pessoa, o que vai dentro do saco e onde é que ele acaba." });
}
