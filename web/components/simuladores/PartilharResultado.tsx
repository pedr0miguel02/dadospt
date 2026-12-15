"use client";

/**
 * O botão «Partilhar» junto ao resultado de cada simulador, no canto da caixa do resultado. Faz a
 * mesma imagem que o botão do topo da página (lib/cartaoSimulador.ts): o resultado e os dados
 * escolhidos, lidos no momento em que se pede.
 *
 * A página diz o título, o endereço e o nome do ficheiro com <ComPartilha>, à volta do simulador;
 * o simulador põe <PartilharResultado /> como primeiro filho de .sim-resultado.
 */
import { createContext, useContext } from "react";

import { Partilhar } from "@/components/Partilhar";
import { cartaoDoSimulador, type DadosSimulador } from "@/lib/cartaoSimulador";

const Contexto = createContext<DadosSimulador | null>(null);

export function ComPartilha({ simulador, children }: { simulador: DadosSimulador; children: React.ReactNode }) {
  return <Contexto.Provider value={simulador}>{children}</Contexto.Provider>;
}

export function PartilharResultado() {
  const d = useContext(Contexto);
  if (!d) return null;
  return (
    // O resultado é uma região que se lê sozinha ao mudar; o botão tem o seu próprio aviso.
    <div className="sim-partilhar" aria-live="off">
      <Partilhar
        ligacao={() => window.location.href.split("#")[0]}
        imagem={async () => (await import("@/lib/imagemPartilha")).desenharCartao(cartaoDoSimulador(d))}
        nomeFicheiro={() => `lusometro-${d.ficheiro}.png`}
        titulo={d.titulo}
        objeto="resultado"
      />
    </div>
  );
}
