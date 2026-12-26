import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Partidos nos noticiários, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Comunicação social", titulo: "Partidos nos noticiários", subtitulo: "Presença de cada partido nos noticiários de horário nobre, por canal e por ano." });
}
