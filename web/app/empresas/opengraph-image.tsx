import { cartao, TAMANHO } from "@/lib/og/cartao";

export const alt = "Criação de empresas, no Lusómetro";
export const size = TAMANHO;
export const contentType = "image/png";
export const dynamic = "force-static";

export default function Imagem() {
  return cartao({ rotulo: "Empresas", titulo: "Criação de empresas", subtitulo: "Empresas constituídas, dissolvidas e insolventes, por atividade e concelho, e percentagem das que continuam ativas." });
}
