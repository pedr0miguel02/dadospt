import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Ocupação do solo, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Energia e ambiente", titulo: "Ocupação do solo", subtitulo: "Florestas, agricultura, pastagens, matos e cidades em Portugal continental, desde 1995." });
}
