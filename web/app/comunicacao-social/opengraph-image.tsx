import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Jornais, rádios e televisões, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Comunicação social", titulo: "Jornais, rádios e televisões", subtitulo: "Órgãos registados em cada concelho, quem os detém e as contas das empresas." });
}
