import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Acidentes rodoviários, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Transportes", titulo: "Acidentes rodoviários", subtitulo: "Vítimas por hora, dia da semana e concelho, e comparação com a União Europeia." });
}
