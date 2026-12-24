import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Histórias com dados, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Lusómetro", titulo: "Histórias com dados", subtitulo: "Temas de Portugal contados passo a passo com os dados oficiais." });
}
