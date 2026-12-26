import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Donos dos media, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Comunicação social", titulo: "Donos dos media", subtitulo: "Jornais, rádios e televisões de cada concelho, quem os detém e as contas das empresas." });
}
