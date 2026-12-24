"use client";

/** Uma área do rodapé: aberta no computador; no telemóvel, abre e fecha com um toque (ver .rodape-abrir em globals.css). */
import { useId, useState } from "react";

export function GrupoRodape({ nome, titulo, children }: { nome: string; titulo: React.ReactNode; children: React.ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const id = useId();
  return (
    <nav aria-label={nome} data-aberto={aberto || undefined}>
      <p>
        {titulo}
        <button type="button" className="rodape-abrir" aria-expanded={aberto} aria-controls={id} aria-label={`${aberto ? "Fechar" : "Abrir"} ${nome}`} onClick={() => setAberto((a) => !a)}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6l5 5 5-5" /></svg>
        </button>
      </p>
      <ul id={id}>{children}</ul>
    </nav>
  );
}
