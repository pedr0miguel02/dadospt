import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Contas dos partidos, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Democracia", titulo: "Contas dos partidos", subtitulo: "Rendimentos, gastos, ativo e passivo de cada partido político desde 2015." });
}
