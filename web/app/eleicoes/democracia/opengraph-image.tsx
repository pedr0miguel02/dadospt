import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Desde o 25 de Abril: Presidentes, governos e a Assembleia, dia a dia";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Política", titulo: "Desde o 25 de Abril", subtitulo: "Quem chefiou o Estado e o Governo em cada dia desde 1974, e a Assembleia eleição a eleição." });
}
