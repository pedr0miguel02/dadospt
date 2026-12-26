import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Democracia desde 1974, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Política", titulo: "Democracia desde 1974", subtitulo: "Presidentes, governos e composição da Assembleia desde o 25 de Abril de 1974." });
}
