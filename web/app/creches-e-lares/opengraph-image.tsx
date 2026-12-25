import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Creches e lares, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Proteção social", titulo: "Creches e lares", subtitulo: "Para quantas crianças e para quantas pessoas mais velhas há lugar, em cada concelho." });
}
