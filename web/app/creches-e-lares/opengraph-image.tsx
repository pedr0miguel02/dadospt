import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Creches e lares, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Proteção social", titulo: "Creches e lares", subtitulo: "Lugares em creches, lares, centros de dia e apoio domiciliário, por concelho." });
}
