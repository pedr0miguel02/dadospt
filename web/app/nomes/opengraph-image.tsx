import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Nomes dos bebés, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "População", titulo: "Nomes dos bebés", subtitulo: "Número de bebés registados com cada nome próprio, evolução de cada ano e nomes não admitidos." });
}
