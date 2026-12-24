import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "As áreas protegidas de Portugal, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Ambiente", titulo: "As áreas protegidas de Portugal", subtitulo: "Parques, reservas e monumentos naturais: onde ficam, quem lá vive e o que ardeu." });
}
