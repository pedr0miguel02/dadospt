import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Jogo online, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Economia", titulo: "Jogo online", subtitulo: "Valor apostado, perdas dos jogadores, imposto e contas autoexcluídas, por trimestre." });
}
