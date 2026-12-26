import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Produção e consumo de alimentos, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Agricultura", titulo: "Produção e consumo de alimentos", subtitulo: "Produção agrícola de cada região, autossuficiência alimentar, consumo e comércio de alimentos." });
}
