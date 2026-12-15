"use client";

/**
 * O botão «Partilhar» de cada página, ao lado do caminho: copia a ligação e guarda ou envia a
 * imagem da página (lib/imagemPartilha.ts), preparada a partir dos dados da página. O desenho só
 * se carrega quando se pede a imagem, para não pesar na página.
 *
 * Nas páginas do servidor passa-se o cartão já feito; nos componentes do navegador (simuladores,
 * jogo, transportes), uma função que o faz com as escolhas do momento.
 */
import { useEffect } from "react";

import { Partilhar } from "./Partilhar";
import type { CartaoPartilha } from "@/lib/cartaoPartilha";
import { cartaoDoSimulador, type DadosSimulador } from "@/lib/cartaoSimulador";
import { definirFontePagina } from "@/lib/fontePagina";

/**
 * `simulador`: a imagem faz-se no momento, com o formulário e o resultado que estão na página
 * (lib/cartaoSimulador.ts); só se passam o título, o endereço e o nome do ficheiro.
 */
export function PartilharPagina({ cartao: dado, titulo, simulador }: { cartao?: CartaoPartilha | (() => CartaoPartilha); titulo?: string; simulador?: DadosSimulador }) {
  const cartao: CartaoPartilha | (() => CartaoPartilha) = simulador ? () => cartaoDoSimulador(simulador) : dado!;
  if (simulador) titulo = simulador.titulo;
  const obter = () => (typeof cartao === "function" ? cartao() : cartao);
  // A fonte da página serve também às imagens das secções (components/TituloSeccao.tsx)
  const fonteFixa = typeof cartao === "function" ? null : cartao.fonte;
  useEffect(() => {
    definirFontePagina(() => fonteFixa ?? obter().fonte);
    return () => definirFontePagina(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fonteFixa]);
  return (
    <Partilhar
      ligacao={() => window.location.href.split("#")[0]}
      imagem={async () => (await import("@/lib/imagemPartilha")).desenharCartao(obter())}
      nomeFicheiro={() => `lusometro-${obter().ficheiro}.png`}
      titulo={typeof cartao === "function" ? titulo ?? "Lusómetro" : cartao.titulo}
      objeto="pagina"
    />
  );
}
