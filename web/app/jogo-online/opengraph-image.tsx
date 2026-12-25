import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Jogo online, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Economia", titulo: "Jogo online", subtitulo: "Quanto se aposta, quanto volta em prémios e quanto fica, trimestre a trimestre." });
}
