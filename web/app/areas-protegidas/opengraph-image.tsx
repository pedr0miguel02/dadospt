import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Áreas protegidas, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Ambiente", titulo: "Áreas protegidas", subtitulo: "Parques, reservas e monumentos naturais, com mapa, ocupação do solo, área ardida e espécies." });
}
