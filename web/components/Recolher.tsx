"use client";

/** No telemóvel, uma tabela comprida mostra as primeiras linhas e um botão para ver as outras; no computador, está sempre inteira. */
import { useState } from "react";

export function Recolher({ quantos, nome, limite = 4, children }: { quantos: number; nome: string; limite?: number; children: React.ReactNode }) {
  const [aberta, setAberta] = useState(false);
  if (quantos <= limite + 1) return <>{children}</>;
  return (
    <div className={`recolher${aberta ? " aberta" : ""}`}>
      {children}
      <button type="button" className="recolher-botao" data-sem-imagem="" aria-expanded={aberta} onClick={() => setAberta(!aberta)}>{aberta ? "Mostrar menos" : `Ver os ${quantos} indicadores: ${nome}`}</button>
    </div>
  );
}
