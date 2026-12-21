"use client";

/** Uma lista comprida (as regiões com muitos concelhos): mostra as primeiras linhas e um botão para ver todas. */
import { useState } from "react";

import "./territorio.css";

export function Longa({ quantos, limite = 24, children }: { quantos: number; limite?: number; children: React.ReactNode }) {
  const [aberta, setAberta] = useState(false);
  if (quantos <= limite) return <>{children}</>;
  return (
    <div className={`lg${aberta ? " aberta" : ""}`}>
      <div className="lg-corpo">{children}</div>
      <button type="button" className="lg-botao" data-sem-imagem="" aria-expanded={aberta} onClick={() => setAberta(!aberta)}>{aberta ? "Mostrar menos" : `Ver os ${quantos} concelhos`}</button>
    </div>
  );
}
